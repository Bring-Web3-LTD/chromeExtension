import { useCallback } from 'react'
import { useRouteLoaderData } from 'react-router-dom'
import activate from '../api/activate'
import { useAnalytics } from './useAnalytics'
import { useWalletAddress } from './useWalletAddress'
import { useActivationPayload } from './useActivationPayload'
import { sendMessage, ACTIONS } from '../utils/sendMessage'
import parseTime from '../utils/parseTime'
import { ACTIVATE_QUIET_TIME, ACTIVATE_TIMEOUT, LEAVING_TIMEOUT } from '../config'
import { declarationCountry } from '../utils/activationCountry'

/**
 * The popup's activation: calls /activate, then hands the redirect to the extension.
 * Resolves only when it failed, so each popup design decides what a failure looks like:
 * on success the extension opens the store and the popup goes with the page.
 * Failed is an error from /activate, or ACTIVATE_TIMEOUT with no redirect
 * (LEAVING_TIMEOUT when the page started to leave but never did).
 *
 * `tokenSymbol`: the asset the popup shows, when the user picked a country that gets another
 * asset than the offer's. The precomputed payload pays in the offer's asset, so it is dropped
 * then and the server builds the activation for the asset shown.
 */
export const useActivate = (isDemo = false) => {
    const { sendAnalyticsEvent } = useAnalytics()
    const { walletAddress } = useWalletAddress()
    const activationPayload = useActivationPayload()
    const {
        flowId,
        name,
        userId,
        platformName,
        retailerId,
        url,
        cryptoSymbols,
        isTester,
        version,
        domain,
        verifiedMatch,
        followups,
        isOfferBar,
    } = useRouteLoaderData('root') as LoaderData

    return useCallback(async (tokenSymbol: string = cryptoSymbols[0]): Promise<void> => {
        let resolveTimeout: () => void
        const timeout = new Promise<void>(resolve => { resolveTimeout = resolve })
        let timer = setTimeout(() => resolveTimeout(), ACTIVATE_TIMEOUT)

        const body: Parameters<typeof activate>[0] = {
            walletAddress,
            platformName,
            retailerId,
            url,
            domain,
            userId,
            tokenSymbol,
            flowId,
            isOfferBar,
            activationPayload: tokenSymbol === cryptoSymbols[0] ? activationPayload : null,
            // SDK version — lets the server decide whether to return an enriched iframeUrl
            version,
        }

        if (isTester && isDemo) body.isDemo = true

        // An answer that comes after the timeout is dropped: the user already sees the failure
        // and may be trying again
        const response = await Promise.race([
            activate(body).catch(error => console.error('Activation failed:', error)),
            timeout
        ])

        if (response?.status !== 200) return

        const { url: redirectUrl, iframeUrl, token } = response

        // Once the page starts to leave, a slow store gets more time. Not forever: the page may
        // never leave, e.g. the user chose to stay at the site's "unsaved changes" prompt
        window.addEventListener('beforeunload', () => {
            clearTimeout(timer)
            timer = setTimeout(resolveTimeout, LEAVING_TIMEOUT)
        }, { once: true })

        sendMessage({
            action: ACTIONS.ACTIVATE,
            url,
            domain: verifiedMatch?.match || domain,
            isRegex: verifiedMatch?.isRegex || false,
            time: parseTime(ACTIVATE_QUIET_TIME, version),
            redirectUrl,
            iframeUrl,
            token,
            flowId,
            platformName,
            quietDomainType: 'kds',
            followups: [...(followups ?? []), ...(response.followups ?? [])],
            countryOfResidence: declarationCountry()
        })

        sendAnalyticsEvent('retailer_shop', {
            category: 'user_action',
            action: 'click',
            details: name
        })

        return timeout
    }, [activationPayload, cryptoSymbols, domain, verifiedMatch, flowId, followups, isDemo, isOfferBar, isTester, name, platformName, retailerId, sendAnalyticsEvent, url, userId, version, walletAddress])
}
