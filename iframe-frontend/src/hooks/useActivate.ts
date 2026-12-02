import { useCallback } from 'react'
import { useRouteLoaderData } from 'react-router-dom'
import activate from '../api/activate'
import { useAnalytics } from './useAnalytics'
import { useWalletAddress } from './useWalletAddress'
import { useActivationPayload } from './useActivationPayload'
import { sendMessage, ACTIONS } from '../utils/sendMessage'
import parseTime from '../utils/parseTime'
import { ACTIVATE_QUIET_TIME } from '../config'
import { declarationCountry } from '../utils/activationCountry'

/**
 * The popup's activation: calls /activate, then hands the redirect to the extension.
 * Resolves to whether the activation went through, so each popup design decides what a
 * failure looks like. A network error rejects.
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

    return useCallback(async (tokenSymbol: string = cryptoSymbols[0]): Promise<boolean> => {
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

        const { status, url: redirectUrl, iframeUrl, token } = await activate(body)

        if (status !== 200) return false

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
            followups,
            countryOfResidence: declarationCountry()
        })

        sendAnalyticsEvent('retailer_shop', {
            category: 'user_action',
            action: 'click',
            details: name
        })

        return true
    }, [activationPayload, cryptoSymbols, domain, verifiedMatch, flowId, followups, isDemo, isOfferBar, isTester, name, platformName, retailerId, sendAnalyticsEvent, url, userId, version, walletAddress])
}
