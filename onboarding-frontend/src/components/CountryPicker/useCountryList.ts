import { KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react'
import { searchCountries } from '../../utils/countries.ts'

/**
 * The dropdown's search and keyboard handling. Focus stays in the search field the
 * whole time: the arrows move a highlight through the list and Enter picks it.
 */
export const useCountryList = (onPick: (code: string) => void, onClose: () => void) => {
    const [query, setQuery] = useState('')
    // -1: nothing highlighted yet (the list as it opens)
    const [activeIndex, setActiveIndex] = useState(-1)
    const results = useMemo(() => searchCountries(query), [query])
    const inputRef = useRef<HTMLInputElement>(null)
    const listRef = useRef<HTMLUListElement>(null)

    useEffect(() => {
        inputRef.current?.focus()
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

    const onKeyDown = (event: KeyboardEvent) => {
        // Enter that confirms a composed character (IME) is not a pick
        if (event.nativeEvent.isComposing) return
        switch (event.key) {
            case 'Escape':
                event.preventDefault()
                onClose()
                break
            case 'Tab':
                // The search field is the dropdown's only tab stop: Tab stays on it
                event.preventDefault()
                inputRef.current?.focus()
                break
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
                const country = results[activeIndex]
                if (country) onPick(country.code)
                break
            }
        }
    }

    return { query, search, results, activeIndex, onKeyDown, inputRef, listRef }
}
