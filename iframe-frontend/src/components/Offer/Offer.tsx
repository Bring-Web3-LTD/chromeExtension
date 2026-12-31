import styles from './styles.module.css'
import { useCallback, useEffect, useState } from 'react'
import { useAnalytics } from '../../hooks/useAnalytics'
import OptOut from '../OptOut/OptOut'
import CloseBtn from '../CloseBtn/CloseBtn'
import SwitchBtn from '../SwitchBtn/SwitchBtn'
import { sendMessage, ACTIONS } from '../../utils/sendMessage'
import splitWordMaxFive from '../../utils/splitWordMaxFive'
import { useRouteLoaderData } from 'react-router-dom'
import toCaseString from '../../utils/toCaseString'
import { useWalletAddress } from '../../hooks/useWalletAddress'
import { useActivate } from '../../hooks/useActivate'
import { useDialogRoot } from '../../hooks/useDialogRoot'
import { motion, AnimatePresence } from 'framer-motion'
import { Oval } from 'react-loader-spinner'
import CollaborationLogos from '../CollaborationLogos/CollaborationLogos'
import parseOfferText from '../../utils/parseOfferText'
import BonusBanner from '../BonusBanner/BonusBanner'
import OfferTerms from '../OfferTerms/OfferTerms'

const FAILED_TEXT = 'Failed to activate this deal, Sorry'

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
    const {
        textMode,
        isTester,
        offerText,
        bringTou,
        platformType,
        surface,
        firstPurchaseBonusUsd
    } = useRouteLoaderData('root') as LoaderData
    // A rewards platform inside an extension (CAB) has no wallet to connect: no Connect / Switch wallet
    const isRewardsExtension = platformType === 'rewards' && surface === 'extension'

    const [optOutOpen, setOptOutOpen] = useState(false)
    const [showTerms, setShowTerms] = useState(false)
    const [isOpted, setIsOpted] = useState(false)
    const [isDemo, setIsDemo] = useState(false)
    const [status, setStatus] = useState<'idle' | 'waiting' | 'activating' | 'done' | 'failed'>('idle')
    const isFailed = status === 'failed'
    const isBusy = status !== 'idle' && !isFailed
    const activateLabel = toCaseString(isFailed ? 'Activate again' : 'Activate', textMode)
    const runActivation = useActivate(isDemo)

    const activateAction = useCallback(async () => {
        setStatus('activating')
        await runActivation()
        setStatus('failed')
    }, [runActivation])


    useDialogRoot('offer-details-text', showTerms ? 'Deal terms' : optOutOpen ? 'Turn off cashback offers' : null)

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
                {isOpted ? 'Cashback offers turned off' : optOutOpen ? 'Turn off cashback offers' : showTerms ? 'Deal terms' : isFailed ? FAILED_TEXT : ''}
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
                            <div id="offer-details" className={`${styles.details} ${firstPurchaseBonusUsd ? styles.details_bonus : ''}`}>
                                {isFailed ?
                                    // Inline: a failure may be a lost connection, when an icon file would not load
                                    <svg
                                        id="offer-failed-icon"
                                        className={styles.failed_icon}
                                        width="38"
                                        height="38"
                                        viewBox="0 0 38 38"
                                        fill="currentColor"
                                        xmlns="http://www.w3.org/2000/svg"
                                        aria-hidden="true"
                                    >
                                        <path d="M13.3393 8.28921C16.0758 6.70827 19.2565 6.07105 22.3909 6.47549C25.525 6.8799 28.4393 8.30308 30.6848 10.5266C32.9304 12.7504 34.3828 15.6516 34.8179 18.7819C34.938 19.6479 34.334 20.4474 33.468 20.5678C32.6021 20.6881 31.8028 20.0837 31.6821 19.2179C31.3427 16.7756 30.2088 14.5114 28.4567 12.7764C26.7047 11.0417 24.431 9.93141 21.9858 9.61587C19.5404 9.30034 17.0592 9.79737 14.9242 11.0307C13.5195 11.8421 12.317 12.9438 11.3879 14.2499H14.25C15.1245 14.2499 15.8333 14.9588 15.8333 15.8332C15.8331 16.7075 15.1243 17.4166 14.25 17.4166H7.91667C7.04237 17.4166 6.33358 16.7075 6.33333 15.8332V9.4999C6.33333 8.62545 7.04222 7.91657 7.91667 7.91657C8.79112 7.91657 9.5 8.62545 9.5 9.4999V11.5177C10.5746 10.234 11.8705 9.13783 13.3393 8.28921Z" />
                                        <path d="M31.6665 31.6665V29.6456C30.5916 30.93 29.2967 32.0282 27.8272 32.8772C25.0907 34.4581 21.91 35.0953 18.7756 34.6909C15.6412 34.2865 12.7273 32.862 10.4817 30.6382C8.2361 28.4145 6.78365 25.5147 6.34861 22.3845C6.22825 21.5184 6.8324 20.719 7.69846 20.5986C8.56454 20.4782 9.36392 21.0824 9.48435 21.9485C9.82376 24.3908 10.9577 26.6534 12.7098 28.3885C14.4618 30.1235 16.7352 31.235 19.1807 31.5505C21.626 31.866 24.1074 31.3689 26.2423 30.1357C27.6466 29.3245 28.848 28.2221 29.777 26.9165H26.9165C26.042 26.9165 25.3331 26.2076 25.3331 25.3331C25.3331 24.4587 26.042 23.7498 26.9165 23.7498H33.2498C34.1243 23.7498 34.8331 24.4587 34.8331 25.3331V31.6665C34.8331 32.5409 34.1243 33.2498 33.2498 33.2498C32.3754 33.2498 31.6665 32.5409 31.6665 31.6665Z" />
                                    </svg>
                                    : <CollaborationLogos />
                                }
                                {/* The offer text is the popup's heading. Kept as a div with
                                    role=heading so the existing class - and the appearance -
                                    stay exactly as they are. */}
                                <div id="offer-details-text" className={`${styles.details_txt} ${isFailed ? styles.failed_txt : ''}`} role="heading" aria-level={1}>
                                    {isFailed ? FAILED_TEXT : parseOfferText(offerText)}
                                </div>
                                <BonusBanner />
                            </div>
                            <div id="offer-action-container" className={styles.action_container}>
                                <button
                                    id="activate-btn"
                                    onClick={activateAction}
                                    className={styles.btn}
                                    disabled={isBusy}
                                    aria-label={activateLabel}
                                    aria-busy={isBusy}
                                >
                                    {!isBusy ?
                                        activateLabel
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
                                        disabled={isBusy}
                                        onClick={() => setOptOutOpen(true)}
                                    >
                                        {toCaseString("Pause Cashback", textMode)}
                                    </button>
                                    <button
                                        id="cancel-btn"
                                        className={styles.action_btn}
                                        disabled={isBusy}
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