import styles from './styles.module.css'
import { useRouteLoaderData } from 'react-router-dom'
import { useFocusPanel } from '../../../hooks/useFocusPanel'
import { useOptOut, websiteOptions, durationOptions, type OptOutOption } from '../../../hooks/useOptOut'
import { sendMessage, ACTIONS } from '../../../utils/sendMessage'
import toCapital from '../../../utils/toCapital'
import BackBtn from './BackBtn'

// This design's wording for the shared options, by option id
const OPTION_LABELS: Record<string, string> = {
    websiteOption0: 'For this store',
    websiteOption1: 'For all stores',
    durationOption0: '24 hours',
    durationOption1: '30 days',
    durationOption2: 'Forever',
}

interface RadioGroupProps {
    name: string
    title: string
    options: OptOutOption[]
    selected: OptOutOption
    onChange: (option: OptOutOption) => void
}

const RadioGroup = ({ name, title, options, selected, onChange }: RadioGroupProps) => (
    <fieldset className={styles.radio_group}>
        <legend className={styles.radio_title}>{title}</legend>
        <div className={styles.radios}>
            {options.map((option) => (
                <label key={option.id} className={styles.radio_option}>
                    <input
                        id={option.id}
                        className={styles.radio}
                        type="radio"
                        name={name}
                        checked={selected.id === option.id}
                        onChange={() => onChange(option)}
                    />
                    {OPTION_LABELS[option.id]}
                </label>
            ))}
        </div>
    </fieldset>
)

interface Props {
    onBack: () => void
    onOpted: () => void
}

/** "Pause Cashback": where and for how long to turn the offers off, then a confirmation. */
const TurnOff = ({ onBack, onOpted }: Props) => {
    const { cryptoSymbols, platformName, displayPlatformName } = useRouteLoaderData('root') as LoaderData
    const { selection, setSelection, isOpted, apply } = useOptOut(onOpted)
    const symbol = cryptoSymbols[0]

    // Applying swaps the form for the confirmation, so re-focus on that change too.
    useFocusPanel('opt-out-btn', isOpted)

    if (isOpted) {
        return (
            <>
                <div className={styles.header} />
                <div className={`${styles.content} ${styles.content_fill}`}>
                    <div id="opt-out-confirmation-card" className={styles.turn_off_card}>
                        <div className={styles.turn_off_text}>
                            <h1 id="opt-out-confirmation-title" className={styles.turn_off_title}>Cashback offers turned off</h1>
                            <p id="opt-out-confirmation-description" className={styles.turn_off_description}>
                                You will no longer see {toCapital(displayPlatformName || platformName)}'s cashback offers {selection.websites.value ? 'in all stores' : 'in this store'} {selection.duration.label === 'forever' ? 'forever' : `for the next ${selection.duration.label}`}.
                            </p>
                        </div>
                    </div>
                </div>
                <div className={`${styles.footer} ${styles.footer_fixed}`}>
                    <button
                        id="opt-out-close-btn"
                        className={styles.primary_btn}
                        onClick={() => sendMessage({ action: ACTIONS.CLOSE })}
                    >
                        Close
                    </button>
                </div>
            </>
        )
    }

    return (
        <>
            <div className={styles.header}>
                <BackBtn id="opt-out-back-btn" onClick={onBack} />
            </div>
            <div className={`${styles.content} ${styles.content_fill}`}>
                <div id="opt-out-card" className={styles.turn_off_card}>
                    <div className={styles.turn_off_text}>
                        <h1 id="opt-out-title" className={styles.turn_off_title}>Turn off cashback offers</h1>
                        <p id="opt-out-description" className={styles.turn_off_description}>
                            With {symbol}’s cashback you earn {symbol} on everyday purchases
                        </p>
                    </div>
                    <div className={styles.questions}>
                        <RadioGroup
                            name="opt-out-where"
                            title="Where to turn off cashback?"
                            options={websiteOptions}
                            selected={selection.websites}
                            onChange={(websites) => setSelection({ ...selection, websites })}
                        />
                        <RadioGroup
                            name="opt-out-duration"
                            title="For"
                            options={durationOptions}
                            selected={selection.duration}
                            onChange={(duration) => setSelection({ ...selection, duration })}
                        />
                    </div>
                </div>
            </div>
            <div className={`${styles.footer} ${styles.footer_fixed}`}>
                <button id="opt-out-apply-btn" className={styles.primary_btn} onClick={apply}>
                    Apply
                </button>
            </div>
        </>
    )
}

export default TurnOff
