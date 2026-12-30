import { describe, it, expect, vi, beforeEach } from 'vitest'

const store: Record<string, any> = {}
vi.mock('../utils/storage/storage', () => ({
    default: {
        get: vi.fn(async (key: string) => store[key]),
        set: vi.fn(async (key: string, value: any) => { store[key] = value }),
        remove: vi.fn(async (key: string) => { delete store[key] }),
    }
}))
vi.mock('../utils/api/checkEvents', () => ({ default: vi.fn() }))
vi.mock('../utils/background/getWalletAddress', () => ({ default: vi.fn(async () => 'addr') }))
vi.mock('../utils/background/checkNotifications', async (importOriginal) => {
    const mod: any = await importOriginal()
    return { default: vi.fn(mod.default) }
})
vi.mock('../utils/background/activate', () => ({ default: vi.fn() }))
vi.mock('../utils/background/addQuietDomain', () => ({ default: vi.fn() }))
vi.mock('../utils/background/openExtensionCashbackPage', () => ({ openExtensionCashbackPage: vi.fn() }))
vi.mock('../utils/background/optOut', () => ({ getOptOut: vi.fn(), setOptOut: vi.fn() }))
vi.mock('../utils/background/followups', () => ({ armFollowups: vi.fn() }))
vi.mock('../utils/logger', () => ({ logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() } }))

import storage from '../utils/storage/storage'
import checkEvents from '../utils/api/checkEvents'
import getWalletAddress from '../utils/background/getWalletAddress'
import checkNotifications from '../utils/background/checkNotifications'
import handleContentMessages from '../utils/background/handleContentMessages'

const walletUpdate = (listener: Function, walletAddress: string) =>
    new Promise(resolve => listener({ from: 'bringweb3', action: 'WALLET_ADDRESS_UPDATE', walletAddress }, { tab: { id: 1 } }, resolve))

beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k]
    vi.clearAllMocks()
    vi.mocked(checkEvents).mockResolvedValue({ showNotification: false, token: '', iframeUrl: '', nextCall: 86400000, expiration: 0 })
})

describe('checkNotifications', () => {
    it('backs off for an hour when the response has no nextCall', async () => {
        vi.mocked(checkEvents).mockResolvedValue({ status: 400, message: 'missing cashbackUrl' })
        const before = Date.now()
        await checkNotifications(true, undefined, undefined, true)
        const [start, end] = store.notificationCheck
        expect(start).toBeGreaterThanOrEqual(before)
        expect(end - start).toBe(60 * 60 * 1000)
    })

    it('backs off for an hour when the request throws (network / non-JSON reply)', async () => {
        vi.mocked(checkEvents).mockRejectedValue(new Error('WAF block page'))
        const res = await checkNotifications(true, undefined, undefined, true)
        expect(res.showNotification).toBe(false)
        const [start, end] = store.notificationCheck
        expect(end - start).toBe(60 * 60 * 1000)
    })
})

describe('checkNotifications, several at once', () => {
    const response = { showNotification: false, token: 't', iframeUrl: '', nextCall: 86400000, expiration: 0 }
    const flush = () => new Promise(resolve => setTimeout(resolve))

    // Holds every request open until its resolver is called
    const holdRequests = () => {
        const finish: Function[] = []
        vi.mocked(checkEvents).mockImplementation(() => new Promise(resolve => finish.push(() => resolve(response))))
        return finish
    }

    it('sends one request when many tabs load together, and gives each tab the result', async () => {
        const finish = holdRequests()
        const checks = [1, 2, 3, 4, 5].map(tabId => checkNotifications(true, tabId))
        await flush()
        finish.forEach(fn => fn())

        const results = await Promise.all(checks)
        expect(checkEvents).toHaveBeenCalledTimes(1)
        expect(results.map(({ token }) => token)).toEqual(['t', 't', 't', 't', 't'])
    })

    it('sends no second request for a tab whose wallet lookup ends after the first one finished', async () => {
        let endLookup: Function = () => { }
        vi.mocked(getWalletAddress).mockImplementationOnce(() => new Promise(resolve => { endLookup = () => resolve('addr') }))
        const slowTab = checkNotifications(true, 1)
        await checkNotifications(true, 2)
        endLookup()
        await slowTab
        expect(checkEvents).toHaveBeenCalledTimes(1)
    })

    // Tab 1 is still looking up its wallet while tab 2's check finds a notification
    const slowTabAfterNotification = async (beforeLookupEnds = () => { }) => {
        vi.mocked(checkEvents).mockResolvedValue({ ...response, showNotification: true, expiration: 86400000 })
        let endLookup: Function = () => { }
        vi.mocked(getWalletAddress).mockImplementationOnce(() => new Promise(resolve => { endLookup = () => resolve('addr') }))
        const slowTab = checkNotifications(true, 1)
        await checkNotifications(true, 2)
        beforeLookupEnds()
        endLookup()
        return slowTab
    }

    it('gives a slow tab the notification another tab got meanwhile, without a request', async () => {
        expect(await slowTabAfterNotification()).toMatchObject({ showNotification: true, token: 't' })
        expect(checkEvents).toHaveBeenCalledTimes(1)
    })

    it('does not give a slow tab an expired notification', async () => {
        const result = await slowTabAfterNotification(() => { store.notification.expiration = [0, 1] })
        expect(result.showNotification).toBe(false)
    })

    it('gives a tab the notification while it is still being stored', async () => {
        vi.mocked(checkEvents).mockResolvedValue({ ...response, showNotification: true, expiration: 86400000 })
        let endLookup: Function = () => { }
        vi.mocked(getWalletAddress).mockImplementationOnce(() => new Promise(resolve => { endLookup = () => resolve('addr') }))
        const set = vi.mocked(storage.set).getMockImplementation()!
        let endStore: Function = () => { }
        vi.mocked(storage.set).mockImplementation((key, value) => key === 'notification'
            ? new Promise(resolve => { endStore = () => resolve(set(key, value)) })
            : set(key, value))
        try {
            const slowTab = checkNotifications(true, 1)
            const firstTab = checkNotifications(true, 2)
            await flush()
            endLookup()
            await flush()
            endStore()
            await firstTab
            expect((await slowTab).showNotification).toBe(true)
            expect(checkEvents).toHaveBeenCalledTimes(1)
        } finally {
            vi.mocked(storage.set).mockImplementation(set)
        }
    })

    it('sends one request per wallet when the tabs report different wallets', async () => {
        const finish = holdRequests()
        const checks: Promise<unknown>[] = []
        for (const wallet of ['A', 'B', 'A', 'B', 'A']) {
            vi.mocked(getWalletAddress).mockResolvedValueOnce(wallet)
            checks.push(checkNotifications(true, 1))
            await flush()
        }
        finish.forEach(fn => fn())
        await Promise.all(checks)
        expect(vi.mocked(checkEvents).mock.calls.map(([params]) => params.walletAddress)).toEqual(['A', 'B'])
    })

    it('sends a new request when the wallet or the activation changed meanwhile', async () => {
        const finish = holdRequests()
        store.walletAddress = 'A'
        const checks = [checkNotifications(true, undefined, undefined, true)]
        await flush()
        store.walletAddress = 'B'
        checks.push(checkNotifications(true, undefined, undefined, true))
        await flush()
        store.lastActivation = Date.now()
        checks.push(checkNotifications(true, undefined, undefined, true))
        await flush()
        finish.forEach(fn => fn())
        await Promise.all(checks)

        expect(vi.mocked(checkEvents).mock.calls.map(([params]) => [params.walletAddress, params.lastActivation]))
            .toEqual([['A', undefined], ['B', undefined], ['B', store.lastActivation]])
    })

    it('does not reuse a check that already ended, failed or not', async () => {
        vi.mocked(checkEvents).mockRejectedValueOnce(new Error('403'))
        await checkNotifications(true, undefined, undefined, true)
        await checkNotifications(true, undefined, undefined, true)
        await checkNotifications(true, undefined, undefined, true)
        expect(checkEvents).toHaveBeenCalledTimes(3)
    })
})

describe('WALLET_ADDRESS_UPDATE', () => {
    it('sends one request when every frame reports the same new address', async () => {
        let listener: Function = () => { }
        ;(globalThis as any).chrome = { runtime: { onMessage: { addListener: (fn: Function) => { listener = fn } } } }
        handleContentMessages(Promise.resolve(), undefined, true)

        await Promise.all([1, 2, 3, 4, 5].map(() => walletUpdate(listener, 'A')))
        expect(checkEvents).toHaveBeenCalledTimes(1)
    })

    it('only checks notifications when the address actually changed', async () => {
        let listener: Function = () => { }
        ;(globalThis as any).chrome = { runtime: { onMessage: { addListener: (fn: Function) => { listener = fn } } } }
        handleContentMessages(Promise.resolve(), undefined, true)

        await walletUpdate(listener, 'A')
        await walletUpdate(listener, 'A')
        await walletUpdate(listener, 'A')
        expect(checkNotifications).toHaveBeenCalledTimes(1)
        expect(vi.mocked(storage.set).mock.calls.filter(([key]) => key === 'walletAddress')).toHaveLength(1)

        await walletUpdate(listener, 'B')
        expect(checkNotifications).toHaveBeenCalledTimes(2)
        expect(store.walletAddress).toBe('B')
    })

    it('still checks when navigation already stored the new address', async () => {
        let listener: Function = () => { }
        ;(globalThis as any).chrome = { runtime: { onMessage: { addListener: (fn: Function) => { listener = fn } } } }
        handleContentMessages(Promise.resolve(), undefined, true)
        // Account switch: getWalletAddress wrote the new address during navigation,
        // but the last notification check ran for the old one.
        store.walletAddress = 'B'
        store.lastCheckedWalletAddress = 'A'

        await walletUpdate(listener, 'B')
        expect(checkNotifications).toHaveBeenCalledTimes(1)
        expect(store.lastCheckedWalletAddress).toBe('B')
    })

    it('still responds when the notification check fails', async () => {
        let listener: Function = () => { }
        ;(globalThis as any).chrome = { runtime: { onMessage: { addListener: (fn: Function) => { listener = fn } } } }
        handleContentMessages(Promise.resolve(), undefined, true)
        vi.mocked(checkEvents).mockRejectedValue(new Error('403'))

        await expect(walletUpdate(listener, 'C')).resolves.toBe('C')
        expect(store.walletAddress).toBe('C')
    })
})
