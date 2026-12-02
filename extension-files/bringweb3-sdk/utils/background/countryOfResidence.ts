import analytics from "../api/analytics"
import storage from "../storage/storage"
import { logger } from "../logger"

// The country of residence the user declares on a rewards platform. It lives only here, in the
// extension's storage: apiRequest puts it on every POST, and the server picks the asset the
// user earns in by it. Nothing else reads it (stores and offers follow the detected country).
const KEY = 'countryOfResidence'

/** An uppercase ISO-3166 alpha-2 code, or undefined for anything else. */
export const parseCountry = (value: unknown): string | undefined =>
    typeof value === 'string' && /^[A-Za-z]{2}$/.test(value.trim()) ? value.trim().toUpperCase() : undefined

export const getCountryOfResidence = async (): Promise<string | undefined> => parseCountry(await storage.get(KEY))

// Every write reads the stored country first. One at a time, so two messages that arrive
// together (a page re-posting its pick, a pick during the first Activate) cannot both act on
// the same old value and report one change twice.
let queue: Promise<unknown> = Promise.resolve()
const inTurn = <T>(task: () => Promise<T>): Promise<T> => {
    const run = queue.then(task, task)
    queue = run.catch(() => { })
    return run
}

// storage.set normally caches the value before it is persisted, so a reader (a GET from our
// pages, apiRequest) could pick up a country whose write is still pending and then fails.
// Written without the cache, and the cached copy is dropped once the write settles either
// way: readers only ever load what storage really holds.
const persist = async (country: string): Promise<void> => {
    try {
        await storage.set(KEY, country, false)
    } finally {
        storage.invalidateCache(KEY)
    }
}

/**
 * The first country: the detected one at install, or the one shown to the user on their first
 * Activate click. Never replaces a stored country: only the user changes it, through
 * changeCountryOfResidence.
 */
export const initCountryOfResidence = (country: unknown): Promise<void> => inTurn(async () => {
    const next = parseCountry(country)
    if (!next || await getCountryOfResidence()) return
    await persist(next)
    logger.info(`[country] Country of residence set`, { country: next })
})

/**
 * The user picked a country (welcome page, portal or popup). `shown` is the country their
 * country line showed before the pick: it is the previous one when nothing was stored yet.
 * Reports the change, with both countries. Nothing is reported for a pick of the current
 * country, or when there is no previous country at all: a first country is not a change.
 * Returns the stored country.
 */
export const changeCountryOfResidence = (country: unknown, shown?: unknown): Promise<string | undefined> => inTurn(async () => {
    const next = parseCountry(country)
    const stored = await getCountryOfResidence()
    if (!next) return stored
    const previous = stored || parseCountry(shown)
    if (stored !== next) await persist(next)
    if (!previous || previous === next) return next
    logger.info(`[country] Country of residence changed`, { from: previous, to: next })
    // Best effort: the change itself is already stored.
    analytics({ type: 'country_change', countryOfResidence: next, previousCountryOfResidence: previous })
        .catch(error => logger.warn(`[country] Failed to report the country change`, { error }))
    return next
})
