import styles from './styles.module.css'
import { useCallback, useEffect, useState } from 'react'
import { useAnalytics } from '../../hooks/useAnalytics'
import OptOut from '../OptOut/OptOut'
import activate from '../../api/activate'
import CloseBtn from '../CloseBtn/CloseBtn'
import SwitchBtn from '../SwitchBtn/SwitchBtn'
import { sendMessage, ACTIONS } from '../../utils/sendMessage'
import { declarationCountry } from '../../utils/activationCountry'
import splitWordMaxFive from '../../utils/splitWordMaxFive'
import { useRouteLoaderData } from 'react-router-dom'
import toCaseString from '../../utils/toCaseString'
import { useWalletAddress } from '../../hooks/useWalletAddress'
import { useActivationPayload } from '../../hooks/useActivationPayload'
import { motion, AnimatePresence } from 'framer-motion'
import { ACTIVATE_QUIET_TIME } from '../../config'
import parseTime from '../../utils/parseTime'
import { Oval } from 'react-loader-spinner'
import CollaborationLogos from '../CollaborationLogos/CollaborationLogos'
import parseOfferText from '../../utils/parseOfferText'
import OfferTerms from '../OfferTerms/OfferTerms'

interface BringEventData {
    from: string;
    action: string;
    walletAddress: WalletAddress;
}

interface Props {
    closeFn: () => void;
    /**
     * Collapsed-widget mode only: when provided, the X and CloseBtn collapse the AB
     * back to the badge instead of closing + suppressing the domain. All other
     * actions (Activate / Pause Cashback) keep standard AB behavior.
     */
    onCollapse?: () => void;
}

const Offer = ({ closeFn, onCollapse }: Props) => {
    const { sendAnalyticsEvent } = useAnalytics()
    const { walletAddress, setWalletAddress } = useWalletAddress()
    const activationPayload = useActivationPayload()
    const {
        textMode,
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
        offerText,
        isOfferBar,
        bringTou,
        platformType,
        surface
    } = useRouteLoaderData('root') as LoaderData
    // A rewards platform inside an extension (CAB) has no wallet to connect: no Connect / Switch wallet
    const isRewardsExtension = platformType === 'rewards' && surface === 'extension'

    const [optOutOpen, setOptOutOpen] = useState(false)
    const [showTerms, setShowTerms] = useState(false)
    const [isOpted, setIsOpted] = useState(false)
    const [isDemo, setIsDemo] = useState(false)
    const [status, setStatus] = useState<'idle' | 'waiting' | 'activating' | 'done'>('idle')
    

    const activateAction = useCallback(async () => {
        setStatus('activating')

        const body: Parameters<typeof activate>[0] = {
            walletAddress,
            platformName,
            retailerId,
            url,
            domain,
            userId,
            tokenSymbol: cryptoSymbols[0],
            flowId,
            isOfferBar,
            activationPayload,
            // SDK version — lets the server decide whether to return an enriched iframeUrl
            version,
        }

        if (isTester && isDemo) body.isDemo = true

        const { status, url: redirectUrl, iframeUrl, token } = await activate(body)


        if (status !== 200) {
            setStatus('idle')
            return
        }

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

    }, [activationPayload, cryptoSymbols, domain, verifiedMatch, flowId, isDemo, isTester, name, platformName, retailerId, sendAnalyticsEvent, url, userId, version, walletAddress])


    // The popup is a dialog, but this component returns a fragment - there is no single
    // element to mark. #root already wraps the whole iframe, so use it rather than adding a
    // wrapper, which would put a new box in the layout the popup sizes against.
    // Deliberately no aria-modal: the merchant page behind us stays reachable.
    useEffect(() => {
        const root = document.getElementById('root')
        if (!root) return

        root.setAttribute('role', 'dialog')

        return () => {
            root.removeAttribute('role')
            root.removeAttribute('aria-label')
            root.removeAttribute('aria-labelledby')
        }
    }, [])

    // The dialog's name follows the panel on screen. Only the main view has a heading to
    // point at - it is unmounted while a sub-panel is open, which would leave
    // aria-labelledby dangling and the dialog nameless - so those name themselves.
    useEffect(() => {
        const root = document.getElementById('root')
        if (!root) return

        const label = showTerms ? 'Deal terms' : optOutOpen ? 'Turn off cashback offers' : null

        if (label) {
            root.setAttribute('aria-label', label)
            root.removeAttribute('aria-labelledby')
        } else {
            root.setAttribute('aria-labelledby', 'offer-details-text')
            root.removeAttribute('aria-label')
        }
    }, [showTerms, optOutOpen])

    useEffect(() => {
        if (status === 'done') return

        const walletAddressUpdate = (e: MessageEvent<BringEventData>) => {
            const { walletAddress, action } = e.data
            if (action !== 'WALLET_ADDRESS_UPDATE') return
            setWalletAddress(walletAddress)
        }

        window.addEventListener("message", walletAddressUpdate)

        return () => {
            window.removeEventListener("message", walletAddressUpdate)
        }
    }, [setWalletAddress, status])

    return (
        <>
            <CloseBtn withTime={!isOpted && !showTerms} overrideClose={onCollapse} />
            {/* Outside AnimatePresence: a live region that mounts with its message is missed. */}
            <div className="sr-only" role="status">
                {isOpted ? 'Cashback offers turned off' : optOutOpen ? 'Turn off cashback offers' : showTerms ? 'Deal terms' : ''}
            </div>
            <AnimatePresence>
                {
                    showTerms ?
                        <motion.div
                            id="offer-terms-container"
                            key="terms"
                            className={styles.container}
                            initial={{ x: "100%", opacity: 0 }}
                            animate={{ x: 0, opacity: 1 }}
                            exit={{ x: "100%", opacity: 0 }}
                            transition={{ duration: .2, ease: "easeInOut" }}
                        >
                            <OfferTerms onBack={() => setShowTerms(false)} />
                        </motion.div>
                        : !optOutOpen ?
                        <motion.div
                            id="offer-container"
                            key="main"
                            className={styles.container}
                            initial={{ x: 0, opacity: 1 }}
                            animate={{ x: 0, opacity: 1 }}
                            exit={{ x: "-100%", opacity: 0 }}
                            transition={{ duration: .2, ease: "easeInOut" }}
                        >
                            <div id="offer-top-container" className={styles.top_container}>
                                {walletAddress ?
                                    <div id="wallet-display-container" className={styles.wallet_container}>
                                        {/* On screen the address is truncated; the full value only
                                            exists for screen readers, which would otherwise read
                                            out the shortened string as if it were the address. */}
                                        <span id="wallet-address" className={styles.wallet} aria-hidden="true">{splitWordMaxFive(walletAddress)}</span>
                                        <span className="sr-only">Wallet address {walletAddress}</span>
                                    </div>
                                    : isRewardsExtension ? null :
                                    <button
                                        id="connect-wallet-btn"
                                        className={`${styles.wallet_container} ${styles.wallet} ${styles.connect_btn}`}
                                        onClick={() => sendMessage({ action: ACTIONS.PROMPT_LOGIN })}
                                    >
                                        Connect wallet
                                    </button>
                                }
                                {isRewardsExtension ? null :
                                    <SwitchBtn
                                    />
                                }
                                {walletAddress && isTester ?
                                    <div id="demo-container" className={styles.demo_container}>
                                        <input
                                            className={styles.demo_checkbox}
                                            type="checkbox"
                                            id='demo'
                                            onChange={(e) => setIsDemo(e.target.checked)}
                                        />
                                        <label id="demo-label" className={styles.demo_label} htmlFor="demo">Demo</label>
                                    </div> : null
                                }
                            </div>
                            <div id="offer-details" className={styles.details}>
                                <CollaborationLogos />
                                {/* The offer text is the popup's heading. Kept as a div with
                                    role=heading so the existing class - and the appearance -
                                    stay exactly as they are. */}
                                <div id="offer-details-text" className={styles.details_txt} role="heading" aria-level={1}>
                                    {parseOfferText(offerText)}
                                </div>
                            </div>
                            <div id="offer-action-container" className={styles.action_container}>
                                <button
                                    id="activate-btn"
                                    onClick={activateAction}
                                    className={styles.btn}
                                    disabled={status !== 'idle'}
                                    aria-label={toCaseString("Activate", textMode)}
                                    aria-busy={status !== 'idle'}
                                >
                                    {status === 'idle' ?
                                        toCaseString("Activate", textMode)
                                        :
                                        // The spinner renders its own role=progressbar with a
                                        // label, which would otherwise become the button's name.
                                        <span aria-hidden="true">
                                            <Oval
                                                visible={true}
                                                height="20"
                                                width="20"
                                                strokeWidth="4"
                                                strokeWidthSecondary="4"
                                                color="var(--primary-btn-processing-f-c, var(--primary-btn-f-c))"
                                                secondaryColor=""
                                            />
                                        </span>
                                    }
                                </button>

                                <div
                                    id="offer-action-btns-container"
                                    className={styles.btns_container}
                                >
                                    <button
                                        id="opt-out-btn"
                                        className={styles.action_btn}
                                        disabled={status !== 'idle'}
                                        onClick={() => setOptOutOpen(true)}
                                    >
                                        {toCaseString("Pause Cashback", textMode)}
                                    </button>
                                    <button
                                        id="cancel-btn"
                                        className={styles.action_btn}
                                        disabled={status !== 'idle'}
                                        onClick={async () => {
                                            await sendAnalyticsEvent('popup_close', {
                                                category: 'user_action',
                                                action: 'click',
                                                details: 'extension'
                                            })
                                            // Widget mode: analytics still fire above; collapse back to the
                                            // badge instead of closing + writing to quietDomains.
                                            if (onCollapse) {
                                                onCollapse()
                                                return
                                            }
                                            closeFn()
                                        }}
                                    >
                                        {toCaseString("Close", textMode)}
                                    </button>
                                </div>

                            </div>
                            <div id="offer-agree-text" className={styles.agree}>
                                By activating you agree to <button type="button" id="offer-terms-link" className={styles.terms} onClick={() => setShowTerms(true)}>Deal Terms</button>
                                {/* bringTou comes from the server for every platform; older backends omit it, so don't render a link with no URL */}
                                {bringTou ?
                                    <><span className={styles.terms_comma}>, </span><button type="button" id="offer-tou-link" className={styles.terms} onClick={() => sendMessage({ action: ACTIONS.OPEN_CASHBACK_PAGE, url: bringTou })}>Terms of Use</button></>
                                    : null
                                }
                            </div>
                        </motion.div>
                        :
                        <motion.div
                            id="opt-out-motion-container"
                            key="optout"
                            initial={{ x: "100%", opacity: 0 }}
                            animate={{ x: 0, opacity: 1 }}
                            exit={{ x: "100%", opacity: 0 }}
                            transition={{ duration: .2, ease: "easeInOut" }}
                            className={styles.container}
                        >
                            <OptOut
                                onClose={() => setOptOutOpen(false)}
                                onOpted={() => setIsOpted(true)}
                            />
                        </motion.div>
                }
            </AnimatePresence>
        </>
    )
}

export default Offer