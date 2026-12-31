import { useEffect } from 'react'
import { useRouteLoaderData } from 'react-router-dom'
import Offer from '../../components/Offer/Offer'
import Widget from '../../components/Widget/Widget'
import OneStep from '../../templates/b/OneStep/OneStep'
import OfferV2 from '../../templates/v2/OfferV2/OfferV2'
import { sendMessage, ACTIONS } from '../../utils/sendMessage'
import { useVariant, useIsPopupV2 } from '../../hooks/useVariant'
import { getIframeStyle } from '../../utils/iframeStyles'
import compareVersions from '../../utils/compareVersions'
import parseTime from '../../utils/parseTime'

const THIRTY_MIN_MS = 30 * 60 * 1000

const Home = () => {
  const { version, platformName, domain, iframeStyle: themeIframeStyle, zIndex, isWidgetEnabled, firstPurchaseBonusUsd } = useRouteLoaderData('root') as LoaderData
  const variant = useVariant('argent-onestep-v1')
  const isPopupV2 = useIsPopupV2()

  // When the collapsed widget is shown it owns the iframe sizing (small badge, then
  // resize on expand), so skip the popup OPEN here to avoid clobbering it.
  const showWidget = isWidgetEnabled && variant !== 'argentControl'

  useEffect(() => {
    if (showWidget) return
    sendMessage({ action: ACTIONS.OPEN, style: getIframeStyle(isPopupV2 ? 'popupV2' : 'popup', platformName, version, themeIframeStyle, zIndex, !!firstPurchaseBonusUsd) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const close = () => {
    if (compareVersions(version, '1.2.6') !== 1) {
      sendMessage({ action: ACTIONS.ACTIVATE, url: `https://${domain}` })
    }
    sendMessage({ action: ACTIONS.CLOSE, domain, time: parseTime(THIRTY_MIN_MS, version) })
  }

  if (variant === 'argentControl') {
    return <>
      <OneStep />
    </>
  }

  if (showWidget) {
    return <Widget closeFn={close} />
  }

  if (isPopupV2) {
    return <OfferV2 closeFn={close} />
  }

  return (
    <Offer
      closeFn={close}
    />
  )
}

export default Home
