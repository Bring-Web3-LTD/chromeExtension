import styles from './styles.module.css'
import { useFocusPanel } from '../../hooks/useFocusPanel'
import TermsMarkdown from './TermsMarkdown'

interface Props {
    onBack: () => void;
}

const OfferTerms = ({ onBack }: Props) => {
    useFocusPanel('offer-terms-link')

    return (
        <>
            <button
                id="offer-terms-back-btn"
                className={styles.backBtn}
                onClick={onBack}
            >
                <div
                    id="offer-terms-back-icon"
                    className={styles.backIcon}
                    style={{
                        maskImage: `url(${import.meta.env.BASE_URL}icons/back-arrow.svg)`,
                        WebkitMaskImage: `url(${import.meta.env.BASE_URL}icons/back-arrow.svg)`
                    }}
                />
                <span id="offer-terms-back-label" className={styles.backLabel}>Back</span>
            </button>
            <div id="offer-terms-box" className={styles.termsBox}>
                <TermsMarkdown className={styles.markdown} externalLinkClassName={styles.externalLink} />
            </div>
        </>
    )
}

export default OfferTerms
