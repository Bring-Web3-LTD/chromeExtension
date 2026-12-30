import { useRouteLoaderData } from "react-router-dom"
import { variantOf } from "../utils/ABTest/testVariants"

/**
 * Returns the variant this user is assigned for the given test,
 * or undefined if they aren't in it.
 */
export const useVariant = (testName: string): string | undefined => {
    const { testVariants } = useRouteLoaderData('root') as LoaderData
    return variantOf(testVariants, testName)
}

/** Whether the backend assigned this user the v2 popup design. */
export const useIsPopupV2 = (): boolean => useVariant('eckorewards-popup-v2') === 'v2'

/** Whether this user gets the wide collapsed widget. Everyone else gets the round badge. */
export const useIsWideWidget = (): boolean => useVariant('ebay-widget') === 'wide'
