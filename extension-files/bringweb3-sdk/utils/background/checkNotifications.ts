import storage from "../storage/storage";
import checkEvents from "../api/checkEvents";
import getWalletAddress from "./getWalletAddress";
import { isMsRangeActive } from "./timestampRange";
import { logger } from "../logger";

const ERROR_BACKOFF_MS = 60 * 60 * 1000;

const falseReturn = { showNotification: false, token: '', iframeUrl: '' };

const requestCheck = async (showNotifications: boolean, walletAddress: WalletAddress, lastActivation?: number, cashbackUrl?: string) => {
    const now = Date.now();
    const timeSinceLastActivation = lastActivation ? now - lastActivation : undefined;

    let res;
    try {
        res = await checkEvents({ walletAddress: walletAddress as string, cashbackUrl, lastActivation, timeSinceLastActivation });
    } catch (error) {
        // Network failure or a non-JSON reply (e.g. a WAF block page): store the
        // backoff here too, or the next trigger retries immediately.
        logger.warn('notification check failed, backing off', { error });
        await Promise.all([
            storage.set('notificationCheck', [now, now + ERROR_BACKOFF_MS]),
            storage.set('lastCheckedWalletAddress', walletAddress ?? ''),
        ]);
        return falseReturn;
    }

    await Promise.all([
        // An error body has no nextCall; without a fallback the stored range is [now, NaN],
        // which reads as expired and retries on every navigation.
        storage.set('notificationCheck', [now, now + (res.nextCall ?? ERROR_BACKOFF_MS)]),
        // Dedup marker for WALLET_ADDRESS_UPDATE: the address this check actually used.
        // Not `walletAddress` - getWalletAddress writes that on navigation, so an account
        // switch would look unchanged by the time the wallet's broadcast arrives.
        storage.set('lastCheckedWalletAddress', walletAddress ?? ''),
    ]);

    const notification = {
        showNotification: res.showNotification as boolean,
        token: res.token as string,
        iframeUrl: res.iframeUrl as string,
        expiration: [now, now + res.expiration]
    }

    if (notification.showNotification && showNotifications) {
        await Promise.all([
            storage.set('notification', notification),
            storage.remove('lastActivation')
        ])
    }

    return notification
}

// The checks in progress, by wallet and activation: a new one of either needs its own answer.
// Tabs that load together all get here before the first response stores the next allowed
// time, so they share one request.
const inProgress = new Map<string, ReturnType<typeof requestCheck>>()

const checkNotifications = async (showNotifications: boolean, tabId?: number, cashbackUrl?: string, checkAnyway: boolean = false) => {
    const isTooEarly = async () => !checkAnyway && isMsRangeActive(await storage.get('notificationCheck'))

    if (await isTooEarly()) return falseReturn;

    const walletAddress = tabId ? await getWalletAddress(tabId) : await storage.get('walletAddress')

    const lastActivation = await storage.get('lastActivation')

    const key = JSON.stringify([walletAddress, lastActivation])

    // Again: getWalletAddress retries while a tab loads, and another tab's check may have
    // ended meanwhile. This tab then shows what that check stored. A check in progress goes
    // first, because it stores the next allowed time before the notification.
    if (!inProgress.has(key) && await isTooEarly()) {
        const notification = await storage.get('notification')
        return isMsRangeActive(notification?.expiration) ? notification : falseReturn
    }

    // No await between the get and the set, or two callers could both find nothing in progress.
    let check = inProgress.get(key)
    if (!check) {
        check = requestCheck(showNotifications, walletAddress, lastActivation, cashbackUrl)
            .finally(() => { inProgress.delete(key) })
        inProgress.set(key, check)
    }

    return check
}

export default checkNotifications;