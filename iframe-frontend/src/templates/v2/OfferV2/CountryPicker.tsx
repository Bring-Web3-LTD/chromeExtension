import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import styles from './styles.module.css'
import { useFocusPanel } from '../../../hooks/useFocusPanel'
import { countryName, searchCountries } from '../../../utils/countries'
import BackBtn from './BackBtn'

// saving: a pick is out, waiting for the extension. failed: it was not stored.
export type PickStatus = 'idle' | 'saving' | 'failed'

interface Props {
    /** The country the line shows now, marked in the list */
    country: string
    status: PickStatus
    /** The country being saved, named in the status line */
    pickingCode?: string
    onPick: (code: string) => void
    onBack: () => void
}

/**
 * The country of residence list, a state of the popup with Back. Focus stays in the search
 * field: the arrows move a highlight through the list and Enter picks it. Escape goes back.
 */
const CountryPicker = ({ country, status, pickingCode, onPick, onBack }: Props) => {
    useFocusPanel('offer-v2-country-btn')
    const [query, setQuery] = useState('')
    // -1: nothing highlighted yet (the list as it opens)
    const [activeIndex, setActiveIndex] = useState(-1)
    const results = useMemo(() => searchCountries(query), [query])
    const inputRef = useRef<HTMLInputElement>(null)
    const listRef = useRef<HTMLUListElement>(null)
    const titleId = useId()
    const textId = useId()
    const inputId = useId()
    const listId = useId()
    const optionId = (code: string) => `${listId}-${code}`
    const active = results[activeIndex]

    // Escape goes back to the offer from anywhere in the list, not only the search field.
    // Caught on the way down, before the popup's own Escape (which closes it) hears it.
    const onBackRef = useRef(onBack)
    onBackRef.current = onBack
    useEffect(() => {
        const onEscape = (event: globalThis.KeyboardEvent) => {
            if (event.key !== 'Escape' || event.isComposing) return
            event.preventDefault()
            event.stopPropagation()
            onBackRef.current()
        }
        document.addEventListener('keydown', onEscape, true)
        return () => document.removeEventListener('keydown', onEscape, true)
    }, [])

    // After the panel's own focus move (useFocusPanel), so typing works right away
    useEffect(() => {
        const frame = requestAnimationFrame(() => inputRef.current?.focus())
        return () => cancelAnimationFrame(frame)
    }, [])

    // Keep the highlighted country in view. With no highlight, show the list from its top.
    useEffect(() => {
        const list = listRef.current
        if (!list) return
        const option = list.children[activeIndex]
        if (option) option.scrollIntoView({ block: 'nearest' })
        else list.scrollTop = 0
    }, [activeIndex, results])

    const search = (value: string) => {
        setQuery(value)
        // While searching, Enter picks the best match
        setActiveIndex(value.trim() ? 0 : -1)
    }

    const pick = (code: string) => {
        // One pick at a time: a second one would be stored on top of the first
        if (status !== 'saving') onPick(code)
    }

    const onKeyDown = (event: KeyboardEvent) => {
        // Enter that confirms a composed character (IME) is not a pick
        if (event.nativeEvent.isComposing) return
        switch (event.key) {
            case 'ArrowDown':
                event.preventDefault()
                setActiveIndex(index => Math.min(index + 1, results.length - 1))
                break
            case 'ArrowUp':
                event.preventDefault()
                setActiveIndex(index => (index > 0 ? index - 1 : index))
                break
            case 'Enter': {
                event.preventDefault()
                const highlighted = results[activeIndex]
                if (highlighted) pick(highlighted.code)
                break
            }
        }
    }

    return (
        <>
            <div className={styles.header}>
                <BackBtn id="offer-v2-country-back-btn" onClick={onBack} />
            </div>
            <div
                className={`${styles.content} ${styles.content_fill} ${styles.country_panel}`}
                role="group"
                aria-labelledby={titleId}
                aria-describedby={textId}
                aria-busy={status === 'saving'}
            >
                <div className={styles.country_text}>
                    <h2 id={titleId} className={styles.country_title}>Country of residence</h2>
                    <p id={textId} className={styles.country_description}>Select your country of residence. It decides which asset your rewards are paid in.</p>
                </div>

                <label htmlFor={inputId} className="sr-only">Search country</label>
                <input
                    ref={inputRef}
                    id={inputId}
                    className={styles.country_search}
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
                    onKeyDown={onKeyDown}
                />

                {status === 'saving' &&
                    <p className={styles.country_saving} role="status">
                        <span className={styles.country_spinner} aria-hidden="true" />
                        Saving {pickingCode ? countryName(pickingCode) : 'your country'}...
                    </p>
                }
                {status === 'failed' && <p className={styles.country_error} role="alert">Couldn't save your country. Please try again.</p>}

                <ul
                    ref={listRef}
                    id={listId}
                    className={styles.country_list}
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
                            className={styles.country_option}
                            role="option"
                            aria-selected={index === activeIndex}
                            onClick={() => pick(code)}
                        >
                            <img className={styles.country_flag} src={flag} alt="" width={20} height={20} loading="lazy" decoding="async" />
                            <span className={styles.country_name}>{name}</span>
                            {code === country &&
                                <>
                                    <span aria-hidden="true">✓</span>
                                    <span className="sr-only">, current country</span>
                                </>
                            }
                        </li>
                    )}
                </ul>

                {/* Always in the page, so its text is announced when it appears */}
                <p className={results.length ? 'sr-only' : styles.country_empty} role="status">
                    {results.length ? '' : 'No countries found'}
                </p>
            </div>
        </>
    )
}

export default CountryPicker
