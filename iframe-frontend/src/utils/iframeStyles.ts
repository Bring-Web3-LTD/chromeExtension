import compareVersions from "./compareVersions"

interface Styles {
    [key: string]: { [key: string]: { [key: string]: string } }
}

interface KeyFrames {
    [key: string]: string
}

export type IframePage = 'popup' | 'popupV2' | 'offerbar' | 'offerbarFramed' | 'notification' | 'widget' | 'widgetExpanded' | 'widgetExpandedV2'

// The standard entrance animation used by popup-like surfaces (keyframes in `keyFrames` below).
export const slideInAnimation = 'slideIn .3s ease-in-out'

/** Whether the user's system asks for reduced motion: the host iframe then skips its entrance animation. */
export const prefersReducedMotion = (): boolean =>
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

const iframeStyle: Styles = {
    default: {
        iframe: {
            animation: slideInAnimation,
            width: '480px',
            height: `435px`,
            borderRadius: '8px',
            display: 'block',
            top: '10px'
        }
    },
    yoroi: {
        iframe: {
            animation: slideInAnimation,
            width: '480px',
            height: `436px`,
            borderRadius: '16px',
            display: 'block',
            top: '10px'
        }
    },
    argent: {
        iframe: {
            animation: slideInAnimation,
            width: '360px',
            height: `600px`,
            borderRadius: '0px',
            display: 'block',
            top: '10px'
        }
    }
}

// The v2 popup design: one fixed size for every state (offer, turn off, deal terms, failed).
const iframeV2Style: Styles = {
    default: {
        iframe: {
            animation: slideInAnimation,
            width: '342px',
            height: `428px`,
            borderRadius: '12px',
            display: 'block',
            top: '10px'
        }
    }
}

const offerbarStyle: Styles = {
    default: {
        iframe: {
            animation: slideInAnimation,
            width: '93px',
            height: `482px`,
            borderRadius: '100px 0 0 100px',
            display: 'block',
            top: '144px',
            right: '0px'
        }
    }
}

const offerbarFramedStyle: Styles = {
    default: {
        iframe: {
            position: 'fixed',
            inset: '0',
            animation: slideInAnimation,
            height: '71px',
            width: `100vw`,
            borderRadius: '0px',
            pointerEvents: 'auto',
        }
    }
}

// Collapsed widget badge. The iframe is small (only the badge + its close overhang
// are visible) and transparent, anchored to the viewport top-right,
// position fixed, top 129px, right 15px, doesn't scroll.
// The idle "pulse" animation lives inside the iframe (CSS @keyframes on the badge), so
// no animation on the iframe element itself here.
const widgetStyle: Styles = {
    default: {
        iframe: {
            width: '80px',
            height: '96px',
            // The iframe has an 8px inset around the 64px badge (room for the
            // close overhang + the 1.07 idle pulse), and room below it for the
            // "Cashback" tag. Offset by 8px
            // badge position (top 129, right 15) so the badge itself lands there.
            top: '121px',
            right: '7px',
            borderRadius: '0px',
            border: 'none',
            background: 'transparent',
            display: 'block',
            animation: 'none',
            // Only the badge circle, the close button (tucked on the badge's top-right
            // edge) and the tag are hit-testable; the rest of the 80x96 box passes clicks
            // through to the host page. The layout: badge center (40,40) r32 (35 to clear
            // the 1.07 pulse), close center (68,21) r9 incl. ring (10 for antialias
            // headroom; the close doesn't pulse - only the badge button does), tag
            // (9,74)-(71,90), which pulses with the badge to (7,76)-(73,94). Compound
            // region, every part drawn counterclockwise: one drawn the other way would cut
            // a hole where it overlaps the badge.
            clipPath: "path('M5,40 a35,35 0 1,0 70,0 a35,35 0 1,0 -70,0 M58,21 a10,10 0 1,0 20,0 a10,10 0 1,0 -20,0 M5,72 v24 h70 v-24 z')",
        }
    }
}

// Widget expanded into the full AB. The expanded surface IS the standard popup
// (same per-platform dimensions), so we derive it from `iframeStyle` rather than
// duplicating sizes - only the deltas differ:
//  - top/right: anchored at the badge position so the AB grows out of the badge.
//  - animation: the scale/fade is done inside the iframe (framer-motion), so the
//    CSS slideIn is disabled. (Widget restores it when a navigation mounts straight
//    into the expanded AB, where no framer transition runs.)
//  - clipPath: cleared, since applyStyles only sets keys (never clears them) and the
//    collapsed badge's clip would otherwise linger and crop the AB.
const applyIframeOverrides = (styles: Styles, overrides: Record<string, string>): Styles => {
    const result: Styles = {}
    for (const [platform, value] of Object.entries(styles)) {
        result[platform] = { iframe: { ...value.iframe, ...overrides } }
    }
    return result
}

// Anchored at the SAME top/right as the collapsed `widget` iframe so the badge (which
// stays visible through the expand/collapse animations) never shifts when the iframe
// resizes. The AB card's own top-right corner sits at the badge, so it grows from /
// shrinks into it.
const widgetExpandedOverrides = {
    top: '121px',
    right: '7px',
    animation: 'none',
    clipPath: 'none',
}
const widgetExpandedStyle: Styles = applyIframeOverrides(iframeStyle, widgetExpandedOverrides)
const widgetExpandedV2Style: Styles = applyIframeOverrides(iframeV2Style, widgetExpandedOverrides)

const notificationIframeStyle: Styles = {
    default: {
        iframe: {
            animation: slideInAnimation,
            width: '480px',
            height: `56px`,
            borderRadius: '10px',
            display: 'block',
            top: '40px'
        }

    },
    yoroi: {
        iframe: {
            animation: slideInAnimation,
            width: '480px',
            height: `56px`,
            borderRadius: '12px',
            display: 'block',
            top: '40px'
        }

    },
    argent: {
        iframe: {
            animation: slideInAnimation,
            width: '400px',
            height: `50px`,
            borderRadius: '10px',
            display: 'block',
            top: '40px'
        }
    }
}

export const keyFrames: KeyFrames[] =
    [
        {
            name: 'slideIn',
            rules:
                `from {
        right: -300px;
      }
      to {
        right: 8px;
      }`
        }
    ]

const styleMap: Record<IframePage, Styles> = {
    popup: iframeStyle,
    popupV2: iframeV2Style,
    offerbar: offerbarStyle,
    offerbarFramed: offerbarFramedStyle,
    notification: notificationIframeStyle,
    widget: widgetStyle,
    widgetExpanded: widgetExpandedStyle,
    widgetExpandedV2: widgetExpandedV2Style,
}

// What the first purchase bonus line adds to the height of the surfaces that show it
const BONUS_HEIGHT: Partial<Record<IframePage, number>> = {
    popup: 53,
    widgetExpanded: 53,
    popupV2: 38,
    widgetExpandedV2: 38,
}

/**
 * Returns the merged iframe style for a given page type and platform.
 * Combines the hardcoded base style with any theme-provided overrides.
 */
export const getIframeStyle = (
    page: IframePage,
    platformName: string,
    version: string,
    themeIframeStyle?: Record<string, string>,
    zIndex?: number,
    hasBonus = false,
): { [key: string]: { [key: string]: string } } | { [key: string]: string } => {
    const styles = styleMap[page]
    const baseIframeStyle = styles[platformName.toLowerCase()] || styles['default']
    const isLegacy = compareVersions(version, '1.6.0') === -1

    // Server-driven per-platform stacking priority: just another iframe-style override
    const iframeStyleOverrides = zIndex !== undefined
        ? { ...themeIframeStyle, zIndex: String(zIndex) }
        : themeIframeStyle

    // Always spread into a fresh object: callers mutate the result (e.g. Widget strips
    // boxShadow / restores the slide-in per mode), which must never leak back into the
    // shared style-map singletons above.
    const iframe: Record<string, string> = { ...baseIframeStyle.iframe, ...iframeStyleOverrides }
    // Added to the final height, which the theme may have set
    const bonusHeight = hasBonus ? BONUS_HEIGHT[page] : undefined
    if (bonusHeight && iframe.height) iframe.height = `${parseFloat(iframe.height) + bonusHeight}px`
    // The surface appears in place for a user who asked their system for less motion
    if (iframe.animation && prefersReducedMotion()) iframe.animation = 'none'

    return isLegacy ? iframe : { iframe }
}