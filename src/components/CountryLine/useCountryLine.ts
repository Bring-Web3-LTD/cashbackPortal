/**
 * Logic for the Go Shopping popup's country line ("I declare United States is
 * my country of residence") and for the switch to the country picker, shared
 * by the desktop and the mobile popup.
 *
 * Only rewards platforms show the line. On the CAB the country is a button
 * that opens the picker; on the Hub it is plain text, since the Hub has no way
 * to change it yet.
 */
import { RefObject, useCallback, useEffect, useRef, useState } from 'react'
import { useRouteLoaderData } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { findCountry, shortCountryName } from '../../utils/countries'

// Stands where the country goes while the sentence is cut in two around it
const COUNTRY_SLOT = '\u0000'

export interface CountryLineData {
    /** The sentence's words before and after the country. Both empty when
     *  there is no country: nothing is declared yet, so the line is only the
     *  control. */
    before: string
    after: string
    /** The country as the line writes it, or "Select country of residence" when there is none. */
    name: string
    /** The full name, when `name` is the short alpha-3 form. */
    fullName?: string
    /** The button's accessible name. Undefined when its own text says it all. */
    changeLabel?: string
    /** The picker's opener. Undefined where the country cannot be changed. */
    onChange?: () => void
    buttonRef: RefObject<HTMLButtonElement>
}

export const useCountryLine = () => {
    const { t } = useTranslation()
    const { countryOfResidence, isCab, isHub } = useRouteLoaderData('root') as LoaderData
    const [pickerOpen, setPickerOpen] = useState(false)
    const buttonRef = useRef<HTMLButtonElement>(null)
    const focusButton = useRef(false)

    // Back puts focus on the control that opened the picker. An effect, since
    // the button is only back on the page once the popup's first state is
    // drawn again.
    useEffect(() => {
        if (pickerOpen || !focusButton.current) return
        focusButton.current = false
        buttonRef.current?.focus()
    }, [pickerOpen])

    const openPicker = useCallback(() => setPickerOpen(true), [])
    const closePicker = useCallback(() => {
        focusButton.current = true
        setPickerOpen(false)
    }, [])
    // For a popup that closes: the next one opens on its first state
    const resetPicker = useCallback(() => setPickerOpen(false), [])

    // A code that is not a listed country (ZZ, XX, a made-up one) counts as
    // no country at all
    const country = findCountry(countryOfResidence)

    let line: CountryLineData | null = null
    if (country && (isCab || isHub)) {
        const [before = '', after = ''] = t('countryDeclaration', 'I declare {{country}} is my country of residence', { country: COUNTRY_SLOT })
            .split(COUNTRY_SLOT)
        const name = shortCountryName(country)
        const fullName = name !== country.name ? country.name : undefined
        line = {
            before: before.trim(),
            after: after.trim(),
            name,
            fullName,
            changeLabel: t('countryChange', '{{country}}, change country of residence', { country: fullName ? `${name} (${fullName})` : name }),
            onChange: isCab ? openPicker : undefined,
            buttonRef,
        }
    } else if (isCab) {
        // The CAB with no country: there is nothing to declare yet, so the
        // line is the one control that opens the picker
        line = {
            before: '',
            after: '',
            name: t('countrySelectResidence', 'Select country of residence'),
            onChange: openPicker,
            buttonRef,
        }
    }

    return {
        line,
        pickerOpen: isCab && pickerOpen,
        currentCountry: country?.code ?? null,
        closePicker,
        resetPicker,
    }
}
