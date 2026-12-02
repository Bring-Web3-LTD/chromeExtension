import { ApiEndpoint } from "../apiEndpoint"
import getUserId from "../background/getUserId"
import getVersion from "../getVersion"
import storage from "../storage/storage"

interface Request {
    path: string
    method: 'POST' | 'GET'
    params?: { [key: string]: any }
    timeout?: number
}


const apiRequest = async (req: Request) => {
    let { path, method, params, timeout } = req
    if (!req || !path || !method || (!params && method === 'POST')) throw new Error('Missing endpoint or method')

    const apiEndpointInstance = ApiEndpoint.getInstance()
    let endpoint = apiEndpointInstance.getEndpoint(path)

    const apiKey = apiEndpointInstance.getApiKey()

    // Landing-page campaign captured at onboarding (utils/background/onboarding): rewards are paid in
    // its token. Not `campaignId` - /activate already uses that key for the affiliate campaign.
    const onboardingCampaignId = await storage.get('onboardingCampaignId')
    // The country of residence the user declared (utils/background/countryOfResidence): on a
    // rewards platform the server picks the asset the user earns in by it.
    const countryOfResidence = await storage.get('countryOfResidence')

    if (method === 'GET') {
        // Merged into the URL rather than concatenated: a partner baseUrl may already
        // carry a query string, and `endpoint += '?...'` would emit a second '?'.
        const url = new URL(endpoint)
        Object.entries({
            ...params,
            version: getVersion(),
            timestamp: Date.now().toString(),
            opt_out: await storage.get('optOut') || 0,
            user_id: await getUserId() || 'undefined',
            wallet_address: await storage.get('walletAddress') || 'undefined',
            ...(onboardingCampaignId && { onboarding_campaign_id: onboardingCampaignId })
        }).forEach(([key, value]) => url.searchParams.set(key, String(value)))
        endpoint = url.toString()
    } else if (method === 'POST') {
        params = {
            ...params,
            version: getVersion(),
            timestamp: Date.now(),
            optOut: await storage.get('optOut') || 0,
            userId: await getUserId() || undefined,
            walletAddress: params?.walletAddress || await storage.get('walletAddress') || undefined,
            ...(onboardingCampaignId && { onboardingCampaignId }),
            // A country_change event names the new country itself
            ...(countryOfResidence && !params?.countryOfResidence && { countryOfResidence })
        }
    }

    const res = await fetch(endpoint, {
        method,
        headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey
        },
        body: method === 'POST' ? JSON.stringify(params) : undefined,
        signal: timeout && 'timeout' in AbortSignal ? AbortSignal.timeout(timeout) : undefined
    })
    const json = await res.json()
    return json
}

export default apiRequest;