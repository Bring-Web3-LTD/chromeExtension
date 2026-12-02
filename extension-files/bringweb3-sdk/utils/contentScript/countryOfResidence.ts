import { logger } from "../logger.js"

// The country of residence lives in the extension's storage (utils/background/countryOfResidence).
// Our own pages, the portal and the welcome page, keep nothing themselves: they ask for it
// and send the user's pick here. Both post to their own window; the caller has already checked
// the frame, the origin and the extension id.
//  GET_COUNTRY_OF_RESIDENCE                                      -> the stored country
//  SET_COUNTRY_OF_RESIDENCE { countryOfResidence, shownCountry } -> stores the pick, answers with it
// Answered with { to: 'bringweb3', action: 'COUNTRY_OF_RESIDENCE', countryOfResidence, requestId };
// the country is undefined when none is stored. `requestId` is the one the page sent, echoed
// back so the page can tell which of its messages an answer belongs to.
export const COUNTRY_ACTIONS = ['GET_COUNTRY_OF_RESIDENCE', 'SET_COUNTRY_OF_RESIDENCE']

export const relayCountryOfResidence = (data: { action: string, countryOfResidence?: unknown, shownCountry?: unknown, requestId?: unknown }, source: 'portal' | 'onboarding') => {
    const { action, countryOfResidence, shownCountry, requestId } = data
    logger.info(`[country-msg] ${action} event sent`, { source })
    chrome.runtime.sendMessage({ action, from: 'bringweb3', source, countryOfResidence, shownCountry })
        .then(res => {
            window.postMessage({ to: 'bringweb3', action: 'COUNTRY_OF_RESIDENCE', countryOfResidence: res?.countryOfResidence, requestId }, window.location.origin)
        })
        .catch(error => logger.warn(`[country-msg] ${action} failed`, error))
}
