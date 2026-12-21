import { ApiEndpoint, EndpointName } from "./utils/apiEndpoint.js"
import storage from "./utils/storage/storage.js"
import { validatePermissions } from './utils/background/validatePermissions';
import { checkAndRunMigration } from './utils/background/dataMigration';
import handleContentMessages from './utils/background/handleContentMessages';
import handleTabEvents from './utils/background/handleTabEvents';
import { ENV_ENDPOINT } from "./utils/config.js";
import { updateCache } from "./utils/background/updateCache.js";
import { initOnboarding } from "./utils/background/onboarding.js";
import { logger } from "./utils/logger.js";

interface Configuration {
    identifier: string
    apiEndpoint: string
    baseUrl?: string
    whitelistEndpoint?: string
    cashbackPagePath?: string
    isEnabledByDefault: boolean
    showNotifications?: boolean
    notificationCallback?: () => void
    onboarding?: { on: boolean }
}
/**
 * Initializes the background script for the Bring extension.
 *
 * @async
 * @function bringInitBackground
 * @param {Object} configuration - The configuration object.
 * @param {string} configuration.identifier - The identifier for the extension.
 * @param {string} configuration.apiEndpoint - The API endpoint: 'prod'. 'sandbox' is deprecated: it is still accepted, with a console warning. The value does not change where requests go, so switching to 'prod' changes nothing.
 * @param {string} [configuration.baseUrl] - Optional full API endpoint every request is sent to, e.g. 'https://api.partner.com/bring'. Bring's own host and paths are skipped entirely. Throws at init if it isn't a valid URL.
 * @param {string} configuration.whitelistEndpoint - Endpoint for whitelist of redirect urls.
 * @param {string} [configuration.cashbackPagePath] - Optional path to the cashback page.
 * @param {boolean} [configuration.isEnabledByDefault] - Determine if the user see the popup by default. defaults to true.
 * @param {boolean} [configuration.showNotifications] - Determine if the extension should show notifications about new rewards. defaults to true.
 * @param {Object} [configuration.onboarding] - Opt-in: open Bring's welcome page on first install and pair the install with the campaign the user came from.
 * @param {boolean} configuration.onboarding.on - Turns the onboarding flow on. defaults to false.
 * @throws {Error} Throws an error if identifier or apiEndpoint is missing, or if apiEndpoint is invalid.
 * @returns {Promise<void>}
 *
 * @description
 * This function sets up the background processes for the Bring extension. It initializes
 * the API endpoint, sets up listeners for alarms, runtime messages, and tab updates.
 * It handles various actions such as opting out, closing notifications, injecting content
 * based on URL changes, and managing quiet domains.
 *
 * The function performs the following tasks:
 * - Validates and sets the API endpoint
 * - Updates the cache
 * - Sets up listeners for alarms to update cache periodically
 * - Handles runtime messages for opting out and closing notifications
 * - Monitors tab updates to inject content or show notifications based on URL changes
 * - Validates domains and manages quiet domains
 *
 * @example
 * bringInitBackground({
 *   identifier: '<bring_identifier>',
 *   apiEndpoint: 'prod',
 *   whitelistEndpoint: 'https://example.com/whitelist.json',
 *   isEnabledByDefault: true,
 *   cashbackPagePath: '/cashback.html'
 * });
 */

const ENDPOINT = ENV_ENDPOINT as EndpointName

const bringInitBackground = async ({ identifier, apiEndpoint, baseUrl, cashbackPagePath, whitelistEndpoint, isEnabledByDefault = true, showNotifications = true, notificationCallback, onboarding }: Configuration) => {
    if (!identifier || !apiEndpoint) throw new Error('Missing configuration')
    validatePermissions()
    if (ENDPOINT) logger.debug('endpoint configured', { ENDPOINT });

    if (!['prod', 'sandbox'].includes(apiEndpoint)) throw new Error('unknown apiEndpoint')
    // Not through the logger, which is silent unless debug mode is on: the partner's developers should see it.
    if (apiEndpoint === 'sandbox') console.warn("[Bring] apiEndpoint 'sandbox' is deprecated: Bring's sandbox environment is shut down. Set apiEndpoint: 'prod'; this does not change where requests go.")
    const apiEndpointInstance = ApiEndpoint.getInstance()
    apiEndpointInstance.setApiEndpoint(ENDPOINT || apiEndpoint as EndpointName)
    apiEndpointInstance.setWhitelistEndpoint(whitelistEndpoint || '')
    apiEndpointInstance.setApiKey(identifier)
    // Throws on a malformed value, like the apiEndpoint check above.
    if (baseUrl) apiEndpointInstance.setBaseUrl(baseUrl)

    // Initialize debug cache after API endpoint is set
    storage.initializeDebugCache()

    // Settles once the environment and the migration are in place.
    const ready = (async () => {
        // Dev environment segment. Later bringCache.set('envName', ...) calls sync the instance
        // through the storage helper; this read covers a restarted worker.
        apiEndpointInstance.setEnvName(await storage.get('envName') || '')

        let popupEnabled = await storage.get('popupEnabled')

        if (popupEnabled === undefined) {
            await storage.set('popupEnabled', isEnabledByDefault)
            popupEnabled = isEnabledByDefault
        }

        await checkAndRunMigration();
        return popupEnabled as boolean
    })()

    // A failed fetch must not take the navigation listeners down with it: without them the
    // popup never runs again for this worker's lifetime. The cache retries on the next
    // navigation anyway.
    const cacheReady = ready.then(popupEnabled =>
        popupEnabled ? updateCache().catch(error => logger.error('initial cache update failed', { error })) : undefined)

    // Registered before the first await settles: Chrome hands the event that woke the worker
    // (a message, a navigation) only to listeners added synchronously at startup. A listener
    // added after an await misses it, so the first click after the worker idled did nothing.
    // Each handler waits for the init above before doing its work.
    handleContentMessages(ready, cashbackPagePath, showNotifications)
    handleTabEvents(cacheReady, cashbackPagePath, showNotifications, notificationCallback)

    // Onboarding (opt-in). Same rule: its install listener is registered here, synchronously.
    if (onboarding?.on) initOnboarding(ready)

    await cacheReady
}

export default bringInitBackground