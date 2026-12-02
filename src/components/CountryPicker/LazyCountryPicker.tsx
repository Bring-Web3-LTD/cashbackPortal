/**
 * The country picker, fetched when it is first opened. The picker brings the
 * list of every country, its search and the flag URLs, which only a CAB user
 * who changes country ever needs, so none of it is in the script every user
 * loads.
 *
 * Nothing is drawn for the moment the script takes to arrive: the popup keeps
 * its size, and the picker moves focus to its search field when it mounts.
 */
import { lazy, Suspense } from 'react'
import type { CountryPickerProps } from './useCountryPicker'

const CountryPicker = lazy(() => import('./CountryPicker'))

const LazyCountryPicker = (props: CountryPickerProps) => (
    <Suspense fallback={null}>
        <CountryPicker {...props} />
    </Suspense>
)

export default LazyCountryPicker
