/**
 * Logic for the country picker the Go Shopping popup opens on the CAB: the
 * search, the keyboard moves through the list, and handing the pick to the
 * extension.
 *
 * The portal keeps no country itself. A pick is stored by the extension kit,
 * and the page then reloads: the root loader reads the kit's country and
 * verifies again with it, which is what changes the asset and the offers.
 */
import { ChangeEvent, KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react'
import { useRouteLoaderData } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { searchCountries } from '../../utils/countries'
import { getKitCountry, setKitCountry } from '../../utils/kitCountry'

export interface CountryPickerProps {
    /** The country the popup shows now (alpha-2), or null when there is none. */
    currentCountry: string | null
    /** Back to the popup's first state, with nothing changed. */
    onBack: () => void
    /** The mobile sheet: 44px touch targets. */
    mobile?: boolean
}

export const useCountryPicker = ({ currentCountry, onBack }: CountryPickerProps) => {
    const { t } = useTranslation()
    const { extensionId } = useRouteLoaderData('root') as LoaderData
    const [query, setQuery] = useState('')
    // The country being stored, while the extension has not answered yet
    const [savingCode, setSavingCode] = useState<string | null>(null)
    const [failed, setFailed] = useState(false)
    const searchRef = useRef<HTMLInputElement>(null)
    const listRef = useRef<HTMLUListElement>(null)
    // The popup can close while the extension is still answering
    const mounted = useRef(true)

    // The picker replaces the popup's content, so the control that had focus
    // is gone: start the user in the search field.
    useEffect(() => {
        mounted.current = true
        searchRef.current?.focus()
        return () => {
            mounted.current = false
        }
    }, [])

    const countries = useMemo(() => searchCountries(query), [query])

    const pick = (code: string) => {
        if (savingCode) return
        if (code === currentCountry) return onBack()
        setFailed(false)
        setSavingCode(code)
        void setKitCountry(extensionId, code, currentCountry)
            // No answer in time does not mean the pick was lost: the kit may
            // have stored it and answered late. Ask once what it holds before
            // telling the user it was not saved.
            .then(stored => stored ?? getKitCountry(extensionId).then(held => (held === code ? held : undefined)))
            .then(stored => {
                // Stored: reload even when the popup was closed meanwhile, or
                // the page would go on showing the old country's asset.
                if (stored) return window.location.reload()
                if (!mounted.current) return
                setSavingCode(null)
                setFailed(true)
            })
    }

    const focusRow = (index: number) => {
        const rows = listRef.current?.querySelectorAll<HTMLButtonElement>('button')
        if (!rows?.length) return
        rows[Math.max(0, Math.min(index, rows.length - 1))].focus()
    }

    // Tab reaches every row. The arrow keys are the short way through the list.
    const onListKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
        const rows = Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])
        const index = rows.indexOf(document.activeElement as HTMLButtonElement)
        if (index === -1) return
        if (event.key === 'ArrowDown') focusRow(index + 1)
        else if (event.key === 'ArrowUp' && index === 0) searchRef.current?.focus()
        else if (event.key === 'ArrowUp') focusRow(index - 1)
        else if (event.key === 'Home') focusRow(0)
        else if (event.key === 'End') focusRow(rows.length - 1)
        else return
        event.preventDefault()
    }

    const onSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key !== 'ArrowDown') return
        event.preventDefault()
        focusRow(0)
    }

    return {
        query,
        onQueryChange: (event: ChangeEvent<HTMLInputElement>) => setQuery(event.target.value),
        countries,
        currentCountry,
        savingCode,
        failed,
        pick,
        onBack,
        searchRef,
        listRef,
        onListKeyDown,
        onSearchKeyDown,
        labels: {
            back: t('back', 'Back'),
            title: t('countryPickerTitle', 'Country of residence'),
            text: t('countryPickerText', 'Select the country you’re in now to see the assets available there.'),
            search: t('countrySearch', 'Search country'),
            list: t('countryList', 'Countries'),
            noResults: t('countryNoResults', 'No countries found'),
            saving: t('countrySaving', 'Saving your country'),
            error: t('countryPickerError', 'We couldn’t save your country. Please try again.'),
        },
    }
}
