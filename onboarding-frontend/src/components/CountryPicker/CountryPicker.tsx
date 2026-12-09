import { useId } from 'react'
import { countryLineName, countryName } from '../../utils/countries.ts'
import { PickCountry } from '../../hooks/useCountryOfResidence.ts'
import { useCountryPicker } from './useCountryPicker.ts'
import CountryDialog from './CountryDialog.tsx'
import styles from './styles.module.css'

interface Props {
    // Alpha-2 code the extension stores. None yet: the line asks to select one.
    country?: string
    onPick: PickCountry
}

const CountryPicker = ({ country, onPick }: Props) => {
    const { open, status, pickedCode, toggle, close, pick, anchorRef, buttonRef } = useCountryPicker(onPick)
    const dialogId = useId()
    const fullName = country && countryName(country)
    const label = country ? countryLineName(country) : 'Select country'

    return (
        <div className={styles.declaration}>
            {country && 'I declare '}
            <div className={styles.anchor} ref={anchorRef}>
                <button
                    ref={buttonRef}
                    type="button"
                    className={styles.country}
                    aria-haspopup="dialog"
                    aria-expanded={open}
                    aria-controls={open ? dialogId : undefined}
                    title={fullName}
                    onClick={toggle}
                >
                    {label}
                    {/* A long name shows as its code: the full name is still read out */}
                    {fullName && fullName !== label && <span className="sr-only"> ({fullName})</span>}
                </button>
                {open && <CountryDialog id={dialogId} country={country} status={status} pickedCode={pickedCode} onPick={pick} onClose={close} />}
            </div>
            {country ? ' is my country of residence' : ' of residence'}
        </div>
    )
}

export default CountryPicker
