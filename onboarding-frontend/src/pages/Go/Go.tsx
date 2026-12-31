import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import NotFound from '../NotFound.tsx'
import OpenOnDesktop from '../../components/OpenOnDesktop/OpenOnDesktop.tsx'
import { API_ENDPOINT, API_KEY, BROWSER_ID_KEY, ONBOARDING_KEY, REDIRECT_HOSTS } from '../../config.ts'

// `/go/<campaignId>?cid=<click id>`: the link a publisher gets for an extension (CAB)
// campaign. No UI. Bring's API checks the campaign is active, records the click and
// returns the Chrome Web Store page of the campaign's extension. We remember which
// campaign and click the visitor came from, then send them on to the store. After
// install the extension kit opens this origin again and reads the values back.
//
// A publisher whose own tracker redirects here sends the click id as `click_id`: it is
// read when `cid` is missing or empty.
//
// An unknown, paused or non-extension campaign, or any failure, shows the 404. Every
// country goes to the store: the country check comes after onboarding (portal, popups).
// Phones and tablets get the "open on desktop" screen instead of the store.
const CAMPAIGN_ID_RE = /^[0-9A-Za-z]{5}$/
const UUID_RE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

// Phones and tablets can't install Chrome extensions.
const isMobileDevice = () => {
    const ua = navigator.userAgent
    return /Mobi|Android|iPhone|iPad|iPod|Harmony/i.test(ua)
        // iPadOS Safari reports a Mac user agent
        || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
        // Chrome on large Android tablets defaults to a desktop Linux user agent
        || (/Linux/.test(ua) && matchMedia('(pointer: coarse)').matches)
}

const storeUrl = (value: unknown) => {
    if (typeof value !== 'string') return null
    try {
        const url = new URL(value)
        return url.protocol === 'https:' && REDIRECT_HOSTS.includes(url.hostname) ? url.toString() : null
    } catch {
        return null
    }
}

const readOrCreateBrowserId = () => {
    const saved = localStorage.getItem(BROWSER_ID_KEY)
    if (saved && UUID_RE.test(saved)) return saved
    const created = crypto.randomUUID()
    localStorage.setItem(BROWSER_ID_KEY, created)
    return created
}

// The random id of this browser, created on its first campaign click. Undefined when storage is
// blocked: the click is then sent without it.
const getBrowserId = async () => {
    try {
        // One tab at a time, so two links opened together don't create two ids
        return navigator.locks
            ? await navigator.locks.request(BROWSER_ID_KEY, readOrCreateBrowserId)
            : readOrCreateBrowserId()
    } catch {
        return undefined
    }
}

const resolveStoreUrl = async (campaignId: string, clickId: string | null, signal: AbortSignal) => {
    // Only for a click that can lead to an install: phones and tablets never do
    const browserId = clickId && !isMobileDevice() ? await getBrowserId() : undefined
    const res = await fetch(`${API_ENDPOINT}/auth/campaign-link/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': API_KEY },
        body: JSON.stringify({ campaignId, ...(clickId && { clickId }), ...(browserId && { browserId }) }),
        signal,
    })
    if (!res.ok) throw new Error(`campaign resolve failed: ${res.status}`)
    const body = await res.json()
    const url = storeUrl(body?.storeUrl)
    if (!url) throw new Error('campaign has no store page')
    return url
}

const Go = () => {
    const { campaignId = '' } = useParams()
    const params = new URLSearchParams(window.location.search)
    const clickId = params.get('cid') || params.get('click_id')
    const [failed, setFailed] = useState(!CAMPAIGN_ID_RE.test(campaignId))
    const [openOnDesktop, setOpenOnDesktop] = useState(false)

    useEffect(() => {
        if (!CAMPAIGN_ID_RE.test(campaignId)) return
        // Abort on unmount / StrictMode's dev-only double effect, so a stale
        // response can't redirect after the fact
        const controller = new AbortController()
        resolveStoreUrl(campaignId, clickId, controller.signal)
            .then((url) => {
                // No store and no saved click: the link the visitor copies carries both to desktop
                if (isMobileDevice()) {
                    setOpenOnDesktop(true)
                    return
                }
                // No click id, no attribution: the visitor still gets to the store
                if (clickId) {
                    try {
                        localStorage.setItem(ONBOARDING_KEY, JSON.stringify({ campaignId, clickId, ts: Date.now() }))
                    } catch {
                        // Storage blocked (private mode, site data off): the visitor still gets to the store.
                    }
                }
                window.location.replace(url)
            })
            .catch((err) => {
                if (controller.signal.aborted) return
                console.warn('campaign link failed', campaignId, err)
                setFailed(true)
            })
        return () => controller.abort()
    }, [campaignId, clickId])

    // The live region is there from the first render, so the 404 that replaces the
    // empty page after a failed resolve is announced to screen readers
    return (
        <div aria-live="polite">
            {failed ? <NotFound /> : openOnDesktop ? <OpenOnDesktop /> : null}
        </div>
    )
}

export default Go
