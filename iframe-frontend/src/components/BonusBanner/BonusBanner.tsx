import styles from './styles.module.css'
import { useRouteLoaderData } from 'react-router-dom'

interface Props {
    design?: 'v1' | 'v2'
}

// $10, $7.50
const formatUsd = (usd: number) => `$${Number.isInteger(usd) ? usd : usd.toFixed(2)}`

/** "Get an extra $10 on your first purchase": only for a user who can get the bonus. */
const BonusBanner = ({ design = 'v1' }: Props) => {
    const { firstPurchaseBonusUsd } = useRouteLoaderData('root') as LoaderData
    if (!firstPurchaseBonusUsd) return null

    const amount = formatUsd(firstPurchaseBonusUsd)
    // The design has room for "$10": a longer amount gets a tighter line, so it is not cut
    const isLong = amount.length > 3

    return (
        <div id="first-purchase-bonus" className={`${styles.banner} ${styles[design]} ${isLong ? styles.long : ''}`}>
            <svg className={styles.icon} viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M2 22l14-5-9-9z" />
                <path d="M14.53 12.53l5.59-5.59c.49-.49 1.28-.49 1.77 0l.59.59 1.06-1.06-.59-.59c-1.07-1.07-2.82-1.07-3.89 0l-5.59 5.59z" />
                <path d="M10.06 6.88l-.59.59 1.06 1.06.59-.59c1.07-1.07 1.07-2.82 0-3.89l-.59-.59-1.06 1.07.59.59c.48.48.48 1.28 0 1.76z" />
                <path d="M17.06 11.88l-1.59 1.59 1.06 1.06 1.59-1.59c.49-.49 1.28-.49 1.77 0l1.61 1.61 1.06-1.06-1.61-1.61c-1.08-1.07-2.82-1.07-3.89 0z" />
                <path d="M15.06 5.88l-3.59 3.59 1.06 1.06 3.59-3.59c1.07-1.07 1.07-2.82 0-3.89l-1.59-1.59-1.06 1.06 1.59 1.59c.48.49.48 1.29 0 1.77z" />
            </svg>
            <span>Get an extra <strong className={styles.amount}>{amount}</strong> on your first purchase</span>
        </div>
    )
}

export default BonusBanner
