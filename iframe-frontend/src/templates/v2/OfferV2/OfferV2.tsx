import styles from './styles.module.css'
import { useState, type ReactNode } from 'react'
import { useRouteLoaderData } from 'react-router-dom'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { Oval } from 'react-loader-spinner'
import CloseBtn from '../../../components/CloseBtn/CloseBtn'
import PlatformLogo from '../../../components/PlatformLogo/PlatformLogo'
import { useAnalytics } from '../../../hooks/useAnalytics'
import { useActivate } from '../../../hooks/useActivate'
import { useDialogRoot } from '../../../hooks/useDialogRoot'
import { sendMessage, ACTIONS } from '../../../utils/sendMessage'
import { getInitials } from '../../../utils/getInitials'
import tokenLabel from '../../../utils/tokenLabel'
import Headline from './Headline'
import TurnOff from './TurnOff'
import DealTerms from './DealTerms'

const HEADLINE_ID = 'offer-v2-headline'
const FAILED_HEADLINE = 'Failed to activate this deal, Sorry'

type View = 'offer' | 'turnOff' | 'terms'
type Status = 'idle' | 'activating' | 'failed'

const PANEL_LABELS: Record<View, string | null> = {
    offer: null,
    turnOff: 'Turn off cashback offers',
    terms: 'Deal terms',
}

interface Props {
    closeFn: () => void
    /** Collapsed-widget mode only: the X and Close collapse the popup back to the badge. */
    onCollapse?: () => void
}

const RetailerLogo = () => {
    const { iconUrl, name, displayName, backgroundColor } = useRouteLoaderData('root') as LoaderData
    const [failed, setFailed] = useState(!iconUrl?.trim())

    return (
        // The disc carries the store's name: this design does not print it under the logo
        <span
            id="offer-v2-retailer-logo"
            className={styles.logo}
            role="img"
            aria-label={displayName || name}
            style={backgroundColor && !failed ? { background: backgroundColor } : undefined}
        >
            {failed ?
                <span className={styles.logo_initials} aria-hidden="true">{getInitials(name)}</span>
                :
                <img src={iconUrl} alt="" onError={() => setFailed(true)} />
            }
        </span>
    )
}

/** The gold-bars style cover behind the headline: one image per asset, none if we have no cover for it. */
const Cover = ({ symbol }: { symbol: string }) => {
    const [failed, setFailed] = useState(false)
    if (failed) return null

    return (
        <img
            className={styles.cover}
            src={`${import.meta.env.BASE_URL}images/covers/${symbol}.png`}
            alt=""
            onError={() => setFailed(true)}
        />
    )
}

const OfferV2 = ({ closeFn, onCollapse }: Props) => {
    const { sendAnalyticsEvent } = useAnalytics()
    const { platformName, displayPlatformName, cryptoSymbols, cryptoTokens, offerText, bringTou } = useRouteLoaderData('root') as LoaderData
    const reduceMotion = useReducedMotion()
    const runActivation = useActivate()

    const [view, setView] = useState<View>('offer')
    const [status, setStatus] = useState<Status>('idle')
    const [isOpted, setIsOpted] = useState(false)
    // The failure is announced once, when it happens: not again on returning from a sub-panel
    const [announceFailure, setAnnounceFailure] = useState(false)

    const symbol = cryptoSymbols[0]
    const assetName = tokenLabel({ cryptoSymbols, cryptoTokens })
    const busy = status === 'activating'

    useDialogRoot(HEADLINE_ID, PANEL_LABELS[view])

    const activateAction = async () => {
        setStatus('activating')
        setAnnounceFailure(false)
        try {
            // On success the extension navigates away, so the button stays busy until then
            if (await runActivation()) return
        } catch (error) {
            console.error('Activation failed:', error)
        }
        setStatus('failed')
        setAnnounceFailure(true)
    }

    const openPanel = (panelView: View) => {
        setAnnounceFailure(false)
        setView(panelView)
    }

    const closeAction = async () => {
        await sendAnalyticsEvent('popup_close', {
            category: 'user_action',
            action: 'click',
            details: 'extension'
        })
        if (onCollapse) {
            onCollapse()
            return
        }
        closeFn()
    }

    const transition = { duration: reduceMotion ? 0 : .2, ease: 'easeInOut' } as const
    const panel = (key: View, children: ReactNode) => (
        <motion.div
            id={`offer-v2-${key}`}
            key={key}
            className={styles.view}
            initial={{ x: '100%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0 }}
            transition={transition}
        >
            {children}
        </motion.div>
    )

    return (
        <div id="offer-v2" className={styles.popup}>
            <CloseBtn className={styles.close} withTime={!isOpted && view !== 'terms'} overrideClose={onCollapse} />
            {/* Outside AnimatePresence: a live region that mounts with its message is missed. */}
            <div className="sr-only" role="status">
                {isOpted ? 'Cashback offers turned off' : PANEL_LABELS[view] ?? (announceFailure ? FAILED_HEADLINE : '')}
            </div>
            <AnimatePresence initial={false}>
                {view === 'terms' ?
                    panel('terms', <DealTerms onBack={() => setView('offer')} />)
                    : view === 'turnOff' ?
                        panel('turnOff', <TurnOff onBack={() => setView('offer')} onOpted={() => setIsOpted(true)} />)
                        :
                        <motion.div
                            id="offer-v2-offer"
                            key="offer"
                            className={styles.view}
                            initial={{ x: '-100%', opacity: 0 }}
                            animate={{ x: 0, opacity: 1 }}
                            exit={{ x: '-100%', opacity: 0 }}
                            transition={transition}
                        >
                            <div className={styles.header} />
                            <div className={styles.content}>
                                <div id="offer-v2-hero" className={styles.hero}>
                                    <Cover symbol={symbol} />
                                    <Headline id={HEADLINE_ID} text={status === 'failed' ? FAILED_HEADLINE : offerText} />
                                </div>
                                <div id="offer-v2-info" className={styles.info}>
                                    <div className={styles.logos}>
                                        <RetailerLogo />
                                        <span className={styles.plus} aria-hidden="true">+</span>
                                        <span
                                            id="offer-v2-platform-logo"
                                            className={`${styles.logo} ${styles.logo_mark}`}
                                            role="img"
                                            aria-label={displayPlatformName || platformName}
                                        >
                                            {/* The mark alone: this design puts it on its own white disc */}
                                            <PlatformLogo platformName={platformName} size="sm" />
                                        </span>
                                    </div>
                                    <div className={styles.asset}>
                                        <div id="offer-v2-asset-label" className={styles.asset_label}>Receive cashback in</div>
                                        <div className={styles.asset_field} role="group" aria-labelledby="offer-v2-asset-label">
                                            <span id="offer-v2-asset-name" className={styles.asset_name}>{assetName}</span>
                                            {assetName !== symbol ?
                                                <span id="offer-v2-asset-ticker" className={styles.asset_ticker}>{symbol}</span>
                                                : null
                                            }
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className={styles.footer}>
                                <div className={styles.actions}>
                                    <button
                                        id="activate-btn"
                                        className={styles.primary_btn}
                                        onClick={activateAction}
                                        disabled={busy}
                                        aria-busy={busy}
                                        aria-label={status === 'failed' ? 'Activate again' : 'Activate'}
                                    >
                                        {busy ?
                                            // The spinner renders its own role=progressbar with a
                                            // label, which would otherwise become the button's name.
                                            <span aria-hidden="true">
                                                <Oval
                                                    visible={true}
                                                    height="20"
                                                    width="20"
                                                    strokeWidth="4"
                                                    strokeWidthSecondary="4"
                                                    color="currentColor"
                                                    secondaryColor=""
                                                />
                                            </span>
                                            : status === 'failed' ? 'Activate again' : 'Activate'
                                        }
                                    </button>
                                    <div className={styles.secondary_btns}>
                                        <button
                                            id="opt-out-btn"
                                            className={styles.secondary_btn}
                                            disabled={busy}
                                            onClick={() => openPanel('turnOff')}
                                        >
                                            Pause Cashback
                                        </button>
                                        <button
                                            id="cancel-btn"
                                            className={styles.secondary_btn}
                                            disabled={busy}
                                            onClick={closeAction}
                                        >
                                            Close
                                        </button>
                                    </div>
                                </div>
                                <div id="offer-v2-legal" className={styles.legal}>
                                    By activating you agree to <button type="button" id="offer-terms-link" className={styles.link} onClick={() => openPanel('terms')}>Deal Terms</button>
                                    {/* Older backends omit bringTou, so don't render a link with no URL */}
                                    {bringTou ?
                                        <>, <button type="button" id="offer-tou-link" className={styles.link} onClick={() => sendMessage({ action: ACTIONS.OPEN_CASHBACK_PAGE, url: bringTou })}>Terms of Use</button></>
                                        : null
                                    }
                                </div>
                            </div>
                        </motion.div>
                }
            </AnimatePresence>
        </div>
    )
}

export default OfferV2
