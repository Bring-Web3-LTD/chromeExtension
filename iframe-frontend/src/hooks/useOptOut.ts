import { useState } from 'react'
import { useRouteLoaderData } from 'react-router-dom'
import { useAnalytics } from './useAnalytics'
import { sendMessage, ACTIONS } from '../utils/sendMessage'
import isLegacyCapSdk from '../utils/isLegacyCapSdk'

export interface OptOutOption {
    label: string
    value: number | string | boolean
    id: string
}

export const websiteOptions: OptOutOption[] = [
    { label: 'For this website', value: false, id: 'websiteOption0' },
    { label: 'For all websites', value: true, id: 'websiteOption1' }
]

// The labels are also the analytics `details` and the keys of `dict`: a popup design that
// words them differently maps them at render time and leaves these as they are.
export const durationOptions: OptOutOption[] = [
    { label: '24 hours', value: 24 * 60 * 60 * 1000, id: 'durationOption0' },
    { label: '30 days', value: 30 * 24 * 60 * 60 * 1000, id: 'durationOption1' },
    { label: 'forever', value: 999999999999999, id: 'durationOption2' },
]

const dict = {
    '24 hours': '24Hours',
    '30 days': '30Days',
    'forever': 'forever'
}

export interface OptOutSelection {
    websites: OptOutOption
    duration: OptOutOption
}

/**
 * The "Turn off cashback offers" choice and its Apply: tells the extension to stay quiet
 * for the chosen scope and period, once.
 */
export const useOptOut = (onOpted?: () => void) => {
    const { domain, verifiedMatch, name, version } = useRouteLoaderData('root') as LoaderData
    const { sendAnalyticsEvent } = useAnalytics()
    const [isOpted, setIsOpted] = useState(false)
    const [selection, setSelection] = useState<OptOutSelection>({
        websites: websiteOptions[0],
        duration: durationOptions[0]
    })

    const apply = () => {
        if (isOpted) return
        setIsOpted(true)
        onOpted?.()

        const { websites, duration } = selection

        // SDK < 1.8.0: clamp forever to 60d + tag 'a' - see isLegacyCapSdk
        const isForeverSpecific = !websites.value && duration.label === 'forever' && isLegacyCapSdk(version)

        const event = {
            action: websites.value ? ACTIONS.OPT_OUT : ACTIONS.OPT_OUT_SPECIFIC,
            time: isForeverSpecific ? 60 * 24 * 60 * 60 * 1000 : +duration.value,
            domain: verifiedMatch?.match || domain,
            isRegex: [verifiedMatch?.isRegex || false],
            key: dict[duration.label as keyof typeof dict],
            ...(isForeverSpecific ? { type: ['kdsa'] } : {})
        }

        sendMessage(event)
        sendAnalyticsEvent(websites.value ? 'opt_out' : 'opt_out_specific', {
            category: 'user_action',
            action: 'click',
            details: duration.label,
            domain,
            retailerName: name
        })
    }

    return { selection, setSelection, isOpted, apply }
}
