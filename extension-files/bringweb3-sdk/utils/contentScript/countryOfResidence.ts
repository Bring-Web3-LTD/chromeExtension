import { logger } from "../logger.js"

// The country of residence lives in the extension's storage (utils/background/countryOfResidence).
// Our own pages, the portal, the welcome page and the popup, keep nothing themselves: they ask
// for it and send the user's pick here. The portal and the welcome page post to their own
// window; the popup posts from its iframe to the page. The caller has already checked the
// frame, the origin and the extension id.
//  GET_COUNTRY_OF_RESIDENCE                                      -> the stored country
//  SET_COUNTRY_OF_RESIDENCE { countryOfResidence, shownCountry } -> stores the pick, answers with it
// Answered with { to: 'bringweb3', action: 'COUNTRY_OF_RESIDENCE', countryOfResidence, requestId };
// the country is undefined when none is stored. `requestId` is the one the page sent, echoed
// back so the page can tell which of its messages an answer belongs to.
export const COUNTRY_ACTIONS = ['GET_COUNTRY_OF_RESIDENCE', 'SET_COUNTRY_OF_RESIDENCE']

type CountryAnswer = { to: 'bringweb3', action: 'COUNTRY_OF_RESIDENCE', countryOfResidence?: string, requestId?: unknown }

// The portal and the welcome page read the answer in their own window
const answerOwnWindow = (answer: CountryAnswer) => window.postMessage(answer, window.location.origin)

export const relayCountryOfResidence = (
    data: { action: string, countryOfResidence?: unknown, shownCountry?: unknown, requestId?: unknown },
    source: 'portal' | 'onboarding' | 'popup',
    answer: (answer: CountryAnswer) => void = answerOwnWindow,
) => {
    const { action, countryOfResidence, shownCountry, requestId } = data
    logger.info(`[country-msg] ${action} event sent`, { source })
    chrome.runtime.sendMessage({ action, from: 'bringweb3', source, countryOfResidence, shownCountry })
        .then(res => answer({ to: 'bringweb3', action: 'COUNTRY_OF_RESIDENCE', countryOfResidence: res?.countryOfResidence, requestId }))
        .catch(error => logger.warn(`[country-msg] ${action} failed`, error))
}
