import { logger } from "../logger"

// Reads the amounts of a purchase on a store's own checkout pages, with the selectors the server
// sent on activation (see utils/background/followups.ts). Only the listed elements are read,
// and only an amount or an order number leaves this file: never the text around it.

const READ_EVERY_MS = 500
// The page may still be calculating: an amount counts once two reads in a row agree
const GIVE_UP_AFTER_MS = 10_000

const OTHER_DOLLARS = /\b(?:CAD|AUD|NZD|HKD|SGD|MXN)\b|\b(?:CA|C|AU|A|NZ|HK|SG|S|MX|R)\$/
const DOLLARS = /\$\s?(\d[\d,]*(?:\.\d{1,2})?)|\b(\d[\d,]*(?:\.\d{1,2})?)\s?USD\b/g

/** A US dollar amount, or null when the text shows none, or two different ones. A minus (a discount) is dropped. */
export const parseAmount = (text: string): number | null => {
    if (/^\s*free\s*$/i.test(text)) return 0
    if (OTHER_DOLLARS.test(text)) return null
    // Often shown twice: once for the eye, once for a screen reader
    const amounts = [...text.matchAll(DOLLARS)].map(([, dollars, usd]) => Number((dollars ?? usd ?? '').replace(/,/g, '')))
    return new Set(amounts).size === 1 ? amounts[0]! : null
}

/** The first word with a digit in it: "Order #BBY01-80" is "BBY01-80" */
export const parseOrderNumber = (text: string): string | undefined => text.match(/[\w-]*\d[\w-]*/)?.[0].slice(0, 64)

const textOf = (selector?: string): string => {
    if (!selector) return ''
    try {
        return document.querySelector(selector)?.textContent ?? ''
    } catch {
        return ''
    }
}

const AMOUNTS = ['subtotal', 'shipping', 'tax', 'fees', 'total'] as const

/** What the page shows now. A field that is not shown is left out. */
export const readPurchase = ({ orderNumberParam, ...page }: CapturePage): CapturedPurchase => {
    const selectors = page.selectors ?? {}
    const otherAmounts = page.otherAmounts ?? {}
    const captured: CapturedPurchase = {}

    for (const field of AMOUNTS) {
        const value = parseAmount(textOf(selectors[field]))
        if (value !== null) captured[field] = value
    }
    for (const [name, selector] of Object.entries(otherAmounts)) {
        const value = parseAmount(textOf(selector))
        if (value !== null) captured.otherAmounts = { ...captured.otherAmounts, [name]: value }
    }
    // Only US dollars are read
    if (Object.keys(captured).length) captured.currency = 'USD'

    const param = orderNumberParam ? new URLSearchParams(location.search).get(orderNumberParam) : null
    const orderNumber = parseOrderNumber(param || textOf(selectors.orderNumber))
    if (orderNumber) captured.orderNumber = orderNumber

    return captured
}

const hasMainAmount = ({ subtotal, total }: CapturedPurchase) => subtotal !== undefined || total !== undefined

/** The confirmation page: resolves once with its amounts, or with what there is when they never show. */
export const readOnce = async (page: CapturePage): Promise<CapturedPurchase> => {
    const expectsAmount = !!(page.selectors?.subtotal || page.selectors?.total)
    const deadline = Date.now() + GIVE_UP_AFTER_MS
    let previous = ''
    for (; ;) {
        const captured = readPurchase(page)
        const current = JSON.stringify(captured)
        const isSettled = current === previous && document.readyState !== 'loading' && (!expectsAmount || hasMainAmount(captured))
        if (isSettled || Date.now() >= deadline) return captured
        previous = current
        await new Promise(resolve => setTimeout(resolve, READ_EVERY_MS))
    }
}

let watcher: ReturnType<typeof setInterval> | undefined

/** The page before payment: reports the amounts every time they change (a coupon, another shipping), until the user leaves it. */
export const watchPurchase = (page: CapturePage, report: (captured: CapturedPurchase) => Promise<unknown>) => {
    clearInterval(watcher)
    const { pathname } = location
    let previous = '{}'
    const check = () => {
        if (location.pathname !== pathname) return clearInterval(watcher)
        const captured = readPurchase(page)
        const current = JSON.stringify(captured)
        if (current === previous) return
        previous = current
        // Fails, or even throws, when the extension was updated while the page was open: nobody is
        // left to report to
        new Promise(resolve => resolve(report(captured))).catch(error => {
            logger.debug(`[purchase] stopped reading the page`, { error })
            clearInterval(watcher)
        })
    }
    watcher = setInterval(check, READ_EVERY_MS)
    check()
}
