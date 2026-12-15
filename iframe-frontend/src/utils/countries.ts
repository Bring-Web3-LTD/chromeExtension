// The country list of the popup's country picker. Same list, names and search as the
// welcome page's (onboarding-frontend/src/utils/countries.ts): keep the two in step.

// ISO 3166-1: alpha-2 to alpha-3. The full list, so a country is never left without its code.
const ALPHA_3: Record<string, string> = {
    AD: 'AND', AE: 'ARE', AF: 'AFG', AG: 'ATG', AI: 'AIA', AL: 'ALB', AM: 'ARM', AO: 'AGO', AQ: 'ATA', AR: 'ARG',
    AS: 'ASM', AT: 'AUT', AU: 'AUS', AW: 'ABW', AX: 'ALA', AZ: 'AZE', BA: 'BIH', BB: 'BRB', BD: 'BGD', BE: 'BEL',
    BF: 'BFA', BG: 'BGR', BH: 'BHR', BI: 'BDI', BJ: 'BEN', BL: 'BLM', BM: 'BMU', BN: 'BRN', BO: 'BOL', BQ: 'BES',
    BR: 'BRA', BS: 'BHS', BT: 'BTN', BV: 'BVT', BW: 'BWA', BY: 'BLR', BZ: 'BLZ', CA: 'CAN', CC: 'CCK', CD: 'COD',
    CF: 'CAF', CG: 'COG', CH: 'CHE', CI: 'CIV', CK: 'COK', CL: 'CHL', CM: 'CMR', CN: 'CHN', CO: 'COL', CR: 'CRI',
    CU: 'CUB', CV: 'CPV', CW: 'CUW', CX: 'CXR', CY: 'CYP', CZ: 'CZE', DE: 'DEU', DJ: 'DJI', DK: 'DNK', DM: 'DMA',
    DO: 'DOM', DZ: 'DZA', EC: 'ECU', EE: 'EST', EG: 'EGY', EH: 'ESH', ER: 'ERI', ES: 'ESP', ET: 'ETH', FI: 'FIN',
    FJ: 'FJI', FK: 'FLK', FM: 'FSM', FO: 'FRO', FR: 'FRA', GA: 'GAB', GB: 'GBR', GD: 'GRD', GE: 'GEO', GF: 'GUF',
    GG: 'GGY', GH: 'GHA', GI: 'GIB', GL: 'GRL', GM: 'GMB', GN: 'GIN', GP: 'GLP', GQ: 'GNQ', GR: 'GRC', GS: 'SGS',
    GT: 'GTM', GU: 'GUM', GW: 'GNB', GY: 'GUY', HK: 'HKG', HM: 'HMD', HN: 'HND', HR: 'HRV', HT: 'HTI', HU: 'HUN',
    ID: 'IDN', IE: 'IRL', IL: 'ISR', IM: 'IMN', IN: 'IND', IO: 'IOT', IQ: 'IRQ', IR: 'IRN', IS: 'ISL', IT: 'ITA',
    JE: 'JEY', JM: 'JAM', JO: 'JOR', JP: 'JPN', KE: 'KEN', KG: 'KGZ', KH: 'KHM', KI: 'KIR', KM: 'COM', KN: 'KNA',
    KP: 'PRK', KR: 'KOR', KW: 'KWT', KY: 'CYM', KZ: 'KAZ', LA: 'LAO', LB: 'LBN', LC: 'LCA', LI: 'LIE', LK: 'LKA',
    LR: 'LBR', LS: 'LSO', LT: 'LTU', LU: 'LUX', LV: 'LVA', LY: 'LBY', MA: 'MAR', MC: 'MCO', MD: 'MDA', ME: 'MNE',
    MF: 'MAF', MG: 'MDG', MH: 'MHL', MK: 'MKD', ML: 'MLI', MM: 'MMR', MN: 'MNG', MO: 'MAC', MP: 'MNP', MQ: 'MTQ',
    MR: 'MRT', MS: 'MSR', MT: 'MLT', MU: 'MUS', MV: 'MDV', MW: 'MWI', MX: 'MEX', MY: 'MYS', MZ: 'MOZ', NA: 'NAM',
    NC: 'NCL', NE: 'NER', NF: 'NFK', NG: 'NGA', NI: 'NIC', NL: 'NLD', NO: 'NOR', NP: 'NPL', NR: 'NRU', NU: 'NIU',
    NZ: 'NZL', OM: 'OMN', PA: 'PAN', PE: 'PER', PF: 'PYF', PG: 'PNG', PH: 'PHL', PK: 'PAK', PL: 'POL', PM: 'SPM',
    PN: 'PCN', PR: 'PRI', PS: 'PSE', PT: 'PRT', PW: 'PLW', PY: 'PRY', QA: 'QAT', RE: 'REU', RO: 'ROU', RS: 'SRB',
    RU: 'RUS', RW: 'RWA', SA: 'SAU', SB: 'SLB', SC: 'SYC', SD: 'SDN', SE: 'SWE', SG: 'SGP', SH: 'SHN', SI: 'SVN',
    SJ: 'SJM', SK: 'SVK', SL: 'SLE', SM: 'SMR', SN: 'SEN', SO: 'SOM', SR: 'SUR', SS: 'SSD', ST: 'STP', SV: 'SLV',
    SX: 'SXM', SY: 'SYR', SZ: 'SWZ', TC: 'TCA', TD: 'TCD', TF: 'ATF', TG: 'TGO', TH: 'THA', TJ: 'TJK', TK: 'TKL',
    TL: 'TLS', TM: 'TKM', TN: 'TUN', TO: 'TON', TR: 'TUR', TT: 'TTO', TV: 'TUV', TW: 'TWN', TZ: 'TZA', UA: 'UKR',
    UG: 'UGA', UM: 'UMI', US: 'USA', UY: 'URY', UZ: 'UZB', VA: 'VAT', VC: 'VCT', VE: 'VEN', VG: 'VGB', VI: 'VIR',
    VN: 'VNM', VU: 'VUT', WF: 'WLF', WS: 'WSM', YE: 'YEM', YT: 'MYT', ZA: 'ZAF', ZM: 'ZMB', ZW: 'ZWE',
}

// The country line has room for this many characters: a longer name shows its alpha-3 code
const MAX_LINE_NAME_LENGTH = 17

// Other names people type for a country: an older name, a common short one, or the
// name the browser's own list no longer uses. A search looks in these as well.
const ALIASES: Record<string, string[]> = {
    AE: ['UAE'],
    CD: ['DRC', 'Democratic Republic of the Congo'],
    CG: ['Republic of the Congo'],
    CI: ['Ivory Coast', 'Côte d’Ivoire'],
    CV: ['Cape Verde', 'Cabo Verde'],
    CZ: ['Czech Republic', 'Czechia'],
    GB: ['UK', 'Great Britain', 'England', 'Scotland', 'Wales'],
    MM: ['Burma', 'Myanmar'],
    MO: ['Macau', 'Macao'],
    NL: ['Holland', 'The Netherlands'],
    PS: ['Palestine'],
    SZ: ['Swaziland', 'Eswatini'],
    TL: ['East Timor', 'Timor-Leste'],
    TR: ['Turkey', 'Türkiye'],
    US: ['USA', 'America', 'United States of America'],
    VA: ['Holy See'],
}

// circle-flags (HatScripts, MIT), served from our own build: each flag is emitted as
// its own file (never inlined into the script), so the browser fetches only the flags
// it shows and nothing is requested from another host. The package also has two-letter
// flags that are not countries (the EU, the UN, retired codes): those are left out of
// the build.
const FLAG_FILES = import.meta.glob<string>(
    [
        '/node_modules/circle-flags/flags/??.svg',
        '!/node_modules/circle-flags/flags/{ac,an,cp,cq,dg,ea,eu,fx,ic,su,ta,uk,un,xk,xx,yu}.svg',
    ],
    { eager: true, query: '?url&no-inline', import: 'default' },
)

const FLAG_URLS: Record<string, string> = Object.fromEntries(
    Object.entries(FLAG_FILES).map(([path, url]) => [path.slice(-6, -4).toUpperCase(), url])
)

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' })

/** Full English name of a listed country. */
export const countryName = (code: string): string => regionNames.of(code) ?? code

/** The name as the country line shows it: the alpha-3 code when the full name is too long. */
export const countryLineName = (code: string): string => {
    const name = countryName(code)
    return name.length > MAX_LINE_NAME_LENGTH ? ALPHA_3[code] ?? code : name
}

export interface Country {
    code: string
    name: string
    flag: string
    alpha3: string
    // What a search is matched against: the name and its aliases, folded
    searchNames: string[]
}

// One spelling for a search and a name to meet on, whatever was typed: no case, no
// accents, no punctuation, "&" as "and". So "cote d'ivoire" and "trinidad and tobago"
// find Côte d’Ivoire and Trinidad & Tobago.
const fold = (text: string) => text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/&/g, ' and ')
    .replace(/\./g, '')
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/ +/g, ' ')
    .trim()

// "St. Lucia" is searched both as "st lucia" and as "saint lucia". The name gets both
// spellings instead of the search being rewritten: a search is often a word cut short,
// and "united st" must not turn into "united saint" on its way to United States.
const withSaint = (folded: string) => {
    const spelled = folded.replace(/\bst\b/g, 'saint')
    return spelled === folded ? [folded] : [folded, spelled]
}

/** Every country that has a flag, A to Z by name. */
export const COUNTRIES: Country[] = Object.keys(ALPHA_3)
    .filter(code => FLAG_URLS[code])
    .map(code => {
        const name = countryName(code)
        const searchNames = [name, ...(ALIASES[code] ?? [])].flatMap(text => withSaint(fold(text)))
        return { code, name, flag: FLAG_URLS[code], alpha3: ALPHA_3[code], searchNames }
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))

const LISTED = new Set(COUNTRIES.map(country => country.code))

/**
 * Whether the picker lists this code. A code it does not list (not a country, or one
 * with no flag) has no row to show as picked and no proper name, so the popup treats
 * it as no country.
 */
export const isListedCountry = (code: string | null | undefined): code is string =>
    typeof code === 'string' && LISTED.has(code)

/**
 * Countries whose name or alias contains the query, or whose alpha-2 or alpha-3 code is the query.
 * Best match first, since Enter picks the first one: the query as a whole code, name or alias
 * ("us", "uk"), then a name or alias with a word starting with it, then the rest. A to Z within
 * each. So "us" picks United States, not Australia, and "uk" the United Kingdom, not Ukraine.
 */
export const searchCountries = (query: string): Country[] => {
    if (!query.trim()) return COUNTRIES
    const text = fold(query)
    // Nothing left to match on (only punctuation, or another script): no country, not all of them
    if (!text) return []
    const code = text.toUpperCase()
    const rank = (country: Country): number => {
        if (country.code === code || country.alpha3 === code || country.searchNames.includes(text)) return 0
        if (country.searchNames.some(name => name.startsWith(text) || name.includes(` ${text}`))) return 1
        if (country.searchNames.some(name => name.includes(text))) return 2
        return -1
    }
    return COUNTRIES
        .map(country => ({ country, rank: rank(country) }))
        .filter(match => match.rank >= 0)
        .sort((a, b) => a.rank - b.rank)
        .map(match => match.country)
}
