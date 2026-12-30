import storage from "../storage/storage"
import handleActivate from "./activate"
import addQuietDomain from "./addQuietDomain"
import checkNotifications from "./checkNotifications"
import getCashbackUrl from "./getCashbackUrl"
import getUserId from "./getUserId"
import { openExtensionCashbackPage } from "./openExtensionCashbackPage"
import { getOptOut, setOptOut } from "./optOut"
import { armFollowups, keepPurchase } from "./followups"
import { updateCache } from "./updateCache"
import { logger } from "../logger"
import { DAY_MS } from "../constants"
import { formatUntil } from "./timestampRange"
import { changeCountryOfResidence, getCountryOfResidence, initCountryOfResidence } from "./countryOfResidence"

// Never blocks or fails the activation it rides on
const storeFirstCountry = (country: unknown) => {
    initCountryOfResidence(country).catch(error => logger.warn('failed to store the country of residence', { error }))
}

// '24Hours' | '30Days' | 'forever' when the popup sent its preset label; the day count
// covers the keyless callers (e.g. setTurnOff, whose 'forever' is MAX_SAFE_INTEGER).
const describeWindow = (time: number, key?: string): string =>
    `${key || `${Math.round(time / DAY_MS)} day(s)`} (until ${formatUntil(Date.now() + time)})`

const handleContentMessages = (ready: Promise<unknown>, cashbackPagePath: string | undefined, showNotifications: boolean) => {
    const handle = (request: any, sender: chrome.runtime.MessageSender, sendResponse: (response?: any) => void) => {

        // Pulled out so they never reach the log: tokens (a followup can carry one too) and the
        // amounts of a purchase. The rest is spread so a new message field shows up without
        // touching this line.
        const { action, token, followups, captured, ...rest } = request

        const source = request.source || 'popup'

        logger.info(`[bg-msg] ${action} event received`)
        logger.debug(`[bg-msg] ${action} payload`, { ...rest, source, tabId: sender.tab?.id, hasToken: !!token, followups: followups?.length })

        // Generic followup trigger — followups can ride along with any interaction
        // point (activate | popup close | optout), so arm them at the listener level
        // rather than tying the trigger to a single action handler.
        // Another extension's ACTIVATE lands here too, and its purchase is not ours to read.
        if (Array.isArray(followups) && followups.length) {
            const isOwn = request.extensionId === chrome.runtime.id
            armFollowups(followups.filter(f => isOwn || !f?.capture), sender.tab?.id).catch(() => { })
        }

        switch (action) {
            case 'ACTIVATE': {
                const { domain, extensionId, time, redirectUrl, iframeUrl, token, flowId, quietDomainType, isRegex } = request
                // The first Activate declares the country the popup showed, when none is stored yet.
                // Only our own popup: another extension's ACTIVATE also lands here.
                if (extensionId === chrome.runtime.id) storeFirstCountry(request.countryOfResidence)
                handleActivate(domain, extensionId, source, cashbackPagePath, showNotifications, quietDomainType, isRegex, time, sender.tab?.id, iframeUrl, token, flowId, redirectUrl)
                    .then(() => sendResponse());
                return true;
            }
            case 'PORTAL_ACTIVATE': {
                const { domain, extensionId, time, iframeUrl, token, flowId, type, isRegex } = request
                if (extensionId === chrome.runtime.id) storeFirstCountry(request.countryOfResidence)
                handleActivate(domain, extensionId, source, cashbackPagePath, showNotifications,type, isRegex, time, sender.tab?.id, iframeUrl, token, flowId)
                    .then(() => sendResponse());
                return true;
            }
            case 'PURCHASE_AMOUNTS': {
                // The page before payment (utils/contentScript/readPurchase)
                keepPurchase(captured, request.url)
                    .catch(error => logger.error('failed to keep the purchase amounts', { error }))
                    .then(() => sendResponse())
                return true;
            }
            case 'GET_OPT_OUT': {
                getOptOut().then(res => sendResponse(res))
                return true;
            }
            case 'OPT_OUT': {
                const { time, domain, key } = request
                if (time < 0) {
                    logger.info(`[optout] User turned popups back on for all websites`)
                } else {
                    logger.info(`[optout] User opted out of ALL websites for ${describeWindow(time, key)}${domain ? ` — chose it on ${domain}` : ''}`)
                }
                setOptOut(time).then(res => sendResponse(res))
                return true;
            }
            case 'OPT_OUT_SPECIFIC': {
                const { domain, time, type, isRegex, key } = request
                if (!domain?.length) {
                    logger.warn(`[bg-msg] OPT_OUT_SPECIFIC ignored — missing domain`)
                    sendResponse({ error: 'Missing domain' })
                    return true
                }
                logger.info(`[optout] User opted out of ${domain} for ${describeWindow(time, key)}`)
                addQuietDomain(domain, time, type, isRegex).then(res => sendResponse(res))
                return true;
            }
            case 'GET_ORIGIN_ALLOWLIST': {
                // Bootstrap only: the content script asks when the key was never written.
                // updateCache() at init is gated on popupEnabled and the other callers are
                // circular (isWhitelisted needs an activation the portal must produce first),
                // so with popups disabled the list would stay empty forever and a self-hosted
                // portal would never activate. Fetch once here rather than dropping that gate.
                (async () => {
                    let list = await storage.get('originAllowlist')
                    if (!Array.isArray(list)) {
                        await updateCache()
                        list = await storage.get('originAllowlist')
                    }
                    const originAllowlist = Array.isArray(list) ? list : []
                    logger.debug(`[bg-msg] GET_ORIGIN_ALLOWLIST — resolved`, { count: originAllowlist.length })
                    sendResponse({ originAllowlist })
                })().catch(error => {
                    logger.error('failed to resolve origin allowlist', { error })
                    sendResponse({ originAllowlist: [] })
                })
                return true;
            }
            case 'GET_USER_ID': {
                // The portal in a rewards extension (CAB) has no wallet; this id is its identity.
                getUserId()
                    .then(userId => sendResponse({ userId }))
                    .catch(error => {
                        logger.error('failed to resolve user id', { error })
                        sendResponse({})
                    })
                return true;
            }
            case 'GET_COUNTRY_OF_RESIDENCE': {
                // The welcome page and the portal keep nothing themselves: they show what is stored here.
                getCountryOfResidence()
                    .then(countryOfResidence => sendResponse({ countryOfResidence }))
                    .catch(error => {
                        logger.error('failed to read the country of residence', { error })
                        sendResponse({})
                    })
                return true;
            }
            case 'SET_COUNTRY_OF_RESIDENCE': {
                // The user picked a country. `shownCountry`: what their country line showed before.
                const { countryOfResidence, shownCountry } = request
                changeCountryOfResidence(countryOfResidence, shownCountry)
                    .then(stored => sendResponse({ countryOfResidence: stored }))
                    .catch(error => {
                        logger.error('failed to store the country of residence', { error })
                        sendResponse({})
                    })
                return true;
            }
            case 'GET_POPUP_ENABLED': {
                storage.get('popupEnabled').then(res => {
                    logger.debug(`[bg-msg] GET_POPUP_ENABLED — resolved`, { isPopupEnabled: res })
                    sendResponse({ isPopupEnabled: res })
                })
                return true;
            }
            case 'SET_POPUP_ENABLED': {
                const { isPopupEnabled } = request
                storage.set('popupEnabled', isPopupEnabled)
                    .then(() => {
                        logger.debug(`[bg-msg] SET_POPUP_ENABLED — stored`, { isPopupEnabled })
                        sendResponse({ isPopupEnabled })
                    })
                    .catch(error => {
                        logger.error('failed to set popup enabled', { error });
                        sendResponse({ error: 'Failed to set popup enabled state' });
                    });
                return true;
            }
            case 'CLOSE': {
                const { time, domain, type, isRegex } = request
                if (!domain) {
                    logger.warn(`[bg-msg] CLOSE ignored — no domain in request`)
                    return true;
                }
                addQuietDomain(domain, time, type, isRegex)
                sendResponse({ message: 'domain added to quiet list' })
                return true;
            }
            case 'WALLET_ADDRESS_UPDATE': {
                const { walletAddress } = request
                logger.debug(`[bg-msg] WALLET_ADDRESS_UPDATE — ${walletAddress ? 'storing' : 'removing'} wallet address`)
                if (!walletAddress) {
                    storage.remove('walletAddress')
                        .then(() => sendResponse({ message: 'wallet address removed successfully' }))
                } else {
                    // Wallets fire this from every frame on every page load, so only an actual
                    // address change earns the gate-bypassing notification check. Compare against
                    // the address the last check used, not `walletAddress` - navigation writes
                    // that first on an account switch (getWalletAddress).
                    storage.get('lastCheckedWalletAddress')
                        .then(prev => {
                            if (prev === walletAddress) {
                                logger.debug(`[bg-msg] WALLET_ADDRESS_UPDATE — address unchanged, skipping`)
                                return
                            }
                            return storage.set('walletAddress', walletAddress as string)
                                .then(() => checkNotifications(showNotifications, undefined, getCashbackUrl(cashbackPagePath), true))
                        })
                        .catch(error => logger.error('failed to handle wallet address update', { error }))
                        .then(() => sendResponse(walletAddress))
                }
                return true;
            }
            case 'ERASE_NOTIFICATION':
                storage.remove('notification')
                    .then(() => sendResponse({ message: 'notification erased successfully' }))
                return true
            case 'OPEN_CASHBACK_PAGE':
                const { url } = request
                openExtensionCashbackPage(url || cashbackPagePath)
                sendResponse({ message: 'cashback page opened successfully' })
                return true
            case 'STOP_REMINDERS':
                storage.set('disableReminders', true)
                    .then(() => sendResponse({ message: 'stopped reminders successfully' }))
                return true
            default: {
                logger.warn(`[bg-msg] Unknown action: ${action}`);
                return true;
            }
        }
    }

    // Registered synchronously at startup (see bringInitBackground); the work waits for init.
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (request?.from !== 'bringweb3') return
        ready.then(() => handle(request, sender, sendResponse))
            .catch(error => logger.error(`[bg-msg] ${request.action} dropped - background init failed`, { error }))
        return true
    })
}

export default handleContentMessages;