import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../utils/logger', () => ({ logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() } }))
vi.mock('../utils/contentScript/injectIFrame', () => ({ getInjectedIframeOrigin: vi.fn(() => 'https://popup.bringweb3.io') }))
vi.mock('../utils/contentScript/applyStyles', () => ({ default: vi.fn() }))
vi.mock('../utils/contentScript/addKeyFrames', () => ({ default: vi.fn() }))
vi.mock('../utils/contentScript/cleanupManager', () => ({ contentScriptCleanup: { add: vi.fn(), cleanup: vi.fn() } }))

import handleIframeMessages from '../utils/contentScript/handleIframeMessages'

const POPUP_ORIGIN = 'https://popup.bringweb3.io'

describe('SET_COUNTRY_OF_RESIDENCE from the popup', () => {
    const sendMessage = vi.fn(async () => ({ countryOfResidence: 'FR' }))
    const postMessage = vi.fn()
    const popupWindow = { postMessage } as unknown as Window
    const iframeEl = { contentWindow: popupWindow } as unknown as HTMLIFrameElement
    const pick = ({ origin = POPUP_ORIGIN, source = popupWindow as unknown, extensionId = 'my-extension', originAllowlist = [] as string[] } = {}) => handleIframeMessages({
        event: {
            origin,
            source,
            data: { from: 'bringweb3', action: 'SET_COUNTRY_OF_RESIDENCE', extensionId, countryOfResidence: 'FR', shownCountry: 'US', requestId: 'r1' },
        } as BringEvent,
        iframeEl,
        promptLogin: async () => { },
        originAllowlist,
    })
    const settle = () => new Promise(resolve => setTimeout(resolve))

    beforeEach(() => {
        vi.clearAllMocks()
            ; (globalThis as any).chrome = { runtime: { id: 'my-extension', sendMessage } }
        vi.stubGlobal('window', {})
    })

    it('stores the pick and answers the popup, at its own origin, with the request id', async () => {
        pick()
        await settle()
        expect(sendMessage).toHaveBeenCalledWith(expect.objectContaining({ action: 'SET_COUNTRY_OF_RESIDENCE', source: 'popup', countryOfResidence: 'FR', shownCountry: 'US' }))
        expect(postMessage).toHaveBeenCalledWith({ to: 'bringweb3', action: 'COUNTRY_OF_RESIDENCE', countryOfResidence: 'FR', requestId: 'r1' }, POPUP_ORIGIN)
    })

    it('ignores a pick from another frame, even an allowlisted one', async () => {
        pick({ source: {}, origin: 'https://rewards.partner.com', originAllowlist: ['partner.com'] })
        pick({ source: {} })
        await settle()
        expect(sendMessage).not.toHaveBeenCalled()
        expect(postMessage).not.toHaveBeenCalled()
    })

    it("ignores another extension's popup", async () => {
        pick({ extensionId: 'other-extension' })
        await settle()
        expect(sendMessage).not.toHaveBeenCalled()
    })
})
