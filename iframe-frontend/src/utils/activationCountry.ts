// Rewards platforms only: the country the offer's asset was picked by (the user's country of
// residence, or the detected country until they declare one). It comes with the verified token.
//  - activationCountry(): on every /activate request, so the request names the same country
//    as the offer
//  - declarationCountry(): on the ACTIVATE message to the extension, only while the user has
//    not declared a country yet (the token's countryDeclared is false). That first activation
//    is the declaration: the extension stores it as the user's country of residence. Once one
//    is stored, nothing is posted.
// A wallet platform has no country of residence, so nothing is sent there. Held in memory
// only, for the life of this popup.
let country: string | undefined
let declared = false

export const setActivationCountry = (info: { platformType?: string | null, countryOfResidence?: string | null, countryDeclared?: boolean }) => {
    const code = info.countryOfResidence
    country = info.platformType === 'rewards' && typeof code === 'string' && /^[A-Z]{2}$/.test(code) ? code : undefined
    declared = info.countryDeclared === true
}

/**
 * The user picked a country in the popup and the extension stored it: the offer is now made
 * for that country, and it is declared, so Activate has nothing left to declare.
 */
export const setPickedCountry = (code: string) => {
    country = code
    declared = true
}

export const activationCountry = (): string | undefined => country

export const declarationCountry = (): string | undefined => declared ? undefined : country
