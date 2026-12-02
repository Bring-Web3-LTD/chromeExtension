import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mirrors storage.ts: `set` caches the value before persisting it, `get` reads the cache first
const state = vi.hoisted(() => ({
    store: {} as Record<string, unknown>,
    cache: {} as Record<string, unknown>,
    failWrites: false,
    events: [] as any[],
}))

vi.mock('../utils/logger', () => ({ logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() } }))
vi.mock('../utils/storage/storage', () => ({
    default: {
        get: vi.fn(async (key: string) => key in state.cache ? state.cache[key] : state.store[key]),
        set: vi.fn(async (key: string, value: unknown, useCache = true) => {
            if (useCache) state.cache[key] = value
            // The write takes a tick: a reader in between must not see the new value
            await Promise.resolve()
            if (state.failWrites) throw new Error('quota exceeded')
            state.store[key] = value
        }),
        invalidateCache: vi.fn((key: string) => { delete state.cache[key] }),
    },
}))
vi.mock('../utils/api/analytics', () => ({
    default: vi.fn(async (event: any) => { state.events.push(event) }),
}))

import { changeCountryOfResidence, getCountryOfResidence, initCountryOfResidence, parseCountry } from '../utils/background/countryOfResidence'

beforeEach(() => {
    state.store = {}
    state.cache = {}
    state.failWrites = false
    state.events = []
})

describe('a pending write', () => {
    it('is not visible to a reader until it is persisted', async () => {
        await initCountryOfResidence('US')
        state.failWrites = true
        const change = changeCountryOfResidence('IL')
        // Read while the write is in flight: still the persisted country
        expect(await getCountryOfResidence()).toBe('US')
        await expect(change).rejects.toThrow('quota exceeded')
        expect(await getCountryOfResidence()).toBe('US')
    })
})

describe('a failed write', () => {
    it('leaves no country behind, and the next attempt writes it', async () => {
        state.failWrites = true
        await expect(initCountryOfResidence('US')).rejects.toThrow('quota exceeded')
        expect(await getCountryOfResidence()).toBeUndefined()

        state.failWrites = false
        await initCountryOfResidence('US')
        expect(state.store.countryOfResidence).toBe('US')
    })

    it('of a pick keeps the stored country and reports nothing', async () => {
        await initCountryOfResidence('US')
        state.failWrites = true
        await expect(changeCountryOfResidence('IL')).rejects.toThrow('quota exceeded')
        expect(await getCountryOfResidence()).toBe('US')
        expect(state.events).toEqual([])

        state.failWrites = false
        expect(await changeCountryOfResidence('IL')).toBe('IL')
        expect(state.store.countryOfResidence).toBe('IL')
    })
})

describe('parseCountry', () => {
    it('returns an uppercase alpha-2 code, or undefined', () => {
        expect(parseCountry('us')).toBe('US')
        expect(parseCountry(' Il ')).toBe('IL')
        for (const value of ['', 'USA', 'United States', 'U1', null, undefined, 42, {}]) {
            expect(parseCountry(value)).toBeUndefined()
        }
    })
})

describe('initCountryOfResidence', () => {
    it('stores the first country', async () => {
        await initCountryOfResidence('us')
        expect(await getCountryOfResidence()).toBe('US')
    })

    it('never replaces a stored country', async () => {
        await initCountryOfResidence('US')
        await initCountryOfResidence('IL')
        expect(await getCountryOfResidence()).toBe('US')
    })

    it('ignores a missing or malformed country', async () => {
        await initCountryOfResidence(undefined)
        await initCountryOfResidence('Israel')
        expect(await getCountryOfResidence()).toBeUndefined()
    })

    it('reports nothing: the first country is not a change', async () => {
        await initCountryOfResidence('US')
        expect(state.events).toEqual([])
    })
})

describe('changeCountryOfResidence', () => {
    it('stores the pick and reports the change with both countries', async () => {
        await initCountryOfResidence('US')
        expect(await changeCountryOfResidence('il')).toBe('IL')
        expect(await getCountryOfResidence()).toBe('IL')
        expect(state.events).toEqual([{ type: 'country_change', countryOfResidence: 'IL', previousCountryOfResidence: 'US' }])
    })

    it('with nothing stored, the country the user was shown is the previous one', async () => {
        expect(await changeCountryOfResidence('IL', 'US')).toBe('IL')
        expect(state.events).toEqual([{ type: 'country_change', countryOfResidence: 'IL', previousCountryOfResidence: 'US' }])
    })

    it('picking the stored country again reports nothing', async () => {
        await initCountryOfResidence('US')
        expect(await changeCountryOfResidence('US')).toBe('US')
        expect(state.events).toEqual([])
    })

    it('picking the shown country when nothing was stored stores it and reports nothing', async () => {
        expect(await changeCountryOfResidence('US', 'US')).toBe('US')
        expect(await getCountryOfResidence()).toBe('US')
        expect(state.events).toEqual([])
    })

    it('with nothing stored and no shown country, stores the pick and reports nothing', async () => {
        expect(await changeCountryOfResidence('IL')).toBe('IL')
        expect(await changeCountryOfResidence('US', 'Israel')).toBe('US')
        expect(state.events).toEqual([{ type: 'country_change', countryOfResidence: 'US', previousCountryOfResidence: 'IL' }])
    })

    it('the same pick sent several times at once is reported once', async () => {
        await initCountryOfResidence('US')
        const answers = await Promise.all([changeCountryOfResidence('IL'), changeCountryOfResidence('IL'), changeCountryOfResidence('IL')])
        expect(answers).toEqual(['IL', 'IL', 'IL'])
        expect(state.events).toEqual([{ type: 'country_change', countryOfResidence: 'IL', previousCountryOfResidence: 'US' }])
    })

    it('a malformed pick changes nothing and returns the stored country', async () => {
        await initCountryOfResidence('US')
        expect(await changeCountryOfResidence('Israel')).toBe('US')
        expect(state.events).toEqual([])
    })
})
