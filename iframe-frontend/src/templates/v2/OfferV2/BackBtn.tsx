import styles from './styles.module.css'

interface Props {
    id: string
    onClick: () => void
}

/** "Back" in a sub-panel's header: returns to the offer. */
const BackBtn = ({ id, onClick }: Props) => (
    <button id={id} type="button" className={styles.back} onClick={onClick}>
        <span
            className={styles.back_icon}
            aria-hidden="true"
            style={{
                maskImage: `url(${import.meta.env.BASE_URL}icons/back-arrow.svg)`,
                WebkitMaskImage: `url(${import.meta.env.BASE_URL}icons/back-arrow.svg)`
            }}
        />
        Back
    </button>
)

export default BackBtn
