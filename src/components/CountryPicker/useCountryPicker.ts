/**
 * Logic for the country picker the Go Shopping popup opens on the CAB: the
 * search, the keyboard moves through the list, and handing the pick to the
 * extension.
 *
 * The portal keeps no country itself. A pick is stored by the extension kit
 * and the page then reloads (see useCountrySave, which runs the save).
 */
import { ChangeEvent, KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react'
import { useRouteLoaderData } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { searchCountries } from '../../utils/countries'
import { countryName } from '../../utils/countryCodes'
import { clearCountrySaveError, saveCountry, useCountrySave } from '../../hooks/useCountrySave'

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
    // The save is shared by every popup, not this picker's own: the picker can
    // be gone before the extension answers, and no other one may save meanwhile
    const { savingCode, failed } = useCountrySave()
    const searchRef = useRef<HTMLInputElement>(null)
    const listRef = useRef<HTMLUListElement>(null)

    // The picker replaces the popup's content, so the control that had focus
    // is gone: start the user in the search field. It also runs when the
    // picker's script has only just arrived, since the picker loads on demand.
    useEffect(() => {
        searchRef.current?.focus()
        // The message of a failed save has been seen once the picker is left
        return clearCountrySaveError
    }, [])

    const countries = useMemo(() => searchCountries(query), [query])

    const pick = (code: string) => {
        if (savingCode) return
        // The shown country is stored like any other pick: showing it is no
        // proof the extension holds it. Only the reload is skipped, so the
        // picker goes back once it is saved.
        saveCountry(extensionId, code, currentCountry, onBack)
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
            text: t('countryPickerText', 'Select your country of residence. It decides which asset your rewards are paid in.'),
            search: t('countrySearch', 'Search country'),
            list: t('countryList', 'Countries'),
            noResults: t('countryNoResults', 'No countries found'),
            saving: t('countrySaving', 'Saving {{country}}...', { country: savingCode ? countryName(savingCode) || savingCode : '' }),
            error: t('countryPickerError', 'Couldn’t save your country. Please try again.'),
        },
    }
}
