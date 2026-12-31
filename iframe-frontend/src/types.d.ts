declare global {

    interface TestVariant {
        testName: string
        variant: string
    }

    declare enum ACTIONS {
        OPEN = 'OPEN',
        CLOSE = 'CLOSE',
        ACTIVATE = 'ACTIVATE',
        PROMPT_LOGIN = 'PROMPT_LOGIN',
        OPT_OUT = 'OPT_OUT',
        OPT_OUT_SPECIFIC = 'OPT_OUT_SPECIFIC',
        ADD_KEYFRAMES = 'ADD_KEYFRAMES',
        ERASE_NOTIFICATION = 'ERASE_NOTIFICATION',
        OPEN_CASHBACK_PAGE = 'OPEN_CASHBACK_PAGE',
        STOP_REMINDERS = 'STOP_REMINDERS'
    }

    interface Styles {
        [key: string]: { [key: string]: { [key: string]: string } }
    }

    type WalletAddress = string | undefined

    interface Info {
        walletAddress: WalletAddress
        platformName: string
        displayPlatformName?: string
        platformId: number
        retailerId: string
        retailerDomain: string
        name: string
        displayName: string
        maxCashback: string
        cashbackSymbol: string
        cashbackCurrency: string
        backgroundColor: string
        retailerTermsUrl: string
        topGeneralTermsUrl: string
        generalTermsUrl: string
        cryptoSymbols: string[]
        /** Per-asset info, sent to SDK >= 1.8.0 only. `displayName` is null when unset. */
        cryptoTokens?: { symbol: string, displayName: string | null }[]
        iconUrl: string
        url: string
        domain: string,
        quietDomainType: string,
        searchEngineDomain?: string
        flowId: string
        isTester?: boolean
        searchTermPattern?: string,
        isOfferBar?: boolean
        offerText?: string
        offerTextTb?: string
        networkUrl?: string
        offerBarSearch?: string
        offerBarPageUrl?: string
        verifiedMatch?: {
            match: string
            isRegex: boolean
        }
        triggerType?: 'domain' | 'keyword'
        inlineSearchLink?: string
        matchedKeyword?: string
        activationPayload?: ActivateResponse | null
        timeout?: number
        followups?: any[]
        zIndex?: number
        isWidgetEnabled?: boolean
        bringTou?: string
    }

    interface LoaderData extends Info {
        iconsPath: string
        themeMode: 'light' | 'dark'
        textMode: 'upper' | 'lower'
        testVariants: TestVariant[]
        switchWallet: boolean
        userId: string
        version: string
        networkUrl: string
        beamer: boolean
        iframeStyle?: Record<string, string>
        platformType?: 'integrated' | 'rewards' | null
        surface?: 'extension' | 'webpage' | null
        /** The country the user's asset was picked by: the one they declared,
         *  or the detected one until they do. Null when neither is known. */
        countryOfResidence?: string | null
        /** True when countryOfResidence is the one the user declared, false when detected */
        countryDeclared?: boolean
        /** Rewards platforms, AB popup: every asset the user could earn in, in priority order,
         *  so the popup shows the asset of a country picked in it. Absent elsewhere. */
        assetChoices?: AssetChoice[]
        /** The onboarding campaign's asset, which wins wherever it is allowed */
        campaignSymbol?: string | null
        /** The first purchase bonus this user can still get, in USD. Absent when there is none. */
        firstPurchaseBonusUsd?: number
    }

    interface AssetChoice {
        symbol: string
        displayName: string | null
        /** The only countries it is allowed in; null: everywhere */
        countries: string[] | null
        /** The offer's headline for this asset */
        offerText: string
    }

    interface ActivatedData extends Omit<Info, 'displayName'> {
        tokenSymbol: string
        /** The token's display name (not the retailer's), null when unset. */
        displayName: string | null
        iconsPath: string
        version: string
    }

    interface Message {
        action?: ACTIONS
        time?: number
        style?: unknown
        id?: string
        keyFrames?: unknown
        key?: string
        url?: string
        domain?: string | string[]
        redirectUrl?: string
        iframeUrl?: string
        token?: string
        flowId?: string
        platformName?: string
        searchTermPattern?: string
        offerlineDomain?: string,
        quietDomainType?: string,
        type?: string | string[], 
        isRegex?: boolean | boolean[]
        followups?: any[]
        /** ACTIVATE on a rewards platform: the country the offer was made for */
        countryOfResidence?: string
    }

    interface AnalyticsContextType {
        sendAnalyticsEvent: (name: EventName, event: AnalyticsEvent) => Promise<void>;
    }

    interface WalletAddressContextType {
        walletAddress: string | undefined;
        setWalletAddress: (address: string | undefined) => void;
    }
}

export { }