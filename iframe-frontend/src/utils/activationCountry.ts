// Rewards platforms only: the country the offer's asset was picked by (the user's country of
// residence, or the detected country until they declare one). It comes with the verified
// token and goes out with every activation, from whichever layout the user activated in:
//  - on the /activate request, so the request names the same country as the offer
//  - on the ACTIVATE message, so the extension stores it as the user's country of residence
//    on their first activation, when it has none yet
// A wallet platform has no country of residence, so nothing is sent there. Held in memory
// only, for the life of this popup.
let country: string | undefined

export const setActivationCountry = (info: { platformType?: string | null, countryOfResidence?: string | null }) => {
    const code = info.countryOfResidence
    country = info.platformType === 'rewards' && typeof code === 'string' && /^[A-Z]{2}$/.test(code) ? code : undefined
}

export const activationCountry = (): string | undefined => country
