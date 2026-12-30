import analytics from "../api/analytics";
import validateDomain from "../api/validateDomain";
import { DAY_MS, HOUR_MS } from "../constants";
import getStandDownRecord from "./getStandDownRecord";
import { registerRedirectChain, getChain, clearChain } from "./redirectChain";
import parseUrl from "../parseUrl";
import { reverseStr } from "../reverseStr";
import storage from "../storage/storage";
import handleActivate from "./activate";
import addQuietDomain from "./addQuietDomain";
import applyQuietDomainsUpdate from "./applyQuietDomainsUpdate";
import { armFollowups, cleanupExpiredFollowups, cleanupTabFollowups, processNavigation } from "./followups";
import getQuietDomain from "./getQuietDomain";
import getRelevantDomain from "./getRelevantDomain";
import getUserId from "./getUserId";
import getWalletAddress from "./getWalletAddress";
import isWhitelisted from "./isWhitelisted";
import sendMessage from "./sendMessage";
import showNotification from "./showNotification";
import { isMsRangeActive } from "./timestampRange";
import { logger } from "../logger";

type UrlSearchStatus = 'pending' | 'succeeded' | 'failed' | null;

interface InlineSearchData {
    status: "matched" | null;
    popupData: {
        token: string;
        isValid: boolean;
        iframeUrl: string;
        networkUrl: string;
        flowId: string;
        time: number;
        portalReferrers?: string[];
        placement?: any;
        isOfferBar: boolean;
        verifiedMatch: { match: string, isRegex: boolean },
        quietDomainType: string | string[];
    } | null;
}

interface TabState {
    urlSearchStatus: UrlSearchStatus;
    inlineSearch: InlineSearchData | null;
}

const tabStates = new Map<number, TabState>();

// Last handled URL per tab, to coordinate between onCommitted and onHistoryStateUpdated:
// a history event for the exact URL onCommitted just handled is the same visit.
const navUrls = new Map<number, string>();

type StandDown = { hop: string, match: string | string[] } | null;

// Returns the hop carrying an affiliate attribution param ('p' type), or null. Run once
// per navigation: the chain belongs to the page, not to the links scraped from it.
const findStandDown = async (chain: string[]): Promise<StandDown> => {
    for (const hop of chain) {
        const hit = await getRelevantDomain(hop, 'p');
        if (hit.matched) return { hop, match: hit.match };
    }
    return null;
};

// Only a stand-down quiets with this type, so it also tells its records from the others.
// It covers main nav + the inline page gate. No 's': that gate stops the scrape before any
// link is queried.
const STAND_DOWN_QUIET_TYPE = 'kdi';

// Quiets the domain. Resolves to true when this starts a stand-down, false when it extends a
// running one. One at a time: a page that rewrites its URL while loading navigates twice
// within milliseconds, and both would find no stand-down yet and report the same one.
let quietQueue: Promise<unknown> = Promise.resolve();
const quietForStandDown = (record: string, offset: number): Promise<boolean> => {
    const run = quietQueue.then(async () => {
        const quietDomains = await storage.get('quietDomains') || [];
        const isRunning = quietDomains.some((entry: any) =>
            entry.domain === record && entry.type === STAND_DOWN_QUIET_TYPE && isMsRangeActive(entry.time));
        // Replaces the (domain, type) record, so an expiring window extends to now + offset.
        await addQuietDomain(record, offset, STAND_DOWN_QUIET_TYPE, false);
        return !isRunning;
    });
    quietQueue = run.catch(() => { });
    return run;
};

// The affiliate param or redirect domain that matched: the regex's capture group. The regex
// runs on the reversed host, so a domain is turned back; only domains have a dot. A domains
// cache from before the server captured it has no group; its only match is the hop's URL,
// which must not be sent.
const getTrigger = (match: string | string[]): string | undefined => {
    const trigger = Array.isArray(match) && match.length > 1 ? match[match.length - 1]?.toLowerCase() : undefined;
    return trigger?.includes('.') ? reverseStr(trigger) : trigger;
};

// Every site we stand down on, retailer or not: a trigger like utm_campaign also matches
// elsewhere, and the event is how we see that. Only the domain is sent, never the URL.
// Not for a user who opted out: no offer was given up.
const reportStandDown = async (record: string, trigger: string | undefined, offset: number): Promise<void> => {
    if (isMsRangeActive(await storage.get('optOut'))) return;
    await analytics({ type: 'stand_down', domain: record.replace('*.', ''), trigger, standDownMs: offset });
};

// Another affiliate attributed the nav that led here: quiet the registrable domain
// ('*.<domain>'), suppressing the apex and every subdomain/path. Gated by the TLD
// regex — a host whose TLD we don't serve retailers on is skipped.
export const applyStandDown = async (url: string, chain: string[]): Promise<void> => {
    const record = await getStandDownRecord(url);
    if (!record) {
        logger.debug('stand-down skipped: TLD not recognized', { url });
        return;
    }

    const offset = (await storage.get('standDownOffset')) ?? HOUR_MS;
    const newEnd = Date.now() + offset;

    const { phase, time } = await getQuietDomain(record);

    // Never override our own activation.
    if (phase === 'activated') {
        logger.debug('domain already activated', { record });
        return;
    }

    // Already quiet at least as long as a fresh window — don't shorten it.
    if (time && time[1] >= newEnd) {
        logger.debug('domain already quiet past the stand-down window', { record, until: time[1] });
        return;
    }

    // New, or its window expires within the offset. Re-quiet only if still a stand-down.
    // Landed URL included: it's not in the chain (only 3xx hops are), and it's the only
    // thing tested when there was no redirect.
    const standDown = await findStandDown([...chain, url]);
    if (!standDown) {
        logger.debug('stand-down skipped: no affiliate attribution in the redirect chain', { record, chain });
        return;
    }

    const isNew = await quietForStandDown(record, offset);
    logger.info('stand-down detected - quieting domain', {
        record, offset, hop: standDown.hop, match: standDown.match, isNew,
    });

    // Best effort, and never holds up the navigation.
    if (isNew) reportStandDown(record, getTrigger(standDown.match), offset)
        .catch(error => logger.warn('failed to report the stand-down', { error }));
};

// `ready`: the listeners are registered synchronously at startup (see bringInitBackground);
// the navigation work waits for it.
const handleTabEvents = (ready: Promise<unknown>, cashbackPagePath: string | undefined, showNotifications: boolean, notificationCallback: (() => void) | undefined) => {

    // webNavigation and webRequest are validated present at init (see validatePermissions).
    registerRedirectChain();

    // Sends an INJECT to the content script and reacts to its response (activate / no_popup analytics).
    // Used both by validateAndInject (normal popup-check) and by the followups engine on a fire-response.
    const injectPopup = async (tabId: number, tab: chrome.tabs.Tab, popupData: any, phase: string, address: WalletAddress, sourceUrl?: string, isSpaNavigation: boolean = false) => {
        const userId = await getUserId()

        logger.info(`[bg-msg] INJECT event sent`);
        logger.debug(`[bg-msg] INJECT payload`, { tabId, phase, domain: parseUrl(tab.url!), iframeUrl: popupData.iframeUrl, flowId: popupData.flowId, isSpaNavigation });

        const res = await sendMessage(tabId, {
            action: 'INJECT',
            token: popupData.token,
            domain: parseUrl(tab.url!),
            iframeUrl: popupData.iframeUrl,
            userId,
            referrers: popupData.portalReferrers,
            page: popupData.framed ? 'framed' : (popupData.isOfferBar ? 'offerbar' : (phase === 'new' ? '' : phase)),
            flowId: popupData.flowId,
            stylesheet: popupData.stylesheet,
            placement: popupData.placement,
            framed: popupData.framed,
            isSpaNavigation
        });

        logger.debug(`[bg-msg] INJECT reply from content script`, { tabId, phase, status: res?.status, action: res?.action, message: res?.message });

        if (res?.action) {
            switch (res.action) {
                case 'activate':
                    handleActivate(popupData.verifiedMatch.match, chrome.runtime.id, 'popup', cashbackPagePath, popupData.quietDomainType, popupData.verifiedMatch.isRegex, popupData.time, tabId)
                    break;
                default:
                    logger.warn(`[inject] Unknown action: ${res.action}`);
                    break;
            }
        }

        if (res?.status !== 'success') {
            // 'iframe already open' means a popup is showing - not a no-popup outcome.
            if (res?.message === 'iframe already open') {
                logger.debug(`[inject] Popup already open - no_popup not reported`, { tabId, phase });
            } else {
                logger.info(`[inject] No popup — content script did not show it`, { tabId, phase, status: res?.status, message: res?.message });
                analytics({
                    type: 'no_popup',
                    userId,
                    walletAddress: address,
                    details: { url: sourceUrl ?? tab.url, match: popupData.verifiedMatch?.match, iframeUrl: popupData.iframeUrl, reason: res?.message, status: res?.status },
                    flowId: popupData.flowId
                })
            }
        }

        return res;
    };

    // Post-activation re-show. Takes the payload stored on the quietDomains entry — no
    // server round-trip, no relevant-domains match needed.
    const injectActivatedPopup = async (tabId: number, url: string, payload: any, isSpaNavigation: boolean) => {
        logger.info(`[popup-check] Showing activated popup (post-activation re-show)`, { tabId, url });
        const userId = await getUserId();
        const { iframeUrl, token, flowId, placement } = payload || {};

        logger.info(`[bg-msg] INJECT event sent`);
        logger.debug(`[bg-msg] INJECT payload`, { tabId, phase: 'activated', domain: url, iframeUrl, flowId, isSpaNavigation });

        const res = await sendMessage(tabId, {
            action: 'INJECT',
            iframeUrl,
            token,
            domain: url,
            userId,
            page: 'activated',
            flowId,
            placement,  // Pass placement configuration from payload
            isSpaNavigation
        });
        logger.debug(`[bg-msg] INJECT reply from content script`, { tabId, phase: 'activated', status: res?.status, action: res?.action, message: res?.message });
    };

    const validateAndInject = async (urlToCheck: string, tabId: number, tab: chrome.tabs.Tab, isInlineSearch: boolean = false, inlineSearchResult?: { match: string | string[], type?: string }, isSpaNavigation: boolean = false) => {

        // Inline search scans every link on the page (often 50-100), mostly non-matching. Logging each one
        // buries the signal, so inline links only log once they actually match; the main URL logs every step.
        if (!isInlineSearch) logger.debug(`[popup-check] Starting popup evaluation`, { tabId, urlToCheck, isSpaNavigation });

        if (isInlineSearch && tabStates.get(tabId)?.urlSearchStatus == 'succeeded') {
            logger.debug(`[popup-check] Skipped inline search — main URL search already succeeded`, { tabId });
            return;
        }

        const url = parseUrl(urlToCheck);

        const { matched, match, type } = await getRelevantDomain(urlToCheck, isInlineSearch ? 's' : 'kd');

        if (!matched) {
            if (!isInlineSearch) {
                logger.info(`[popup-check] No popup — domain not in relevant-domains list`, { tabId, url });
                await showNotification(tabId, cashbackPagePath, url, showNotifications, notificationCallback)
            }
            return;
        };

        logger.debug(`[popup-check] Domain matched`, { tabId, url, match, type, isInlineSearch });

        if (isInlineSearch) {
            const state = tabStates.get(tabId);
            if (state?.inlineSearch?.status === "matched") {
                logger.debug(`[popup-check] Skipped inline search — tab already matched`, { tabId });
                return;
            }
            if (!state) {
                tabStates.set(tabId, { urlSearchStatus: null, inlineSearch: { status: "matched", popupData: null } });
            } else {
                state.inlineSearch = { status: "matched", popupData: null };
            }
        }

        const { phase, payload } = await getQuietDomain(url, type);
        logger.debug(`[popup-check] Domain phase resolved`, { tabId, url, phase });

        const matches = [];
        if (isInlineSearch && inlineSearchResult) {
            matches.push({ match: inlineSearchResult.match, type: inlineSearchResult.type || '' });
        }
        matches.push({ match, type: type || '' });

        if (phase === 'new') {
            const now = Date.now();

            const optOut = await storage.get('optOut');

            if (isMsRangeActive(optOut, now)) {
                logger.info(`[popup-check] No popup — user opted out (global cooldown active)`, { tabId, url });
                return;
            } else {
                await storage.remove('optOut')
            }
        } else if (phase === 'activated') {
            // Main nav never reaches here — onMainNavigation handles activated before calling in.
            // Inline links don't re-show it: the user isn't on that domain.
            logger.info(`[popup-check] No popup — domain is activated`, { tabId, url });
            return;
        } else if (phase === 'quiet') {
            // TODO: if(phase === 'quiet') => Purchase-detector
            logger.info(`[popup-check] No popup — domain is quiet phase`, { tabId, url });
            await showNotification(tabId, cashbackPagePath, url, showNotifications, notificationCallback)
            return
        }

        const address = await getWalletAddress(tabId);
        const quietDomains = await storage.get('quietDomains') || [];

        if (!tabStates.has(tabId)) {
            tabStates.set(tabId, { urlSearchStatus: null, inlineSearch: null });
        }

        if (!isInlineSearch) {
            tabStates.get(tabId)!.urlSearchStatus = 'pending';
        }

        let popupData = await validateDomain({
            body: {
                phase,
                url: tab.url!,
                address,
                quietDomains,
                matches
            }
        });

        if (popupData?.quietDomainsChanged === true) {
            await applyQuietDomainsUpdate(popupData.quietDomains);
        }

        logger.debug(`[popup-check] Server validation result`, { tabId, url, isValid: popupData?.isValid, networkUrl: popupData?.networkUrl });

        if (!popupData.time) popupData.time = DAY_MS;

        if (Array.isArray(popupData.followups)) {
            armFollowups(popupData.followups, tabId).catch(() => { });
        }

        if (popupData.isValid === false) {
            logger.info(`[popup-check] No popup — server rejected, marking domain quiet`, { tabId, url, match: popupData.verifiedMatch?.match });
            addQuietDomain(popupData.verifiedMatch.match, popupData.time, popupData.quietDomainType, popupData.verifiedMatch.isRegex);

            if (isInlineSearch) return;

            const state = tabStates.get(tabId)!;
            state.urlSearchStatus = 'failed';

            if (!state.inlineSearch?.popupData) return;

            popupData = state.inlineSearch.popupData;
        }

        if (!await isWhitelisted(popupData.networkUrl)) {
            logger.info(`[popup-check] No popup — network URL not whitelisted`, { tabId, url, networkUrl: popupData.networkUrl });
            return;
        }

        if (!isInlineSearch) {
            tabStates.get(tabId)!.urlSearchStatus = 'succeeded';
        } else {
            const state = tabStates.get(tabId);
            if (state?.urlSearchStatus === 'succeeded') {
                logger.debug(`[popup-check] Skipped inline inject — main URL search already succeeded`, { tabId });
                return;
            }
            if (state?.urlSearchStatus === 'pending') {
                logger.debug(`[popup-check] Deferred inline popup — main URL search still pending`, { tabId });
                state.inlineSearch = { status: "matched", popupData };
                return;
            }
        }

        await injectPopup(tabId, tab, popupData, phase, address, urlToCheck, isSpaNavigation);
    };

    // Inline-search: scrape page links after load. No stand-down check — it already
    // quieted this page's base domain, so the 'i' gate below bails out.
    const onPageComplete = async (tabId: number, url: string) => {
        // Inline search is the secondary path — it runs on every page load and scans 50-100
        // links, so its skips stay at debug. The main URL's decisions log at info.
        const isPopupEnabled = await storage.get('popupEnabled');
        if (!isPopupEnabled) {
            logger.debug(`[popup-check] No inline search — popups disabled in extension settings`, { tabId, url });
            return;
        }

        const inlineSearchResult = await getRelevantDomain(url, "i");
        if (!inlineSearchResult.matched) return;

        const quietInlineSearch = await getQuietDomain(parseUrl(url), "i");
        if (quietInlineSearch.phase === 'quiet') {
            logger.debug(`[popup-check] No inline search — page is quiet`, { tabId, url });
            return;
        }

        const tab = await chrome.tabs.get(tabId);

        const response = await sendMessage(tabId, { action: 'GET_PAGE_LINKS' }, undefined, 0);

        if (response?.status !== 'success' || !response.links?.length) return;

        const uniqueLinks = [...new Set(response.links)] as string[];

        logger.debug(`[popup-check] Inline search — checking page links`, { tabId, url, links: uniqueLinks.length });


        await Promise.allSettled(
            uniqueLinks.map(link => validateAndInject(link, tabId, tab, true, { match: inlineSearchResult.match, type: inlineSearchResult.type }))
        );
    };

    const onMainNavigation = async (tabId: number, url: string, isSpaNavigation: boolean = false) => {
        logger.info(`[flow] Handling navigation`, { tabId, url, isSpaNavigation });

        // Read before the first await, so a concurrent navigation's clearChain
        // can't wipe this navigation's chain mid-flight.
        const chain = getChain(tabId);

        logger.debug('redirect chain', { url, isSpaNavigation, chain });

        const isPopupEnabled = await storage.get('popupEnabled');
        if (!isPopupEnabled) {
            logger.info(`[popup-check] No popup — popups disabled in extension settings`, { tabId, url });
            cleanupExpiredFollowups().catch(() => { });
            return;
        }

        const tab = await chrome.tabs.get(tabId);
        tabStates.delete(tabId);

        // Fire-and-forget: followups run independently of the normal popup flow.
        // The activated popup is allowed to re-show on the post-purchase page.
        processNavigation(tabId, url).then(async (followupResult) => {
            if (!followupResult) return;
            if (Array.isArray(followupResult.followups)) {
                await armFollowups(followupResult.followups, tabId).catch(() => { });
            }
            if (followupResult.iframeUrl && await isWhitelisted(followupResult.networkUrl)) {
                logger.info(`[followup] Eligible — showing followup popup`, { tabId, url, iframeUrl: followupResult.iframeUrl });
                const address = await getWalletAddress(tabId);
                await injectPopup(tabId, tab, followupResult, 'new', address, url, isSpaNavigation);
            } else {
                logger.info(`[followup] No popup — followup has no iframe or its network is not whitelisted`, { tabId, url });
                logger.debug(`[followup] Rejected followup result`, { tabId, url, iframeUrl: followupResult.iframeUrl, networkUrl: followupResult.networkUrl });
            }
        }).catch(error => logger.error(`[followup] Followup handling failed`, error));

        const activated = await getQuietDomain(parseUrl(url));
        if (activated.phase === 'activated') {
            logger.debug(`[popup-check] Activated phase detected`, { tabId, url, phase: activated.phase, time: activated.time });
            await injectActivatedPopup(tabId, url, activated.payload, isSpaNavigation);
            return;
        }

        await applyStandDown(url, chain);

        await validateAndInject(url, tabId, tab, false, undefined, isSpaNavigation);
    };

    // Reset the chain at nav start (before any 3xx hop), so a nav — even one that
    // preempts an uncommitted nav — can't inherit a leftover chain.
    chrome.webNavigation.onBeforeNavigate.addListener(({ tabId, frameId }) => {
        if (frameId !== 0) return;
        clearChain(tabId);
    }, { url: [{ schemes: ['http', 'https'] }] });

    // Full navigations — always processes.
    chrome.webNavigation.onCommitted.addListener(async ({ tabId, frameId, url }) => {
        if (frameId !== 0) return;
        logger.debug(`[nav] URL changed (full page navigation)`, { tabId, url });
        navUrls.set(tabId, url);
        ready.then(() => onMainNavigation(tabId, url)).catch(error => logger.error(`[flow] Navigation handling failed`, error));
    }, { url: [{ schemes: ['http', 'https'] }] });

    // SPA navigations — only processes if onCommitted hasn't handled this URL. Route
    // changes fire no request, so the chain still holds this visit's arrival hops.
    chrome.webNavigation.onHistoryStateUpdated.addListener(async ({ tabId, frameId, url }) => {
        if (frameId !== 0) return;
        if (navUrls.get(tabId) === url) {
            logger.debug(`[nav] SPA URL change ignored — same URL already handled`, { tabId, url });
            return;
        }
        logger.debug(`[nav] URL changed (SPA / history state update)`, { tabId, url });
        navUrls.set(tabId, url);
        ready.then(() => onMainNavigation(tabId, url, true)).catch(error => logger.error(`[flow] Navigation handling failed`, error));
    }, { url: [{ schemes: ['http', 'https'] }] });

    chrome.webNavigation.onCompleted.addListener(async ({ tabId, frameId, url }) => {
        if (frameId !== 0) return;
        ready.then(() => onPageComplete(tabId, url)).catch(error => logger.error(`[popup-check] Inline search failed`, error));
    }, { url: [{ schemes: ['http', 'https'] }] });

    chrome.tabs.onRemoved.addListener((tabId) => {
        tabStates.delete(tabId);
        navUrls.delete(tabId);
        clearChain(tabId);
        cleanupTabFollowups(tabId).catch(() => { });
    });
}

export default handleTabEvents;
