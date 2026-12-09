import { useEffect, useState, useCallback } from "react"
import { sendMessage, ACTIONS } from "../../utils/sendMessage"
import { declarationCountry } from "../../utils/activationCountry"
import { getIframeStyle } from "../../utils/iframeStyles"
import { useRouteLoaderData } from "react-router-dom"
import { useVariant } from "../../hooks/useVariant"
import PlatformLogo from "../../components/PlatformLogo/PlatformLogo"
import parseTime from "../../utils/parseTime"
import activate from "../../api/activate"
import { useAnalytics } from "../../hooks/useAnalytics"
import { useWalletAddress } from "../../hooks/useWalletAddress"
import { useActivationPayload } from "../../hooks/useActivationPayload"
import { useEscape } from "../../hooks/useEscape"
import { OB_ACTIVATE_QUIET_TIME } from "../../config"
import Optout from "./Optout/Optout"
import { getInitials } from "../../utils/getInitials"
import parseOfferText from "../../utils/parseOfferText"
import styles from "./styles.module.css"

const THIRTY_MIN_MS = 30 * 60 * 1000

const Framed = () => {
    // variantC uses a light-friendly platform logo (white circle) to sit on the
    // light gradient bar; other arms keep the default logo.
    const logoVariant = useVariant('ecko-topOB-coloring') === 'variantC' ? 'c' : undefined
    const {
        platformName,
        displayPlatformName,
        domain,
        cryptoSymbols,
        version,
        flowId,
        name,
        displayName,
        userId,
        retailerId,
        url,
        searchEngineDomain,
        offerBarSearch,
        networkUrl,
        isOfferBar,
        searchTermPattern,
        verifiedMatch,
        iconUrl,
        offerTextTb,
        backgroundColor,
        followups,
        iframeStyle: themeIframeStyle,
        zIndex
    } = useRouteLoaderData('root') as LoaderData

    const [showOptout, setShowOptout] = useState(false)
    const [isOptedOut, setIsOptedOut] = useState(false)
    const [status, setStatus] = useState<'idle' | 'activating' | 'done'>('idle')
    const { sendAnalyticsEvent } = useAnalytics()
    const { walletAddress } = useWalletAddress()
    const activationPayload = useActivationPayload()
    const [fallbackLogo, setFallbackLogo] = useState<string | null>(
        !iconUrl || iconUrl.trim() === '' ? getInitials(name) : null
    )

    const close = async () => {
        await sendAnalyticsEvent('popup_close', {
            category: 'user_action',
            action: 'click',
            details: 'extension'
        })
        if (isOptedOut) {
            sendMessage({ action: ACTIONS.CLOSE })
        } else {
            sendMessage({ action: ACTIONS.CLOSE, domain: ['google.com'], time: parseTime(THIRTY_MIN_MS, version), type: ['kdsi'], isRegex: [false] })
        }
    }

    // Escape does what the X button does.
    useEscape(close)

    const handleActivate = useCallback(async () => {
        setStatus('activating')

        const body: Parameters<typeof activate>[0] = {
            walletAddress,
            platformName,
            retailerId,
            url: networkUrl,
            domain,
            userId,
            tokenSymbol: cryptoSymbols[0],
            flowId,
            isOfferBar,
            networkUrl,
            searchEngineDomain,
            offerBarPageUrl: url,
            offerBarSearch,
            activationPayload,
            version
        }

        const { status, url: redirectUrl, iframeUrl, token } = await activate(body)

        if (status !== 200) {
            setStatus('idle')
            return
        }

        sendMessage({
            action: ACTIONS.ACTIVATE,
            url,
            // Backend resolves the quiet domain for every type; fall back to the
            // retailer domain only for tokens issued before verifiedMatch existed.
            domain: verifiedMatch?.match || domain,
            searchTermPattern,
            time: parseTime(OB_ACTIVATE_QUIET_TIME, version),
            redirectUrl,
            iframeUrl,
            token,
            flowId,
            platformName,
            quietDomainType: 'kds',
            isRegex: verifiedMatch?.isRegex || false,
            followups,
            countryOfResidence: declarationCountry()
        })

        sendAnalyticsEvent('retailer_shop', {
            category: 'user_action',
            action: 'click',
            details: name
        })

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activationPayload, cryptoSymbols, domain, verifiedMatch, searchEngineDomain, flowId, name, displayName, platformName, retailerId, sendAnalyticsEvent, url, userId, version, walletAddress, networkUrl, isOfferBar, offerBarSearch, searchTermPattern])

    useEffect(() => {
        sendMessage({ action: ACTIONS.OPEN, style: getIframeStyle('offerbarFramed', platformName, version, themeIframeStyle, zIndex) })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    return (
        <div className={`${styles.frameContainer} framed-transparent`}>
            {/* Top bar — fixed 71px strip at top of viewport */}
            <div
                id="tb-container"
                className={styles.tbBar}
                role="region"
                aria-label={showOptout ? "Turn off cashback offers" : "Cashback offer"}
            >
                {/* Outside the branch: a live region that mounts with its message is missed. */}
                <div className="sr-only" role="status">
                    {isOptedOut ? 'Cashback offers turned off' : showOptout ? 'Turn off cashback offers' : ''}
                </div>
                {showOptout ? (
                    <Optout
                        closeFn={() => setShowOptout(false)}
                        onOptOut={() => setIsOptedOut(true)}
                        onConfirmClose={close}
                    />
                ) : (
                    /* Inner wrapper — horizontal layout with padding */
                    <div id="tb-inner" className={styles.tbInner}>
                        {/* Left + center content (logos, names, offer text) */}
                        <div id="tb-left-center" className={styles.tbLeftCenter}>

                            {/* logos + names */}
                            <div id="tb-logos-names" className={styles.tbLogosNames}>
                                {/* Logos row — this is the layout anchor */}
                                <div id="tb-logos-row" className={styles.tbLogosRow}>
                                    <div id="tb-platform-logo" className={styles.tbPlatformLogo}>
                                        <PlatformLogo size='tb' platformName={platformName} variant={logoVariant} />
                                        <span id="tb-platform-name" className={styles.tbPlatformName}>
                                            {displayPlatformName || platformName}
                                        </span>
                                    </div>
                                    <span id="tb-plus" className={styles.tbPlus}>+</span>
                                    <div id="tb-retailer-logo" className={styles.tbRetailerLogo} style={backgroundColor ? { background: backgroundColor } : undefined}>
                                        {fallbackLogo ? (
                                            <span id="tb-retailer-initials" className={styles.tbRetailerInitials}>
                                                {fallbackLogo}
                                            </span>
                                        ) : (
                                            <img
                                                id="tb-retailer-logo-img"
                                                src={iconUrl}
                                                className={styles.tbRetailerImg}
                                                alt="retailer-logo"
                                                onError={() => setFallbackLogo(getInitials(name))}
                                            />
                                        )}
                                        <span
                                            id="tb-retailer-name"
                                            className={`${styles.tbRetailerName}${displayName === displayName.toUpperCase() ? ` ${styles.tbRetailerNameUppercase}` : ''}`}
                                        >
                                            {displayName}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Cashback offer text — centered, truncated */}
                            {/* The offer text is the bar's heading. Kept as a div with
                                role=heading so the existing class - and the appearance -
                                stay exactly as they are. */}
                            <div id="tb-offer-text" className={styles.tbOfferText} role="heading" aria-level={1}>
                                <span>
                                    {parseOfferText(offerTextTb)}
                                </span>
                            </div>
                        </div>

                        {/* Right side — Activate, Stop Offers, Close buttons */}
                        <div id="tb-buttons" className={styles.tbButtons}>
                            <button
                                id="tb-activate-btn"
                                className={styles.tbActivateBtn}
                                onClick={handleActivate}
                                disabled={status !== 'idle'}
                            >
                                ACTIVATE
                            </button>
                            <button
                                id="tb-opt-out-btn"
                                className={styles.tbOptOutBtn}
                                onClick={() => setShowOptout(true)}
                            >
                                Stop<br />Offers
                            </button>
                            {/* Close (X) button */}
                            <button id="tb-close-btn" className={styles.tbCloseBtn} onClick={close}>
                                <img src={`${import.meta.env.BASE_URL}icons/tb-close.svg`} alt="Close" />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}

export default Framed