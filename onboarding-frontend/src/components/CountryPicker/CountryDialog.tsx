import { useId } from 'react'
import { countryName } from '../../utils/countries.ts'
import { useCountryList } from './useCountryList.ts'
import { PickStatus } from './useCountryPicker.ts'
import styles from './styles.module.css'

interface Props {
    id: string
    // The country the line shows now, marked in the list
    country?: string
    // How the last pick is going: shown under the search field
    status: PickStatus
    // The country being saved, named in the status line
    pickedCode?: string
    onPick: (code: string) => void
    onClose: () => void
}

// Mounted only while open, so every opening starts with an empty search
const CountryDialog = ({ id, country, status, pickedCode, onPick, onClose }: Props) => {
    const { query, search, results, activeIndex, onKeyDown, inputRef, listRef } = useCountryList(onPick, onClose)
    const titleId = useId()
    const textId = useId()
    const inputId = useId()
    const listId = useId()
    const optionId = (code: string) => `${listId}-${code}`
    const active = results[activeIndex]

    return (
        <div
            id={id}
            className={styles.dialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={textId}
            // Focusable by script only: a click on the dropdown's text keeps focus, and the keys, inside it
            tabIndex={-1}
            aria-busy={status === 'saving'}
            onKeyDown={onKeyDown}
        >
            <div className={styles.text}>
                <h2 id={titleId} className={styles.title}>Country of residence</h2>
                <p id={textId} className={styles.description}>Select your country of residence. It decides which asset your rewards are paid in.</p>
            </div>

            <label htmlFor={inputId} className="sr-only">Search country</label>
            <input
                ref={inputRef}
                id={inputId}
                className={styles.search}
                type="text"
                role="combobox"
                // The list is hidden when nothing matches, so there is nothing expanded then
                aria-expanded={results.length > 0}
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={active ? optionId(active.code) : undefined}
                placeholder="Search country"
                autoComplete="off"
                spellCheck={false}
                value={query}
                onChange={event => search(event.target.value)}
            />

            {status === 'saving' &&
                <p className={styles.saving} role="status">
                    <span className={styles.spinner} aria-hidden="true" />
                    Saving {pickedCode ? countryName(pickedCode) : 'your country'}...
                </p>
            }
            {status === 'failed' && <p className={styles.error} role="alert">Couldn't save your country. Please try again.</p>}

            <ul
                ref={listRef}
                id={listId}
                className={styles.list}
                role="listbox"
                aria-labelledby={titleId}
                hidden={results.length === 0}
                // A click on a country must not take focus out of the search field
                onMouseDown={event => event.preventDefault()}
            >
                {results.map(({ code, name, flag }, index) =>
                    <li
                        key={code}
                        id={optionId(code)}
                        className={styles.option}
                        role="option"
                        aria-selected={index === activeIndex}
                        onClick={() => onPick(code)}
                    >
                        <img className={styles.flag} src={flag} alt="" width={20} height={20} loading="lazy" decoding="async" />
                        <span className={styles.name}>{name}</span>
                        {code === country &&
                            <>
                                <span className={styles.check} aria-hidden="true">✓</span>
                                <span className="sr-only">, current country</span>
                            </>
                        }
                    </li>
                )}
            </ul>

            {/* Always in the page, so its text is announced when it appears */}
            <p className={results.length ? 'sr-only' : styles.empty} role="status">
                {results.length ? '' : 'No countries found'}
            </p>
        </div>
    )
}

export default CountryDialog
