// The user's country of residence lives in the extension's storage, this page keeps
// none of it. The extension kit's content script runs in this very window: these two
// messages read the stored country and store the user's pick. The kit answers both
// with COUNTRY_OF_RESIDENCE (no country when none is stored yet), echoing the
// requestId so an answer is matched to its question.
//
// The kit's content script may not be listening yet when the page loads, so the
// read is repeated for about two seconds before giving up.
const ASK_ATTEMPTS = 8
const ASK_INTERVAL_MS = 250
// A pick is posted once: posting it again would store and report it again
const SET_TIMEOUT_MS = 3000

export const isCountryCode = (value: unknown): value is string =>
    typeof value === 'string' && /^[A-Z]{2}$/.test(value)

const exchange = (message: Record<string, unknown>, attempts: number, intervalMs: number): Promise<string | undefined> =>
    new Promise(resolve => {
        const extensionId = new URLSearchParams(window.location.search).get('extensionId')
        const requestId = crypto.randomUUID()
        const post = () => window.postMessage({ from: 'bringweb3', extensionId, requestId, ...message }, window.location.origin)
        let posted = 1
        const done = (country?: string) => {
            clearInterval(timer)
            window.removeEventListener('message', onAnswer)
            resolve(country)
        }
        const timer = setInterval(() => {
            if (posted++ >= attempts) return done()
            post()
        }, intervalMs)
        const onAnswer = (event: MessageEvent) => {
            // Only the kit's content script, which posts from this same window
            if (event.source !== window || event.origin !== window.location.origin) return
            const data = event.data
            if (!data || typeof data !== 'object' || data.to !== 'bringweb3' || data.action !== 'COUNTRY_OF_RESIDENCE') return
            // An answer to another question (an earlier one that came back late)
            if (data.requestId !== requestId) return
            done(isCountryCode(data.countryOfResidence) ? data.countryOfResidence : undefined)
        }
        window.addEventListener('message', onAnswer)
        post()
    })

/** The country of residence the extension stores, or undefined (none yet, or no answer). */
export const getKitCountry = () =>
    exchange({ action: 'GET_COUNTRY_OF_RESIDENCE' }, ASK_ATTEMPTS, ASK_INTERVAL_MS)

/**
 * Store the user's pick in the extension. `shownCountry` is the country the page
 * showed before the pick. Resolves to the stored country, or undefined when the
 * extension did not answer.
 */
export const setKitCountry = (countryOfResidence: string, shownCountry?: string) =>
    exchange({ action: 'SET_COUNTRY_OF_RESIDENCE', countryOfResidence, shownCountry }, 1, SET_TIMEOUT_MS)
