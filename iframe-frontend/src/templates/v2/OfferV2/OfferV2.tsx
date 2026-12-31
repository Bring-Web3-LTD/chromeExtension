import styles from './styles.module.css'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useRouteLoaderData } from 'react-router-dom'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { Oval } from 'react-loader-spinner'
import BonusBanner from '../../../components/BonusBanner/BonusBanner'
import CloseBtn from '../../../components/CloseBtn/CloseBtn'
import PlatformLogo from '../../../components/PlatformLogo/PlatformLogo'
import { useAnalytics } from '../../../hooks/useAnalytics'
import { useActivate } from '../../../hooks/useActivate'
import { useDialogRoot } from '../../../hooks/useDialogRoot'
import { sendMessage, ACTIONS } from '../../../utils/sendMessage'
import { getInitials } from '../../../utils/getInitials'
import tokenLabel from '../../../utils/tokenLabel'
import { countryLineName, countryName, isListedCountry } from '../../../utils/countries'
import { assetForCountry } from '../../../utils/assetForCountry'
import { setPickedCountry } from '../../../utils/activationCountry'
import { storeKitCountry, type Stop } from '../../../utils/kitCountry'
import Headline from './Headline'
import TurnOff from './TurnOff'
import DealTerms from './DealTerms'
import CountryPicker, { type PickStatus } from './CountryPicker'

const HEADLINE_ID = 'offer-v2-headline'
const FAILED_HEADLINE = 'Failed to activate this deal, Sorry'
const UNAVAILABLE_HEADLINE = 'Cashback is not available in your country'

type View = 'offer' | 'turnOff' | 'terms' | 'country'
type Status = 'idle' | 'activating' | 'failed'

const PANEL_LABELS: Record<View, string | null> = {
    offer: null,
    turnOff: 'Turn off cashback offers',
    terms: 'Deal terms',
    country: 'Country of residence',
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
    const {
        platformName, displayPlatformName, cryptoSymbols, cryptoTokens, offerText, bringTou,
        countryOfResidence, assetChoices, campaignSymbol, firstPurchaseBonusUsd,
    } = useRouteLoaderData('root') as LoaderData
    const reduceMotion = useReducedMotion()
    const runActivation = useActivate()

    const [view, setView] = useState<View>('offer')
    const [status, setStatus] = useState<Status>('idle')
    const [isOpted, setIsOpted] = useState(false)
    // The failure is announced once, when it happens: not again on returning from a sub-panel
    const [announceFailure, setAnnounceFailure] = useState(false)

    // Rewards platforms: the country line, and the asset of a country picked in the popup.
    // Shown only when the server sent the choices and a country the picker lists.
    const [country, setCountry] = useState(isListedCountry(countryOfResidence) ? countryOfResidence : undefined)
    // undefined: no pick yet, the offer's own asset. null: the picked country has no asset
    // (the platform is not live there), so there is nothing to activate.
    const [pickedAsset, setPickedAsset] = useState<AssetChoice | null>()
    const [pickStatus, setPickStatus] = useState<PickStatus>('idle')
    // The country the last pick asked for, named while it is saving
    const [pickingCode, setPickingCode] = useState<string>()
    const [countryAnnouncement, setCountryAnnouncement] = useState('')
    const hasCountryLine = !!assetChoices?.length && !!country
    // Waiting for the extension's answer to a pick: dropped when the popup goes
    const stopPick = useRef<Stop>()
    useEffect(() => () => stopPick.current?.(), [])

    const symbol = pickedAsset?.symbol ?? cryptoSymbols[0]
    const assetName = pickedAsset ? pickedAsset.displayName ?? pickedAsset.symbol : tokenLabel({ cryptoSymbols, cryptoTokens })
    const unavailable = pickedAsset === null
    const headline = unavailable ? UNAVAILABLE_HEADLINE : pickedAsset?.offerText ?? offerText
    const busy = status === 'activating'

    useDialogRoot(HEADLINE_ID, PANEL_LABELS[view])

    const pickCountry = (code: string) => {
        stopPick.current?.()
        setPickStatus('saving')
        setPickingCode(code)
        setCountryAnnouncement('')
        stopPick.current = storeKitCountry(code, country, stored => {
            stopPick.current = undefined
            // The kit stores exactly the pick: any other answer is not its own (the page the
            // popup is in can post to it too) or a failed write
            if (stored !== code || !isListedCountry(stored) || !assetChoices) return setPickStatus('failed')
            // The line and the offer follow what the extension stored, not what was clicked
            setCountry(stored)
            setPickedCountry(stored)
            setPickedAsset(assetForCountry(assetChoices, campaignSymbol, stored) ?? null)
            setPickStatus('idle')
            setCountryAnnouncement(`Country of residence set to ${countryName(stored)}`)
            setView('offer')
        }, () => {
            stopPick.current = undefined
            setPickStatus('failed')
        })
    }

    // Back from the list drops a pick still waiting: its answer must not change the offer
    // the user went back to (and may be activating)
    const closePicker = () => {
        stopPick.current?.()
        stopPick.current = undefined
        setPickStatus('idle')
        setView('offer')
    }

    const activateAction = async () => {
        setStatus('activating')
        setAnnounceFailure(false)
        await runActivation(symbol)
        setStatus('failed')
        setAnnounceFailure(true)
    }

    const openPanel = (panelView: View) => {
        setAnnounceFailure(false)
        setCountryAnnouncement('')
        // Every opening of the list starts clean, whatever the last pick came to
        setPickStatus('idle')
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
        <div id="offer-v2" className={`${styles.popup} ${firstPurchaseBonusUsd ? styles.with_bonus : ''}`}>
            <CloseBtn className={styles.close} withTime={!isOpted && view !== 'terms'} overrideClose={onCollapse} />
            {/* Outside AnimatePresence: a live region that mounts with its message is missed. */}
            <div className="sr-only" role="status">
                {isOpted ? 'Cashback offers turned off' : PANEL_LABELS[view] ?? (announceFailure ? FAILED_HEADLINE : countryAnnouncement)}
            </div>
            <AnimatePresence initial={false}>
                {view === 'terms' ?
                    panel('terms', <DealTerms onBack={() => setView('offer')} />)
                    : view === 'country' && country ?
                    panel('country', <CountryPicker country={country} status={pickStatus} pickingCode={pickingCode} onPick={pickCountry} onBack={closePicker} />)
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
                                    {/* Keyed: a picked asset's cover gets a fresh load, and its own fallback */}
                                    <Cover key={symbol} symbol={symbol} />
                                    <Headline id={HEADLINE_ID} text={status === 'failed' ? FAILED_HEADLINE : headline} />
                                </div>
                                <div id="offer-v2-info" className={styles.info}>
                                    <div className={styles.info_row}>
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
                                    {unavailable ? null : <BonusBanner design="v2" />}
                                </div>
                            </div>
                            <div className={styles.footer}>
                                <div className={styles.actions}>
                                    <button
                                        id="activate-btn"
                                        className={styles.primary_btn}
                                        onClick={activateAction}
                                        disabled={busy || unavailable}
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
                                    <div>
                                        By activating you agree to <button type="button" id="offer-terms-link" className={styles.link} onClick={() => openPanel('terms')}>Deal Terms</button>
                                        {/* Older backends omit bringTou, so don't render a link with no URL */}
                                        {bringTou ?
                                            <>, <button type="button" id="offer-tou-link" className={styles.link} onClick={() => sendMessage({ action: ACTIONS.OPEN_CASHBACK_PAGE, url: bringTou })}>Terms of Use</button></>
                                            : null
                                        }
                                    </div>
                                    {hasCountryLine ?
                                        <div id="offer-v2-country-line" className={styles.country_line}>
                                            I declare <button
                                                type="button"
                                                id="offer-v2-country-btn"
                                                className={`${styles.link} ${styles.country_btn}`}
                                                // Starts with what the line shows (it may be the 3-letter code), then the full name
                                                aria-label={`${countryLineName(country) === countryName(country) ? countryName(country) : `${countryLineName(country)}, ${countryName(country)}`}, change country of residence`}
                                                disabled={busy}
                                                onClick={() => openPanel('country')}
                                            >{countryLineName(country)}</button> is my country of residence
                                        </div>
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
