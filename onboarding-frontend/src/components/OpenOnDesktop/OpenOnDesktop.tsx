import { useState } from 'react'
import styles from './styles.module.css'
import logo from '../../assets/ecko-wallet-logo.svg'
import iconDesktop from '../../assets/icon-desktop.svg'

/**
 * "Open on desktop" screen (TODO#805), the Rewards Hub "Open on desktop - mobile" design:
 * shown on /go to phones and tablets, which can't install the extension. The visitor
 * copies this page's URL (campaign and click id included) and opens it on a desktop.
 * Rendered inside Go's aria-live region, so the label change and the fallback are announced.
 */
const OpenOnDesktop = () => {
    const [copy, setCopy] = useState<'idle' | 'copied' | 'failed'>('idle')

    // Promise.resolve wraps a missing clipboard API (in-app browsers, insecure
    // context) into the same rejection as a denied write
    const copyLink = () => Promise.resolve()
        .then(() => navigator.clipboard.writeText(window.location.href))
        .then(() => setCopy('copied'), () => setCopy('failed'))

    return (
        <main className={styles.overlay}>
            <div className={styles.card}>
                <img className={styles.logo} src={logo} alt="eckoWALLET" />
                <div className={styles.content}>
                    <div className={styles.badge}>
                        <img src={iconDesktop} alt="" />
                    </div>
                    <div className={styles.text}>
                        <h1 className={styles.title}>Almost there!</h1>
                        <p className={styles.body}>Copy this link and open it on your desktop</p>
                    </div>
                    <button type="button" className={styles.button} onClick={copyLink}>
                        {copy === 'copied' ? 'Link copied!' : 'Copy link'}
                    </button>
                    {copy === 'failed' &&
                        <div className={styles.fallback}>
                            <label htmlFor="open-on-desktop-link">Copying didn&rsquo;t work. Copy this link manually:</label>
                            <input
                                id="open-on-desktop-link"
                                className={styles.link}
                                type="text"
                                readOnly
                                value={window.location.href}
                                onFocus={e => e.currentTarget.select()}
                                autoFocus
                            />
                        </div>
                    }
                </div>
            </div>
        </main>
    )
}

export default OpenOnDesktop
