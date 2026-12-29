import styles from './styles.module.css'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouteLoaderData } from 'react-router-dom'
import { motion, MotionConfig } from 'framer-motion'
import Offer from '../Offer/Offer'
import OfferV2 from '../../templates/v2/OfferV2/OfferV2'
import { useIsPopupV2, useIsWideWidget } from '../../hooks/useVariant'
import { sendMessage, ACTIONS } from '../../utils/sendMessage'
import { getIframeStyle, prefersReducedMotion, slideInAnimation, type IframePage } from '../../utils/iframeStyles'
import { widgetStorageKey, wasWidgetExpanded } from '../../utils/widgetSession'
import { useAnalytics } from '../../hooks/useAnalytics'
import { focusSurface } from '../../hooks/useFocusPanel'
import { useEscape } from '../../hooks/useEscape'
import tokenLabel from '../../utils/tokenLabel'

// The widget icon per asset (public/icons/widget). An asset that isn't listed gets the default one.
const ASSET_ICONS: Record<string, string> = {
    PAXG: 'gold',
    XAUT0: 'gold',
    USDC: 'usdc',
}

// The collapsed widget has two looks (A/B test): the round badge, and a wide pill with an
// "Activate cashback" button. This is all that differs between them. In the rest of the file
// "badge" means either one.
const BADGE = {
    page: 'widget' as IframePage,
    wrapClass: styles.wrap,
    buttonClass: styles.badge,
    textClass: styles.tag,
    closeClass: styles.close,
    text: 'Cashback',
    // Names the asset, which the icon shows only visually, and contains the visible text, so
    // voice control finds the button by it
    label: (asset: string) => `Open ${asset} cashback offer`,
    goldIcon: 'gold',
    bounce: [0, 1.15, 0.95, 1],
}
const WIDE: typeof BADGE = {
    page: 'widgetWide',
    wrapClass: styles.wideWrap,
    buttonClass: styles.wide,
    textClass: styles.wideCta,
    closeClass: styles.wideClose,
    text: 'Activate cashback',
    label: asset => `Activate cashback, open ${asset} offer`,
    goldIcon: 'gold-wide',
    bounce: [0, 1.05, 0.98, 1],
}

interface Props {
    closeFn: () => void
}

// collapsed     → idle badge
// expanding     → badge zooms out first; the AB card then scales up in its place
// expanded      → full AB, badge hidden
// collapsingOut → AB card zooms back down toward the badge corner; badge still hidden
// returning     → badge bounces back in
type Mode = 'collapsed' | 'expanding' | 'expanded' | 'collapsingOut' | 'returning'

const Widget = ({ closeFn }: Props) => {
    const { sendAnalyticsEvent } = useAnalytics()
    const {
        platformName,
        name,
        domain,
        version,
        iframeStyle: themeIframeStyle,
        zIndex,
        cryptoSymbols,
        cryptoTokens,
    } = useRouteLoaderData('root') as LoaderData
    // The expanded widget is the user's popup design, at that design's size
    const isPopupV2 = useIsPopupV2()
    const look = useIsWideWidget() ? WIDE : BADGE
    // The server puts the asset the user earns in their country first
    const assetIcon = ASSET_ICONS[cryptoSymbols[0]] ?? 'default'
    const icon = assetIcon === 'gold' ? look.goldIcon : assetIcon

    // No need to also key by retailer: the browser already stores this iframe's data
    // per top-level site (and per tab).
    const storageKey = useMemo(() => widgetStorageKey(platformName), [platformName])

    const [mode, setMode] = useState<Mode>(() => wasWidgetExpanded(platformName) ? 'expanded' : 'collapsed')

    // True while this page load sits in the expanded state it MOUNTED in (persisted via
    // sessionStorage from a previous navigation). In that flow there's no badge-to-AB
    // framer transition, so the iframe keeps the standard AB slide-in instead of the
    // widgetExpanded `animation: none`. Cleared once the mode changes, so a future
    // collapse → re-expand animates with framer only, like a first-time expand.
    const mountedExpanded = useRef(mode === 'expanded')

    // The AB card is rendered while expanding, expanded, and collapsing back down.
    const showPopup = ['expanding', 'expanded', 'collapsingOut'].includes(mode)
    // Badge and AB run in sequence: the badge zooms out first (the AB starts growing just
    // before it finishes), and bounces back in only after the AB has zoomed out.
    const showBadge = mode === 'collapsed' || mode === 'expanding' || mode === 'returning'
    // Iframe stays popup-sized (big, un-clipped) through ALL transitions - including the
    // badge bounce-in (returning), whose 1.15 overshoot would otherwise get cut top-right
    // by the small iframe's clipPath. It shrinks to the tiny badge iframe only once fully
    // collapsed.
    const popupSized = mode !== 'collapsed'

    // Size the host iframe for the current surface.
    useEffect(() => {
        const page = !popupSized ? look.page : isPopupV2 ? 'widgetExpandedV2' : 'widgetExpanded'
        const style = getIframeStyle(page, platformName, version, themeIframeStyle, zIndex)
        // The popup drop-shadow (theme `popupShadow` → iframe `boxShadow`) is shown ONLY
        // when fully expanded. During the grow/shrink the iframe is already full AB size,
        // so its shadow would hang AB-sized around the scaling card and only vanish when
        // the iframe finally resizes. Stripping it during the animation removes that.
        // getIframeStyle returns { iframe: {...} } (v1.6+) or a flat {...} (legacy); boxShadow
        // lives on whichever object carries the iframe-element props.
        const target = (style as { iframe?: Record<string, string> }).iframe ?? (style as Record<string, string>)
        if (mode !== 'expanded') target.boxShadow = 'none'
        // During the bounce-in the iframe is still full-size but nothing inside it is
        // actionable (badge/X clicks are guarded to 'collapsed'), so let the host page
        // receive clicks instead of the invisible iframe blocking them. Must be reset
        // explicitly in every other mode because applyStyles never clears keys.
        target.pointerEvents = mode === 'returning' ? 'none' : 'auto'
        // Navigations that mount straight into the expanded AB get the regular popup
        // slide-in (widgetExpanded disables it only because framer animates the
        // interactive badge-to-AB expand, which doesn't run here).
        if (mode === 'expanded' && mountedExpanded.current) target.animation = prefersReducedMotion() ? 'none' : slideInAnimation
        else if (mode !== 'expanded') mountedExpanded.current = false
        sendMessage({ action: ACTIONS.OPEN, style })
    }, [mode, popupSized, isPopupV2, look.page, platformName, version, themeIframeStyle, zIndex])

    // The iframe body defaults to the opaque popup background. Keep it opaque ONLY while
    // fully expanded - during the expand/collapse animations the body is transparent and the
    // .expanded card (which carries its own bg) scales over the page, so the whole AB grows
    // from / shrinks into the badge corner instead of a full-size body box lingering.
    useEffect(() => {
        const cls = 'bring-widget-collapsed'
        document.body.classList.toggle(cls, mode !== 'expanded')
        return () => document.body.classList.remove(cls)
    }, [mode])

    const expand = useCallback(() => {
        if (mode !== 'collapsed') return
        sendAnalyticsEvent('widget_click', {
            category: 'user_action',
            action: 'click',
            details: { retailer: name, domain },
            isWidget: true,
        })
        try {
            sessionStorage.setItem(storageKey, 'true')
        } catch {
            /* ignore - expansion still works, it just won't persist across navigation */
        }
        setMode('expanding')
        // The badge unmounts as the AB grows, which would drop focus to the merchant page.
        // This is the one surface the user opens themselves, so focus follows them into it.
        focusSurface()
    }, [mode, sendAnalyticsEvent, name, domain, storageKey])

    // Dismissing the badge is the widget's own close - unlike the expanded AB's X, which
    // sends the standard (unflagged) popup_close. Guarded to 'collapsed' so it stays inert
    // during the transitions, and so Escape can't double up with the expanded AB's own
    // handler (CloseBtn registers its own listener while the AB is open).
    const dismissBadge = useCallback(async () => {
        if (mode !== 'collapsed') return
        await sendAnalyticsEvent('popup_close', {
            category: 'user_action',
            action: 'click',
            details: 'extension',
            isWidget: true,
        })
        closeFn()
    }, [mode, sendAnalyticsEvent, closeFn])

    useEscape(dismissBadge)

    // Reversible close: collapse the AB back to the badge WITHOUT writing to quietDomains.
    // PARKED for now - the expanded AB's X/Close send the standard AB close instead
    // (CLOSE + quietDomains, same as the regular popup). Pass onCollapse={collapse} to
    // <Offer> below to rewire X/Close to this.
    const collapse = useCallback(() => {
        if (mode !== 'expanded') return
        try {
            sessionStorage.setItem(storageKey, 'false')
        } catch {
            /* ignore */
        }
        setMode('collapsingOut')
    }, [mode, storageKey])
    // Keeps the parked collapse path compiling under noUnusedLocals until it's rewired.
    void collapse

    const out = mode === 'collapsingOut'

    return (
        // With reduced motion on, the widget and the popup only fade, without scaling
        <MotionConfig reducedMotion="user">
            {showPopup && (
                <motion.div
                    id="bring-widget-expanded"
                    key="popup"
                    className={styles.expanded}
                    // Expand: wait for the badge to zoom out (0.2s overlap), then grow from
                    // 0.6 at the badge corner (persisted-expanded loads at 1, no pop).
                    // Collapse: zoom the whole card back down to 0.6 while fading, then hand
                    // control back to the badge (returning).
                    initial={mode === 'expanding' ? { scale: 0.6, opacity: 0 } : { scale: 1, opacity: 1 }}
                    animate={out ? { scale: 0.6, opacity: 0 } : { scale: 1, opacity: 1 }}
                    transition={out
                        ? { duration: 0.3, ease: 'easeIn' }
                        : {
                            // No overshoot here (unlike the badge bounce): the card is exactly
                            // the iframe's width and anchored top-right, so any scale > 1 pushes
                            // content past the clipped left edge and reads as a glitch.
                            scale: { delay: 0.2, duration: 0.5, ease: [0.22, 1, 0.36, 1] },
                            opacity: { delay: 0.2, duration: 0.3 },
                        }}
                    onAnimationComplete={() => {
                        if (mode === 'expanding') setMode('expanded')
                        else if (mode === 'collapsingOut') setMode('returning')
                    }}
                >
                    {/* To make X/Close collapse back to the badge instead of sending the
                        standard CLOSE (quietDomains), pass onCollapse={collapse} here and
                        remove the `void collapse` above. */}
                    {isPopupV2 ? <OfferV2 closeFn={closeFn} /> : <Offer closeFn={closeFn} />}
                </motion.div>
            )}
            {showBadge && (
                // The whole wrap (badge + its X) zooms out on expand and bounces back in on
                // return, so the X moves as one piece with the widget.
                <motion.div
                    id="bring-widget-collapsed"
                    className={look.wrapClass}
                    // Mounting mid-collapse (returning) starts the bounce from 0; the first
                    // mount while collapsed renders in place with no animation.
                    initial={mode === 'returning' ? { scale: 0, opacity: 0 } : false}
                    animate={mode === 'expanding'
                        ? { scale: 0, opacity: 0 }
                        : mode === 'returning'
                            ? { scale: look.bounce, opacity: [0, 1, 1, 1] }
                            : { scale: 1, opacity: 1 }}
                    transition={mode === 'expanding'
                        ? { duration: 0.35, ease: 'easeIn' }
                        : mode === 'returning'
                            ? { duration: 0.6, times: [0, 0.6, 0.8, 1], ease: 'easeOut' }
                            : { duration: 0 }}
                    onAnimationComplete={() => {
                        if (mode === 'returning') setMode('collapsed')
                    }}
                >
                    <button
                        id="bring-widget-badge"
                        type="button"
                        className={look.buttonClass}
                        aria-label={look.label(tokenLabel({ cryptoSymbols, cryptoTokens }))}
                        onClick={expand}
                    >
                        <span className={styles.icon}>
                            <img src={`${import.meta.env.BASE_URL}icons/widget/${icon}.svg`} alt="" />
                        </span>
                        <span className={look.textClass}>{look.text}</span>
                    </button>
                    <button
                        id="bring-widget-close"
                        type="button"
                        className={look.closeClass}
                        aria-label="Dismiss"
                        // Stays mounted through the transitions so it scales with the badge,
                        // but is only actionable once fully collapsed (guarded in dismissBadge).
                        onClick={dismissBadge}
                    >
                        <span
                            className={styles.closeIcon}
                            style={{
                                maskImage: `url(${import.meta.env.BASE_URL}icons/widget-x.svg)`,
                                WebkitMaskImage: `url(${import.meta.env.BASE_URL}icons/widget-x.svg)`,
                            }}
                        />
                    </button>
                </motion.div>
            )}
        </MotionConfig>
    )
}

export default Widget
