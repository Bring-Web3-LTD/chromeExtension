import { useId } from 'react'
import { useCountryList } from './useCountryList.ts'
import styles from './styles.module.css'

interface Props {
    id: string
    // The country the line shows now, marked in the list
    country?: string
    onPick: (code: string) => void
    onClose: () => void
}

// Mounted only while open, so every opening starts with an empty search
const CountryDialog = ({ id, country, onPick, onClose }: Props) => {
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
            onKeyDown={onKeyDown}
        >
            <div className={styles.text}>
                <h2 id={titleId} className={styles.title}>Country of residence</h2>
                <p id={textId} className={styles.description}>Select the country you’re in now to see the assets available there.</p>
            </div>

            <label htmlFor={inputId} className="sr-only">Search country</label>
            <input
                ref={inputRef}
                id={inputId}
                className={styles.search}
                type="text"
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={active ? optionId(active.code) : undefined}
                placeholder="Search country"
                autoComplete="off"
                spellCheck={false}
                value={query}
                onChange={event => search(event.target.value)}
            />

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
