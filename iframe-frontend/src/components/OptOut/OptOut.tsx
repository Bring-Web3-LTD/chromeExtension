import styles from './styles.module.css'
import { sendMessage, ACTIONS } from '../../utils/sendMessage';
import { useState, useCallback } from 'react';
import { useRouteLoaderData } from 'react-router-dom';
import toCapital from '../../utils/toCapital';
import toCaseString from '../../utils/toCaseString';
import { useFocusPanel } from '../../hooks/useFocusPanel';
import { useOptOut, websiteOptions, durationOptions, type OptOutOption as Option } from '../../hooks/useOptOut';
import tokenLabel from '../../utils/tokenLabel';

interface RadioGroupProps {
    title: string
    options: Option[]
    onChange: (option: Option) => void
    defaultOption?: Option
}

const RadioGroup = ({ title, options, onChange, defaultOption }: RadioGroupProps) => {
    const [checked, setChecked] = useState<Option | null>(defaultOption || null)

    return (
        <div className={styles.radio_group}>
            <div className={styles.radio_group_title}>{title}</div>
            <div className={styles.radio_container}>
                {options.map((option) => (
                    <span
                        key={option.id}
                        className={styles.input_container}
                    >
                        <input
                            className={styles.radio}
                            onChange={() => {
                                setChecked(option)
                                onChange(option)
                            }}
                            type='radio'
                            name={title}
                            value={option.label}
                            checked={checked?.label === option.label}
                            id={option.id}
                        />
                        <label className={styles.label} htmlFor={option.id}>{option.label}</label>
                    </span>
                ))}
            </div>
        </div>
    )
}

interface Props {
    onClose: () => void;
    onOpted?: () => void;
}

const OptOut = ({ onClose, onOpted }: Props) => {
    const { cryptoSymbols, cryptoTokens, platformName, displayPlatformName, textMode } = useRouteLoaderData('root') as LoaderData
    const tokenName = tokenLabel({ cryptoSymbols, cryptoTokens })
    const { selection, setSelection, isOpted, apply: handleOptOut } = useOptOut(onOpted)

    // Applying swaps the buttons out for the confirmation, so re-focus on that change too.
    useFocusPanel('opt-out-btn', isOpted)

    const handleClose = useCallback((): void => {
        if (isOpted) {
            sendMessage({ action: ACTIONS.CLOSE })
        } else {
            onClose()
        }
    }, [isOpted, onClose])

    return (
        <div
            id="opt-out-container"
            className={styles.container}>
            {!isOpted ?
                <>
                    <div id="opt-out-card" className={styles.card}>
                        <div id="opt-out-title" className={styles.title}>Turn off cashback offers</div>
                        <div id="opt-out-description" className={styles.description}>
                            With {tokenName} cashback you earn {tokenName}, right in<br />your wallet, on everyday purchases
                        </div>
                                <RadioGroup
                                    options={websiteOptions}
                                    title="Turn off cashback offers"
                                    onChange={(option => setSelection({ ...selection, websites: option }))}
                                    defaultOption={websiteOptions[0]}
                                />
                                <RadioGroup
                                    options={durationOptions}
                                    title={`For`}
                                    onChange={(option => setSelection({ ...selection, duration: option }))}
                                    defaultOption={durationOptions[0]}
                                />
                    </div>
                    <button
                        id="opt-out-apply-btn"
                        className={`${styles.btn} ${styles.apply_btn}`}
                        onClick={handleOptOut}
                    >
                        {toCaseString('Apply', textMode)}
                    </button>
                    <button
                        id="opt-out-back-btn"
                        className={`${styles.btn} ${styles.descriptiveBackBtn}`}
                        onClick={handleClose}
                    >
                        {toCaseString('Back to activation', textMode)}
                    </button>
                </>
                :
                <div id="opt-out-subcontainer" className={styles.subcontainer}>
                    <div id="opt-out-confirmation-card" className={styles.card} style={{ justifyContent: 'space-between' }}>
                        <div id="opt-out-confirmation-title" className={styles.title}>
                            Cashback offers turned off
                        </div>
                        <div id="opt-out-confirmation-description" className={styles.description}>
                            Your request to turn off cashback offers has been received.<br />
                            You will no longer see {toCapital(displayPlatformName || platformName)}'s cashback offers {!selection.websites.value ? 'on this website' : 'across all websites'} {selection.duration.label === 'forever' ? selection.duration.label : `for the next ${selection.duration.label}`}.
                        </div>

                    </div>
                    <button
                        id="opt-out-close-btn"
                        className={`${styles.btn} ${styles.close_btn}`}
                        onClick={handleClose}
                    >
                        {toCaseString('Close', textMode)}
                    </button>
                </div>
            }
        </div >
    )
}

export default OptOut