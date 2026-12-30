import { API_URL, API_KEY } from "../config"
import { assignedTestVariants } from "../utils/ABTest/testVariants"
import { activationCountry } from "../utils/activationCountry"

interface ActivateProps {
    userId: string
    walletAddress?: string
    platformName: string
    retailerId: string
    url: string
    domain?: string
    tokenSymbol: string
    flowId: string
    timestamp?: number
    isDemo?: boolean
    isOfferLine?: boolean
    isOfferBar?: boolean
    networkUrl?: string
    searchEngineDomain?: string
    offerBarPageUrl?: string
    offerBarSearch?: string
    activationPayload?: ActivateResponse | null
    activationMode?: string
    version?: string
    /** The user's AB-test assignments, as every popup analytics event carries them */
    testVariants?: TestVariant[]
    /** Rewards platforms: the country the offer's asset was picked by */
    countryOfResidence?: string
}

interface ActivateResponse {
    status: number
    flowId?: string
    url: string
    cashbackInfoUrl?: string
    generalTermsUrl?: string
    iframeUrl: string
    token: string
    /** For the extension, passed on as they are with ACTIVATE */
    followups?: any[]
}

const activate = async (body: ActivateProps): Promise<ActivateResponse> => {
    body.timestamp = Date.now()
    // Every layout activates through here, so the variants and the country are added once. The
    // server stores the variants on the activation's analytics row (ab_test_variant), so
    // activations count per variant.
    body.testVariants = assignedTestVariants()
    body.countryOfResidence = activationCountry()
    const isFast = !!body.activationPayload
    body.activationMode = isFast ? 'fastActivation' : 'standAloneActivation'
    const runActivate = fetch(`${API_URL}/activate`, {
        method: 'POST',
        keepalive: isFast,
        headers: {
            'Content-Type': 'application/json',
            'x-api-key': API_KEY
        },
        body: JSON.stringify(body)
    }).then(res => isFast ? undefined : res.json())

    if (body.activationPayload) {
        // The precomputed payload is used without waiting for the request, so nobody
        // awaits it: a network error must not surface as an unhandled rejection.
        runActivate.catch(error => console.error('Activation request failed:', error))
        return body.activationPayload
    }
   
    return await runActivate
}

export default activate