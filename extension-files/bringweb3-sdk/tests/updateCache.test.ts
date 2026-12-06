import { describe, it, expect, vi, beforeEach } from 'vitest'

const store: Record<string, any> = {}
vi.mock('../utils/storage/storage', () => ({
    default: {
        get: vi.fn(async (key: string) => store[key]),
        // The real storage reads `relevantDomains` back as a list, not as the object it was given.
        set: vi.fn(async (key: string, value: any) => { store[key] = key === 'relevantDomains' ? value.regexes : value }),
    }
}))
vi.mock('../utils/api/fetchDomains', () => ({ default: vi.fn() }))
vi.mock('../utils/api/fetchWhitelist', () => ({ fetchWhitelist: vi.fn(async () => undefined) }))

import fetchDomains from '../utils/api/fetchDomains'
import { updateCache } from '../utils/background/updateCache'

const HOUR_MS = 60 * 60 * 1000
const cachedDomains = ['cached\\.com']

// A domains cache that is still fresh, as an older kit left it.
const seedFreshDomainsCache = () => {
    const now = Date.now()
    store.relevantDomains = cachedDomains
    store.relevantDomainsCheck = [now - HOUR_MS, now + HOUR_MS]
}

beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k]
    vi.clearAllMocks()
    vi.mocked(fetchDomains).mockResolvedValue({
        nextUpdateTimestamp: 48 * HOUR_MS,
        relevantDomains: ['fetched\\.com'],
        flags: 'i',
        types: {},
        originAllowlist: ['bringweb3.io', 'bring.network']
    })
    seedFreshDomainsCache()
})

describe('updateCache with a fresh domains cache', () => {
    it('fetches /domains and stores the allowlist when it was never written', async () => {
        await updateCache()
        expect(fetchDomains).toHaveBeenCalledTimes(1)
        expect(fetchDomains).toHaveBeenCalledWith('no origin allowlist in cache', expect.any(Number))
        expect(store.originAllowlist).toEqual(['bringweb3.io', 'bring.network'])
    })

    it('stores [] when the server sends no allowlist, so the next call does not fetch again', async () => {
        vi.mocked(fetchDomains).mockResolvedValue({ nextUpdateTimestamp: 48 * HOUR_MS, relevantDomains: [], flags: 'i', types: {} })
        await updateCache()
        expect(store.originAllowlist).toEqual([])
        // A cache written in this same millisecond counts as not started yet.
        await new Promise(resolve => setTimeout(resolve, 5))
        await updateCache()
        expect(fetchDomains).toHaveBeenCalledTimes(1)
    })

    it('keeps the cached domains when the allowlist fetch fails, and asks again next time', async () => {
        vi.mocked(fetchDomains).mockRejectedValueOnce(new Error('timeout'))
        expect(await updateCache()).toBe(cachedDomains)
        expect(store.relevantDomains).toBe(cachedDomains)
        expect(store.originAllowlist).toBeUndefined()
        await updateCache()
        expect(fetchDomains).toHaveBeenCalledTimes(2)
        expect(store.originAllowlist).toEqual(['bringweb3.io', 'bring.network'])
    })

    it('keeps the cached domains when the server answers with an error body', async () => {
        vi.mocked(fetchDomains).mockResolvedValue({ message: 'Forbidden' })
        const check = store.relevantDomainsCheck
        expect(await updateCache()).toBe(cachedDomains)
        expect(store.relevantDomains).toBe(cachedDomains)
        expect(store.relevantDomainsCheck).toBe(check)
        expect(store.originAllowlist).toBeUndefined()
    })

    it('still throws on a failed fetch when the domains cache is expired', async () => {
        store.relevantDomainsCheck = [Date.now() - 2 * HOUR_MS, Date.now() - HOUR_MS]
        vi.mocked(fetchDomains).mockRejectedValueOnce(new Error('timeout'))
        await expect(updateCache()).rejects.toThrow('timeout')
    })

    it('does not fetch when an empty allowlist is stored', async () => {
        store.originAllowlist = []
        expect(await updateCache()).toBe(cachedDomains)
        expect(fetchDomains).not.toHaveBeenCalled()
    })

    it('does not fetch when an allowlist is stored', async () => {
        store.originAllowlist = ['bringweb3.io']
        expect(await updateCache()).toBe(cachedDomains)
        expect(fetchDomains).not.toHaveBeenCalled()
    })
})
