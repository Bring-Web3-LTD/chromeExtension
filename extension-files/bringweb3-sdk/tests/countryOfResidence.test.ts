import { describe, it, expect, vi, beforeEach } from 'vitest'

const state = vi.hoisted(() => ({
    store: {} as Record<string, unknown>,
    events: [] as any[],
}))

vi.mock('../utils/logger', () => ({ logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() } }))
vi.mock('../utils/storage/storage', () => ({
    default: {
        get: vi.fn(async (key: string) => state.store[key]),
        set: vi.fn(async (key: string, value: unknown) => { state.store[key] = value }),
    },
}))
vi.mock('../utils/api/analytics', () => ({
    default: vi.fn(async (event: any) => { state.events.push(event) }),
}))

import { changeCountryOfResidence, getCountryOfResidence, initCountryOfResidence, parseCountry } from '../utils/background/countryOfResidence'

beforeEach(() => {
    state.store = {}
    state.events = []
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
