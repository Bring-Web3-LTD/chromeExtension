import styles from './styles.module.css'
import { useEffect, useState, useCallback } from "react"
import { sendMessage, ACTIONS } from "../../utils/sendMessage"
import { declarationCountry } from "../../utils/activationCountry"
import { getIframeStyle } from "../../utils/iframeStyles"
import { useRouteLoaderData } from "react-router-dom"
import Logos from './Logos/Logos'
import Icon from '../../components/Icon/Icon'
import toCaseString from '../../utils/toCaseString'
import formatCashback from '../../utils/formatCashback'
import Optout from './Optout/Optout'
import parseTime from '../../utils/parseTime'
import { useAnalytics } from '../../hooks/useAnalytics'
import { useWalletAddress } from '../../hooks/useWalletAddress'
import activate from '../../api/activate'
import { OB_ACTIVATE_QUIET_TIME } from '../../config'
import { useActivationPayload } from '../../hooks/useActivationPayload'
import { useEscape } from '../../hooks/useEscape'
import tokenLabel from '../../utils/tokenLabel'

const THIRTY_MIN_MS = 30 * 60 * 1000

const Offerbar = () => {
  const {
    platformName,
    textMode,
    domain,
    cryptoSymbols,
    cryptoTokens,
    maxCashback,
    cashbackSymbol,
    cashbackCurrency,
    version,
    flowId,
    name,
    userId,
    retailerId,
    url,
    searchEngineDomain,
    offerBarSearch,
    offerBarPageUrl,
    networkUrl,
    isOfferBar,
    searchTermPattern,
    verifiedMatch,
    followups,
    iframeStyle: themeIframeStyle,
    zIndex
  } = useRouteLoaderData('root') as LoaderData
  const tokenName = tokenLabel({ cryptoSymbols, cryptoTokens })
  const [showOptout, setShowOptout] = useState(false)
  const [isOptedOut, setIsOptedOut] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const [status, setStatus] = useState<'idle' | 'waiting' | 'activating' | 'done'>('idle')
  const { sendAnalyticsEvent } = useAnalytics()
  const { walletAddress } = useWalletAddress()
  const activationPayload = useActivationPayload()

  const close = async () => {
    await sendAnalyticsEvent('popup_close', {
      category: 'user_action',
      action: 'click',
      details: 'extension'
    })
    if (isOptedOut) {
      sendMessage({ action: ACTIONS.CLOSE })
    } else {
      sendMessage({ action: ACTIONS.CLOSE, domain: ['google.com'], time: parseTime(THIRTY_MIN_MS, version), type: ['kdsi'], isRegex: [false] })
    }
  }

  // Escape does what both X buttons do.
  useEscape(close)

  const handleActivate = useCallback(async () => {
    setStatus('activating')
    setAnnouncement('Activating cashback')

    const body: Parameters<typeof activate>[0] = {
      walletAddress,
      platformName,
      retailerId,
      url: networkUrl,
      domain,
      userId,
      tokenSymbol: cryptoSymbols[0],
      flowId,
      isOfferBar,
      networkUrl,
      searchEngineDomain,
      offerBarPageUrl: url,
      offerBarSearch,
      activationPayload,
      version
    }

    const { status, url: redirectUrl, iframeUrl, token, followups: activationFollowups } = await activate(body)

    if (status !== 200) {
      setStatus('idle')
      setAnnouncement('Activation failed')
      return
    }

    setAnnouncement('Cashback activated')

    sendMessage({
      action: ACTIONS.ACTIVATE,
      url,
      domain: verifiedMatch?.match || domain,
      searchTermPattern,
      time: parseTime(OB_ACTIVATE_QUIET_TIME, version),
      redirectUrl,
      iframeUrl,
      token,
      flowId,
      platformName,
      quietDomainType: 'kds',
      isRegex: verifiedMatch?.isRegex || false,
      followups: [...(followups ?? []), ...(activationFollowups ?? [])],
      countryOfResidence: declarationCountry()
    })

    sendAnalyticsEvent('retailer_shop', {
      category: 'user_action',
      action: 'click',
      details: name
    })

  }, [activationPayload, cryptoSymbols, domain, verifiedMatch, searchEngineDomain, flowId, name, platformName, retailerId, sendAnalyticsEvent, url, userId, version, walletAddress, networkUrl, isOfferBar, offerBarSearch, offerBarPageUrl, searchTermPattern])

  useEffect(() => {
    sendMessage({ action: ACTIONS.OPEN, style: getIframeStyle('offerbar', platformName, version, themeIframeStyle, zIndex) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div
      id="offerbar-container"
      className={styles.offerbar}
      role="region"
      aria-label={showOptout ? "Turn off cashback offers" : "Cashback offer"}
    >
      {/* Activation and the opt-out switch change the bar in place, which is silent
          without a live region. */}
      <div className="sr-only" role="status">{announcement}</div>
      <button id="offerbar-close-btn-top" className={styles.closeButton} onClick={close}><Icon name="ob-close-btn.svg" alt="Close" /></button>
      {/* Clearing on Back matters: a live region only speaks when its text changes, so
          re-opening would be silent if the previous message were still sitting there. */}
      {showOptout ? <Optout closeFn={() => { setShowOptout(false); setAnnouncement('') }} onOptOut={() => setIsOptedOut(true)} />
        :
        <>
          <div id="offerbar-spacer" className={styles.spacer}></div>
          <Logos />
          <div
            id="offerbar-offer-text-container"
            className={styles.offer_text_container}
            role="heading"
            aria-level={1}
            aria-label={`Up to ${formatCashback(+maxCashback, cashbackSymbol, cashbackCurrency)} ${tokenName} cashback`}
          >
            <div id="offerbar-offer-text-up-to" className={styles.offer_text} aria-hidden="true">Up to</div>
            <div id="offerbar-cashback-amount" className={styles.offer_amount} aria-hidden="true">{formatCashback(+maxCashback, cashbackSymbol, cashbackCurrency)}</div>
            <div id="offerbar-crypto-symbol" className={styles.offer_amount} aria-hidden="true">{tokenName}</div>
            <div id="offerbar-offer-text-cashback" className={styles.offer_text} aria-hidden="true">Cashback</div>
          </div>
          <button id="offerbar-activate-btn" className={styles.activateButton} onClick={handleActivate} disabled={status !== 'idle'}>
            {toCaseString('Activate', textMode, platformName)}
          </button>
          <button
            id="offerbar-opt-out-btn"
            className={styles.optOutButton}
            onClick={() => {
              setShowOptout(true)
              setAnnouncement('Turn off cashback offers')
            }}
          >{toCaseString('Turn Off', textMode, platformName)}</button>
        </>
      }
      <button id="offerbar-close-btn-bottom" className={styles.closeButtonBottom} onClick={close}>
        <Icon id='offerbar-close-btn-bottom-icon' name="close-icon.svg" alt="" />
        <span id="offerbar-close-text">
          {toCaseString('Close', textMode, platformName)}
        </span>
      </button>
    </div>
  )
}

export default Offerbar