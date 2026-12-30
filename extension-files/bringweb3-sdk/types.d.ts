type WalletAddress = string | undefined

// 'sandbox' is deprecated: still accepted; the value does not change where requests go
type Endpoint = 'sandbox' | 'prod';

type IFrame = HTMLIFrameElement | null

interface Style {
    [key: string]: string
}

interface StyleObject {
    [key: string]: { [key: string]: string }
}

interface KeyFrame {
    name: string
    rules: string
}

// Placement configuration for iframe injection
interface PlacementConfig {
    location: 'end' | 'start' | 'after' | 'before'
    selector?: string  // Required for 'after' and 'before' types
    parent?: string  // Optional parent element type (e.g., 'div')
}

// Server-defined navigation watcher. Mirrors FollowupRecord in
// utils/background/followups.ts (duplicated here because this ambient .d.ts
// can't import without becoming a module and losing its global declarations).
// `id` encodes both type and retailer: "${FollowupType}_${retailerId}".
interface Followup {
    id: string
    ctl: { type: 't' | 'f', scope: 'tab' | 'browser', regex: string, cnt: number }
    ttl: number      // duration in ms
    trigger: string  // regex (reverse-host compressed)
    // Purchase capture only: the store pages to read before the followup fires
    token?: string   // sent back as is when the followup fires
    capture?: { checkoutPage?: CapturePage, confirmationPage: CapturePage }
}

// A store page to read, matched by `regex` like a followup's trigger. The rest are CSS selectors,
// and the query parameter that holds the order number.
interface CapturePage {
    regex: string
    selectors?: Partial<Record<'orderNumber' | 'subtotal' | 'shipping' | 'tax' | 'fees' | 'total', string>>
    otherAmounts?: Record<string, string>
    orderNumberParam?: string
}

interface CapturedPurchase {
    orderNumber?: string
    currency?: 'USD'
    subtotal?: number
    shipping?: number
    tax?: number
    fees?: number
    total?: number
    otherAmounts?: Record<string, number>
}

interface BringEvent {
    // Set by the browser on a MessageEvent - the only fields a page script can't forge.
    origin: string
    source?: MessageEventSource | null
    data: {
        from: string
        action: string
        style?: StyleObject
        keyFrames?: KeyFrame[]
        extensionId: string
        time?: number
        key?: string
        url?: string
        domain?: string
        redirectUrl?: string
        iframeUrl?: string
        token?: string
        flowId?: string
        platformName?: string
        searchTermPattern?: string,
        type?: string | string[],
        quietDomainType?: string, 
        isRegex?: boolean | boolean[]
        followups?: Followup[]
        // ACTIVATE: the country the popup showed in its country line.
        // SET_COUNTRY_OF_RESIDENCE: the country the user picked.
        countryOfResidence?: string
        // SET_COUNTRY_OF_RESIDENCE: the country the line showed before the pick
        shownCountry?: string
        // SET_COUNTRY_OF_RESIDENCE: echoed back in the answer
        requestId?: string
    }
}
type ScaleOptions = 'w' | 'h' | 'n'

interface Scales {
    x: [ScaleOptions, string]
    y: [ScaleOptions, string]
}

interface FrameModeOptions {
    scroller: string | null
    sides: [number, number, number, number]
    scales: Scales
    resize: boolean
}