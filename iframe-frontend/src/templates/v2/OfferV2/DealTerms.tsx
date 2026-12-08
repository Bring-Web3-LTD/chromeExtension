import styles from './styles.module.css'
import TermsMarkdown from '../../../components/OfferTerms/TermsMarkdown'
import { useFocusPanel } from '../../../hooks/useFocusPanel'
import BackBtn from './BackBtn'

interface Props {
    onBack: () => void
}

/** The deal's terms, scrolling inside a card of the popup's fixed size. */
const DealTerms = ({ onBack }: Props) => {
    useFocusPanel('offer-terms-link')

    return (
        <>
            <div className={styles.header}>
                <BackBtn id="offer-terms-back-btn" onClick={onBack} />
            </div>
            <div className={`${styles.content} ${styles.content_fill} ${styles.content_terms}`}>
                {/* Focusable so the keyboard can scroll the terms */}
                <div id="offer-terms-box" className={styles.terms_card} tabIndex={0} role="region" aria-label="Deal terms">
                    <TermsMarkdown className={styles.markdown} externalLinkClassName={styles.link} />
                </div>
            </div>
        </>
    )
}

export default DealTerms
