import { Fragment, useLayoutEffect, useRef, type ReactNode } from 'react'
import styles from './styles.module.css'
import parseOfferText from '../../../utils/parseOfferText'

const MAX_FONT_SIZE = 28
const MIN_FONT_SIZE = 19
const MAX_LINES = 2
// The design's line height is 120% of the font size, rounded (28/34, 22/26, 20/24, 19/23)
const lineHeightOf = (fontSize: number) => Math.round(fontSize * 1.2)

const ORDINAL = /(\d+)(st|nd|rd|th)\b/g

/** "1st order" -> "1" + superscript "st" + " order" */
const withOrdinalSuffixes = (text: string): ReactNode => {
    const parts: ReactNode[] = []
    let last = 0
    for (const match of text.matchAll(ORDINAL)) {
        const [, digits, suffix] = match
        const numberEnd = match.index + digits.length
        parts.push(
            <Fragment key={match.index}>
                {text.slice(last, numberEnd)}
                <sup className={styles.ordinal}>{suffix}</sup>
            </Fragment>
        )
        last = numberEnd + suffix.length
    }
    if (!parts.length) return text
    parts.push(text.slice(last))
    return parts
}

interface Props {
    id: string
    text: string | undefined
}

/**
 * The hero banner's headline. The banner has a fixed size, so the text takes the largest
 * font size that fits in two lines (28px down to 19px). Longer text is cut at two lines.
 */
const Headline = ({ id, text }: Props) => {
    const ref = useRef<HTMLHeadingElement>(null)

    useLayoutEffect(() => {
        const el = ref.current
        if (!el) return

        const fit = () => {
            for (let fontSize = MAX_FONT_SIZE; fontSize >= MIN_FONT_SIZE; fontSize--) {
                el.style.fontSize = `${fontSize}px`
                el.style.lineHeight = `${lineHeightOf(fontSize)}px`
                // Half a line of slack: the glyphs can stick a pixel out of their line box,
                // while a third line adds a whole line.
                if (el.scrollHeight < (MAX_LINES + .5) * lineHeightOf(fontSize)) break
            }
        }

        fit()
        // The text's width changes after the first fit, twice: when the theme's font rule
        // is added to <head> (it switches the family even if the font itself is blocked),
        // and when the web font, fetched only once this text uses it, arrives.
        const headObserver = new MutationObserver(fit)
        headObserver.observe(document.head, { childList: true })
        document.fonts?.addEventListener('loadingdone', fit)
        // The first fit can run while the iframe is still 1x1, before it opens to full size.
        // The banner is watched, not the headline: fitting resizes the headline, which would
        // re-trigger its own observer.
        const resizeObserver = new ResizeObserver(fit)
        resizeObserver.observe(el.parentElement ?? el)

        return () => {
            resizeObserver.disconnect()
            headObserver.disconnect()
            document.fonts?.removeEventListener('loadingdone', fit)
        }
    }, [text])

    return (
        <h1 id={id} ref={ref} className={styles.headline}>
            {parseOfferText(text, withOrdinalSuffixes)}
        </h1>
    )
}

export default Headline
