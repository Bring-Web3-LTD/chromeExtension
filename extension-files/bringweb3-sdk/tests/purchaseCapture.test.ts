import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const store: Record<string, any> = {}
vi.mock('../utils/storage/storage', async () => {
    const { default: helpers } = await vi.importActual<any>('../utils/storage/helpers')
    return {
        default: {
            get: vi.fn(async (key: string) => helpers[key] ? helpers[key].get(structuredClone(store[key])) : store[key]),
            set: vi.fn(async (key: string, value: any) => { store[key] = structuredClone(value) }),
        }
    }
})
vi.mock('../utils/api/validateDomain', () => ({ default: vi.fn(async () => ({ status: 200, isValid: false })) }))
vi.mock('../utils/background/sendMessage', () => ({ default: vi.fn(async () => null) }))
vi.mock('../utils/logger', () => ({ logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() } }))

import validateDomain from '../utils/api/validateDomain'
import sendMessage from '../utils/background/sendMessage'
import { armFollowups, cleanupExpiredFollowups, keepPurchase, processNavigation } from '../utils/background/followups'
import { parseAmount, parseOrderNumber, readOnce, readPurchase, watchPurchase } from '../utils/contentScript/readPurchase'

const HOUR = 60 * 60 * 1000
const CHECKOUT = 'https://www.store.com/checkout/review'
const THANK_YOU = 'https://www.store.com/thank-you?order=A1'

const checkoutPage = { regex: '^moc\\.erots/checkout/review', selectors: { subtotal: '#sub', total: '#total' } }
const confirmationPage = { regex: '^moc\\.erots/thank-you', orderNumberParam: 'order' }
const followup = (overrides: any = {}) => ({
    id: 'PurchaseCapture_r1', ctl: { type: 't', scope: 'browser', regex: '^moc\\.erots/', cnt: 1000 },
    ttl: 2 * HOUR, trigger: confirmationPage.regex, token: 'token-1', capture: { checkoutPage, confirmationPage }, ...overrides
})

const flush = () => new Promise(resolve => setTimeout(resolve))
const pageShows = (captured: any, url = THANK_YOU) => vi.mocked(sendMessage).mockResolvedValue({ status: 'success', captured, url })
const visit = async (url: string) => { await processNavigation(1, url); await flush() }
const sent = () => vi.mocked(validateDomain).mock.calls.map(([{ body }]) => body.followups![0])

beforeEach(() => {
    for (const key of Object.keys(store)) delete store[key]
    vi.clearAllMocks()
    vi.mocked(sendMessage).mockResolvedValue(null)
})
afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
})

describe('purchase capture, background', () => {
    it('sends the amounts of the page before payment with the order number of the confirmation page, once', async () => {
        await armFollowups([followup()], 1)
        await visit(CHECKOUT)
        expect(sendMessage).toHaveBeenCalledWith(1, { action: 'WATCH_PURCHASE', capturePage: checkoutPage }, 30, 0)
        await keepPurchase({ subtotal: 100, total: 110, currency: 'USD' }, CHECKOUT)
        await keepPurchase({ subtotal: 90, total: 99, currency: 'USD' }, CHECKOUT)
        expect(validateDomain).not.toHaveBeenCalled()

        pageShows({ orderNumber: 'A1' })
        await visit(THANK_YOU)
        await visit(THANK_YOU)
        expect(sent()).toEqual([expect.objectContaining({
            id: 'PurchaseCapture_r1', token: 'token-1', checkoutPageSeen: true,
            captured: { orderNumber: 'A1', subtotal: 90, total: 99, currency: 'USD' }
        })])
        expect(sent()[0]).not.toHaveProperty('capture')
        expect(store.followups).toEqual([])
    })

    it('sends the kept amounts when the user closes the confirmation page or leaves it', async () => {
        for (const answer of [null, { captured: { total: 5 }, url: 'https://other.com/' }]) {
            await armFollowups([followup()], 1)
            await keepPurchase({ total: 99, currency: 'USD' }, CHECKOUT)
            vi.mocked(sendMessage).mockResolvedValue(answer)
            await visit(THANK_YOU)
            expect(sent().at(-1).captured).toEqual({ total: 99, currency: 'USD' })
        }
    })

    it('keeps the last amounts when the page loses them while the order is placed', async () => {
        await armFollowups([followup()], 1)
        await keepPurchase({ total: 99, currency: 'USD' }, CHECKOUT)
        await keepPurchase({}, CHECKOUT)
        expect(store.followups[0].captured).toEqual({ total: 99, currency: 'USD' })
    })

    it('keeps watching when an old order is opened before the purchase', async () => {
        await armFollowups([followup()], 1)
        pageShows({ total: 7, currency: 'USD' })
        await visit(THANK_YOU)
        expect(sent()[0].checkoutPageSeen).toBeUndefined()

        await visit(CHECKOUT)
        await visit(THANK_YOU)
        expect(sent()[1].checkoutPageSeen).toBe(true)
        expect(store.followups).toEqual([])
    })

    it('sends nothing without an amount, after it expired, or on another site', async () => {
        await armFollowups([followup()], 1)
        pageShows({ orderNumber: 'A1' })
        await visit('https://other.com/thank-you')
        await visit(THANK_YOU)
        store.followups = [{ ...followup(), expiresAt: Date.now() - 1, tabId: null, matches: [] }]
        pageShows({ total: 7, currency: 'USD' })
        await visit(THANK_YOU)
        expect(validateDomain).not.toHaveBeenCalled()
        expect(store.followups).toEqual([])
    })

    it('tries again on a refresh when the purchase did not arrive', async () => {
        await armFollowups([followup()], 1)
        await keepPurchase({ total: 99, currency: 'USD' }, CHECKOUT)
        vi.mocked(validateDomain).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ message: 'server error' })
        for (let i = 0; i < 4; i++) await visit(THANK_YOU)
        expect(sent().map(({ captured }) => captured.total)).toEqual([99, 99, 99])
        expect(store.followups).toEqual([])
    })

    it('sends once when the page changes its URL while it is read', async () => {
        await armFollowups([followup()], 1)
        await keepPurchase({ total: 99, currency: 'USD' }, CHECKOUT)
        let answer: Function = () => { }
        vi.mocked(sendMessage).mockReturnValue(new Promise(resolve => { answer = resolve }))
        await visit(THANK_YOU)
        await visit(`${THANK_YOU}&loaded=1`)
        // Activated again meanwhile: the purchase being sent is not part of the new activation
        await armFollowups([followup({ token: 'token-2' })], 1)
        answer(null)
        await flush()
        expect(sent()).toHaveLength(1)
        expect(store.followups.map((r: any) => [r.token, r.captured])).toEqual([['token-2', undefined]])
    })

    it('deletes an expired capture also when no navigation is processed', async () => {
        store.followups = [{ ...followup(), expiresAt: Date.now() - 1 }, { ...followup(), expiresAt: Date.now() + HOUR }]
        await cleanupExpiredFollowups()
        expect(store.followups).toHaveLength(1)
    })

    it('belongs to the last activation of the store, and leaves other followups alone', async () => {
        const { token: _t, capture: _c, ...tracking } = followup({ id: 'TnxAnalytics_r1' })
        await armFollowups([tracking, followup()], 1)
        await keepPurchase({ total: 99, currency: 'USD' }, CHECKOUT)
        await armFollowups([followup({ token: 'token-2' })], 1)
        // The checkout is still open: its amounts move to the new activation
        expect(store.followups.map((r: any) => [r.id, r.token, r.captured?.total, r.checkoutPageSeen])).toEqual([
            ['TnxAnalytics_r1', undefined, undefined, undefined], ['PurchaseCapture_r1', 'token-2', 99, true]
        ])
        await processNavigation(1, THANK_YOU)
        expect(sent()[0].id).toBe('TnxAnalytics_r1')
    })

    it('ignores a capture it cannot use', async () => {
        await armFollowups([
            followup({ token: undefined }), followup({ capture: {} }), followup({ capture: null }),
            followup({ capture: { confirmationPage: { regex: '(' } } })
        ], 1)
        expect(store.followups).toBeUndefined()
    })
})

describe('purchase capture, page', () => {
    let page: Record<string, string>
    const stubPage = (search = '') => {
        vi.stubGlobal('location', { pathname: '/checkout', search })
        vi.stubGlobal('document', {
            readyState: 'complete',
            querySelector: (selector: string) => {
                if (selector === '!') throw new Error('not a valid selector')
                return selector in page ? { textContent: page[selector] } : null
            }
        })
    }

    it.each([
        ['$1,234.56', 1234.56], ['Subtotal (2 items): $137.70', 137.7], ['-$5.00', 5], ['US$ 12', 12], ['12.50 USD', 12.5], ['FREE', 0],
        ['$20.00 $20.00', 20], ['Was $30.00 now $20.00', null], ['CA$20.00', null], ['$20.00 CAD', null], ['€20.00', null], ['137.70', null], ['', null],
    ])('reads %s as %s', (text, amount) => expect(parseAmount(text)).toBe(amount))

    it('takes only the number out of the order text', () => {
        expect(parseOrderNumber('Order #BBY01-806 for Jane')).toBe('BBY01-806')
        expect(parseOrderNumber('Thank you, Jane')).toBeUndefined()
    })

    it('reads the listed elements only, and leaves out what is not shown', () => {
        page = { '#sub': '$50.00', '#ship': 'Free', '#gift': '$25.00', '#name': 'Jane $1' }
        stubPage('?order=A1')
        expect(readPurchase({
            regex: '', orderNumberParam: 'order',
            selectors: { subtotal: '#sub', shipping: '#ship', tax: '#tax', fees: '!' }, otherAmounts: { gift_card: '#gift', none: '#none' }
        })).toEqual({ orderNumber: 'A1', subtotal: 50, shipping: 0, otherAmounts: { gift_card: 25 }, currency: 'USD' })
    })

    it('reads nothing from a page without selectors', () => {
        page = {}
        stubPage()
        expect(readPurchase({ regex: '', selectors: null, otherAmounts: null } as any)).toEqual({})
    })

    it('stops when the extension was updated while the page was open', async () => {
        vi.useFakeTimers()
        page = { '#total': '$99.00' }
        stubPage()
        watchPurchase(confirmationWithTotal, () => { throw new Error('Extension context invalidated') })
        await vi.advanceTimersByTimeAsync(1000)
        expect(vi.getTimerCount()).toBe(0)
    })

    it('waits for the amounts to show and stop changing', async () => {
        vi.useFakeTimers()
        page = {}
        stubPage()
        const result = readOnce(confirmationWithTotal)
        setTimeout(() => { page['#total'] = '$0.00' }, 1200)
        setTimeout(() => { page['#total'] = '$99.00' }, 1700)
        await vi.advanceTimersByTimeAsync(3000)
        expect(await result).toEqual({ total: 99, currency: 'USD' })
    })

    it('gives up after 10 seconds', async () => {
        vi.useFakeTimers()
        page = {}
        stubPage()
        const result = readOnce(confirmationWithTotal)
        await vi.advanceTimersByTimeAsync(10_500)
        expect(await result).toEqual({})
    })

    it('reports a change of the amounts, until the user leaves the page', async () => {
        vi.useFakeTimers()
        page = { '#total': '$99.00' }
        stubPage()
        const report = vi.fn(async () => { })
        watchPurchase(confirmationWithTotal, report)
        await vi.advanceTimersByTimeAsync(2000)
        page['#total'] = '$89.00'
        await vi.advanceTimersByTimeAsync(2000)
        vi.stubGlobal('location', { pathname: '/other', search: '' })
        page['#total'] = '$1.00'
        await vi.advanceTimersByTimeAsync(2000)
        expect(report.mock.calls).toEqual([[{ total: 99, currency: 'USD' }], [{ total: 89, currency: 'USD' }]])
        expect(vi.getTimerCount()).toBe(0)
    })
})

const confirmationWithTotal = { regex: '', selectors: { total: '#total' } }
