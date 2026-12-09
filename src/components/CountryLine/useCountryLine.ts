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
import { countryName, shortCountryName } from '../../utils/countryCodes'
import { useCountrySave } from '../../hooks/useCountrySave'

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
    /** A pick is being stored: the button is shown but does nothing. */
    saving?: boolean
    buttonRef: RefObject<HTMLButtonElement>
}

export const useCountryLine = () => {
    const { t } = useTranslation()
    const { countryOfResidence, isCab, isHub } = useRouteLoaderData('root') as LoaderData
    const [pickerOpen, setPickerOpen] = useState(false)
    const saving = Boolean(useCountrySave().savingCode)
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

    // While a pick is being stored nothing may start another one: the country
    // button does not open the picker, and Back does not leave it (a picker
    // left and opened again would offer the list a second time).
    const openPicker = () => {
        if (!saving) setPickerOpen(true)
    }
    const closePicker = () => {
        if (saving) return
        focusButton.current = true
        setPickerOpen(false)
    }
    // For a popup that closes: the next one opens on its first state. A save
    // that is running goes on and reloads the page when it is stored.
    const resetPicker = useCallback(() => setPickerOpen(false), [])

    // Every retailer card runs this hook. A platform that never shows the line
    // (the wallets) stops here, before any country is looked up.
    const shown = isCab || Boolean(isHub)
    // A code that is not a listed country (ZZ, XX, a made-up one) counts as
    // no country at all
    const fullName = shown ? countryName(countryOfResidence) : undefined
    const code = fullName ? (countryOfResidence as string) : null

    let line: CountryLineData | null = null
    if (code && fullName) {
        const [before = '', after = ''] = t('countryDeclaration', 'I declare {{country}} is my country of residence', { country: COUNTRY_SLOT })
            .split(COUNTRY_SLOT)
        const name = shortCountryName(code, fullName)
        const shortened = name !== fullName
        line = {
            before: before.trim(),
            after: after.trim(),
            name,
            fullName: shortened ? fullName : undefined,
            changeLabel: t('countryChange', '{{country}}, change country of residence', { country: shortened ? `${name} (${fullName})` : name }),
            onChange: isCab ? openPicker : undefined,
            saving,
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
            saving,
            buttonRef,
        }
    }

    return {
        line,
        pickerOpen: isCab && pickerOpen,
        currentCountry: code,
        closePicker,
        resetPicker,
    }
}
