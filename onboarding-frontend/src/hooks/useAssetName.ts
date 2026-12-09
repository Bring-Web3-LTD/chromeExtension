interface Asset {
    symbol: string
    // The only countries it is allowed in; null: everywhere
    countries: string[] | null
}

// The word the headline uses for an asset; other assets by their symbol
const NAMES: Record<string, string> = { PAXG: 'Gold' }
// A URL without the asset list (an older backend, or a hand-made link): the old copy
const FALLBACK = 'Gold'

// The platform's assets in priority order arrive in one query param on startUrl and embedUrl,
// `|`-separated: `PAXG:US` (only in those countries, comma-separated) or `USDC` (everywhere),
// so `assets=PAXG:US|USDC`. One param because the CloudFront redirect in front of this app keeps
// only the first value of a repeated one. Anyone can craft a link, so anything malformed is
// dropped: it is copy only.
const readAssets = (): Asset[] =>
    (new URLSearchParams(window.location.search).get('assets') ?? '').split('|').filter(Boolean).flatMap((value): Asset[] => {
        const [symbol, countries] = value.split(':')
        if (!/^[A-Z0-9]{2,10}$/.test(symbol)) return []
        if (countries === undefined) return [{ symbol, countries: null }]
        const codes = countries.split(',')
        return codes.every(code => /^[A-Z]{2}$/.test(code)) ? [{ symbol, countries: codes }] : []
    })

const ASSETS = readAssets()

/**
 * The name of the asset the user earns in `country`, their country of residence, as the
 * backend picks it: the first of the platform's assets allowed there. With no country
 * (none stored), only an asset allowed everywhere, the backend's rule for an unknown
 * country. Undefined until the extension has answered (`settled`), so the page never
 * shows one asset and then another; an extension that never answers leaves it hidden.
 */
export const useAssetName = (country: string | undefined, settled: boolean): string | undefined => {
    if (!ASSETS.length) return FALLBACK
    if (!settled) return undefined
    const asset = ASSETS.find(a => !a.countries || (!!country && a.countries.includes(country)))
    return asset ? NAMES[asset.symbol] ?? asset.symbol : FALLBACK
}
