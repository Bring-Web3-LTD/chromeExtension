/**
 * The asset a user in this country earns in, from the token's assetChoices (the
 * platform's assets in priority order): the onboarding campaign's asset if it is
 * allowed there, else the first allowed one. The same rule the server applies when
 * it picks the offer's asset. Undefined when none is allowed there.
 */
export const assetForCountry = (
    choices: readonly AssetChoice[],
    campaignSymbol: string | null | undefined,
    country: string,
): AssetChoice | undefined => {
    const allowed = (asset: AssetChoice) => !asset.countries || asset.countries.includes(country)
    const campaign = choices.find(asset => asset.symbol === campaignSymbol)
    if (campaign && allowed(campaign)) return campaign
    return choices.find(allowed)
}
