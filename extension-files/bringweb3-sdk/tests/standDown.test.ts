import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const state = vi.hoisted(() => ({ store: {} as Record<string, any>, events: [] as any[] }))

vi.mock('../utils/logger', () => ({ logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() } }))
vi.mock('../utils/storage/storage', () => ({
    default: {
        get: vi.fn(async (key: string) => state.store[key]),
        set: vi.fn(async (key: string, value: unknown) => { state.store[key] = value }),
        remove: vi.fn(async (key: string) => { delete state.store[key] }),
    },
}))
vi.mock('../utils/background/updateCache', () => ({ updateCache: vi.fn(async () => state.store.relevantDomains) }))
vi.mock('../utils/api/analytics', () => ({ default: vi.fn(async (event: any) => { state.events.push(event) }) }))

import { applyStandDown } from '../utils/background/handleTabEvents'

const HOUR = 60 * 60 * 1000
const LANDING = 'https://www.nike.com/shoes'

// The shapes /domains sends: hosts are matched reversed
const setTriggers = (source: string) => {
    state.store.relevantDomains = [/^(?:(moc\.ekin(?:\.[^/]+)?)\/[^?]*)/i, /^(moc\.elgoog\/.*nike)/i, /^((?:moc|ten)\.[^./]+)/i, new RegExp(source, 'i')]
    state.store.domainsTypes = ['d', 'kd', 'l', 'p']
}
const stood = () => state.store.quietDomains?.map((entry: any) => entry.domain)

beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-12-13T12:00:00Z') })
    state.store = { standDownOffset: 2 * HOUR }
    state.events = []
    setTriggers('.*?(clickid|irclickid|ranMID|utm_campaign|awc=|ten\\.srzeodrna)')
})
afterEach(() => vi.useRealTimers())

describe('stand_down event', () => {
    it('reports the site, the trigger and the period', async () => {
        await applyStandDown('https://www.nike.com/shoes?irclickid=secret', [])
        await vi.waitFor(() => expect(state.events).toEqual([
            { type: 'stand_down', domain: 'nike.com', trigger: 'irclickid', standDownMs: 2 * HOUR },
        ]))
    })

    it('names the redirect domain, and a param on an earlier hop', async () => {
        await applyStandDown(LANDING, ['https://www.anrdoezrs.net/click-1-2', LANDING])
        await vi.waitFor(() => expect(state.events[0]?.trigger).toBe('anrdoezrs.net'))

        state.store.quietDomains = []
        await applyStandDown(LANDING, ['https://track.example.net/r?RANMID=1', LANDING])
        await vi.waitFor(() => expect(state.events[1]?.trigger).toBe('ranmid'))

        // A host that is the param's name reversed
        await applyStandDown('https://dimnar.com/?RANMID=1', [])
        await vi.waitFor(() => expect(state.events[2]?.trigger).toBe('ranmid'))
    })

    it('is sent once per period, also when the period is extended', async () => {
        const url = 'https://www.nike.com/shoes?awc=1'
        await applyStandDown(url, [])
        vi.advanceTimersByTime(HOUR)
        await applyStandDown(url, [])
        expect(state.store.quietDomains[0].time[1]).toBe(Date.now() + 2 * HOUR)
        await vi.advanceTimersByTimeAsync(0)
        expect(state.events).toHaveLength(1)

        vi.advanceTimersByTime(2 * HOUR + 1)
        await applyStandDown(url, [])
        await vi.waitFor(() => expect(state.events).toHaveLength(2))
    })

    it('is sent once when two navigations race', async () => {
        await Promise.all([applyStandDown('https://www.nike.com/?awc=1', []), applyStandDown(LANDING, ['https://www.nike.com/?awc=1'])])
        await vi.advanceTimersByTimeAsync(0)
        expect(state.events).toHaveLength(1)
    })

    it('is sent when the site was quiet for another, shorter reason', async () => {
        state.store.quietDomains = [{ domain: '*.nike.com', type: 'd', phase: 'quiet', time: [Date.now(), Date.now() + HOUR] }]
        await applyStandDown('https://www.nike.com/?awc=1', [])
        await vi.waitFor(() => expect(state.events).toHaveLength(1))
    })

    it('is not sent when we do not stand down', async () => {
        await applyStandDown(LANDING, [])
        state.store.quietDomains = [{ domain: '*.nike.com', type: 'd', phase: 'activated', time: [Date.now(), Date.now() + HOUR] }]
        await applyStandDown('https://www.nike.com/?awc=1', [])
        await vi.advanceTimersByTimeAsync(0)
        expect(state.events).toEqual([])
    })

    it('is sent for a site that is not a retailer, with its domain only', async () => {
        await applyStandDown('https://blog.news.com/private-article?utm_campaign=secret', [])
        await vi.waitFor(() => expect(state.events).toEqual([
            { type: 'stand_down', domain: 'news.com', trigger: 'utm_campaign', standDownMs: 2 * HOUR },
        ]))
    })

    it('is not sent for a user who opted out', async () => {
        state.store.optOut = [Date.now(), Date.now() + HOUR]
        await applyStandDown('https://www.nike.com/?awc=1', [])
        await vi.advanceTimersByTimeAsync(0)
        // The stand-down itself is unchanged
        expect(stood()).toEqual(['*.nike.com'])
        expect(state.events).toEqual([])
    })

    it('is not sent while the user opted out of the site', async () => {
        // The popup sends '*.<registrable domain>' (the server's verifiedMatch)
        state.store.quietDomains = [{ domain: '*.nike.com', type: 'kds', phase: 'quiet', time: [Date.now(), Date.now() + 24 * HOUR] }]
        await applyStandDown('https://www.nike.com/?awc=1', [])
        await vi.advanceTimersByTimeAsync(0)
        expect(state.events).toEqual([])
    })

    it('never sends the URL when the cached regex does not capture the trigger', async () => {
        setTriggers('.*(?:irclickid|awc=)')
        await applyStandDown('https://www.nike.com/?awc=secret', [])
        await vi.waitFor(() => expect(state.events).toEqual([
            { type: 'stand_down', domain: 'nike.com', trigger: undefined, standDownMs: 2 * HOUR },
        ]))
    })
})
