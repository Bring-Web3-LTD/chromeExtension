import storage from "../storage/storage"
import fetchDomains from "../api/fetchDomains"
import safeStringify from "./safeStringify"
import { fetchWhitelist } from "../api/fetchWhitelist"
import { ApiEndpoint } from "../apiEndpoint"
import { isMsRangeExpired } from "./timestampRange"
import { logger } from "../logger"

const MISSING_ALLOWLIST_TRIGGER = `no origin allowlist in cache`

let pending: Promise<any> | null = null;

export const updateCache = async () => {
    const [relevantDomainsCheck, relevantDomainsList, whitelistRaw, storedOriginAllowlist] = await Promise.all([
        storage.get('relevantDomainsCheck'),
        storage.get('relevantDomains'),
        storage.get('redirectsWhitelist'),
        storage.get('originAllowlist')
    ])
    let whitelist = whitelistRaw
    const whitelistEndpoint = ApiEndpoint.getInstance().getWhitelistEndpoint()

    let trigger: string | null = null
    const now = Date.now()

    // Check all conditions that would require a fetch
    if (!relevantDomainsList) {
        trigger = `no domains in cache`
    } else if (!Array.isArray(relevantDomainsList)) {
        trigger = `domains list isn't valid format`
    } else if (!relevantDomainsCheck) {
        trigger = `no domains timestamp check found__value: ${safeStringify(relevantDomainsCheck)}`
    } else if (!Array.isArray(relevantDomainsCheck)) {
        trigger = `invalid domains timestamp check format - not an array__value: ${safeStringify(relevantDomainsCheck)}`
    } else if (relevantDomainsCheck.length !== 2) {
        trigger = `invalid domains timestamp check format__length: ${relevantDomainsCheck.length} - value: ${safeStringify(relevantDomainsCheck)}`
    } else if (relevantDomainsCheck[0] >= now) {
        trigger = `cache expired - range start is bigger than Date.now()__value: ${safeStringify(relevantDomainsCheck)}, now: ${now}`
    } else if (now >= relevantDomainsCheck[1]) {
        trigger = `cache expired - range end is smaller than Date.now()`
    } else if (whitelistEndpoint && (!whitelist?.length || !Array.isArray(whitelist))) {
        trigger = `missing whitelist data`
    } else if (isMsRangeExpired(relevantDomainsCheck as [number, number], now)) {
        trigger = `cache expired - range is expired__range: ${safeStringify(relevantDomainsCheck)}, now: ${now}`
    } else if (!Array.isArray(storedOriginAllowlist)) {
        // The domains cache can be fresh while this key was never written: it was left by
        // an older kit, before the allowlist existed. Without a fetch the portal iframe
        // gets no listener until that cache expires. A successful fetch always writes the
        // key (even as []), so this stops firing after it.
        trigger = MISSING_ALLOWLIST_TRIGGER
    }

    if (!trigger) {
        return relevantDomainsList
    }

    if (pending) return pending;

    // Only the allowlist is missing: the domains cache itself is good, so a failed or
    // malformed fetch must not cost the user the popups it still serves.
    const domainsCacheIsGood = trigger === MISSING_ALLOWLIST_TRIGGER

    return pending = (async () => {
        try {
            const res = await fetchDomains(trigger, 30000);
            if (domainsCacheIsGood && !Array.isArray(res?.relevantDomains)) {
                throw new Error('invalid /domains response')
            }
            const { nextUpdateTimestamp, relevantDomains, flags, types, quietDomainsMaxLength, standDownOffset, originAllowlist } = res // nextUpdateTimestamp is the delta in milliseconds until the next update

            whitelist = await fetchWhitelist(30000)

            const storageUpdates = [
                storage.set('relevantDomains', { regexes: relevantDomains, flags }),
                storage.set('relevantDomainsCheck', [now, now + nextUpdateTimestamp]),
                storage.set('domainsTypes', types)
            ]

            // Origins allowed to relay PORTAL_ACTIVATE / postMessage to us. Always written,
            // so the content script can tell "fetched, nothing allowed" from "never fetched"
            // and only messages the background in the second case.
            // Revocation waits for the next /domains fetch - an allowlist, not a kill switch.
            storageUpdates.push(storage.set('originAllowlist', Array.isArray(originAllowlist) ? originAllowlist : []))

            if (quietDomainsMaxLength) {
                storageUpdates.push(storage.set('quietDomainsMaxLength', quietDomainsMaxLength))
            }

            // How long to quiet a domain on stand-down; SDK falls back to 1h.
            if (standDownOffset !== undefined) {
                storageUpdates.push(storage.set('standDownOffset', standDownOffset))
            }

            if (whitelist) {
                storageUpdates.push(storage.set('redirectsWhitelist', whitelist))
            }

            await Promise.all(storageUpdates)

            return await storage.get('relevantDomains')
        } catch (error) {
            if (!domainsCacheIsGood) throw error
            logger.warn('origin allowlist fetch failed - keeping the cached domains', { error })
            return relevantDomainsList
        } finally {
            pending = null;
        }
    })();
}