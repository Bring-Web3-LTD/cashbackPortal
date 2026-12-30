/**
 * The terms the user agrees to in a store's popup: the store's own, between the
 * two general documents. They are shown together or not at all, so a user never
 * agrees to a part of them.
 */
import { useEffect, useMemo, useState } from 'react'
import { useRouteLoaderData } from 'react-router-dom'
import fetchTerms, { fetchSharedTerms } from '../utils/fetchTerms'
import injectCashback from '../utils/injectCashback'
import { injectSupportUrl } from '../utils/supportUrl'

interface Args {
    /** Whether the popup is open: nothing loads before that. */
    enabled: boolean
    /** The store's own terms. */
    url?: string
    topGeneralTermsUrl?: string
    generalTermsUrl?: string
    /** Formatted cashback, written into the text. */
    cashback: string
}

export const useRetailerTerms = ({ enabled, url, topGeneralTermsUrl, generalTermsUrl, cashback }: Args) => {
    const { supportUrl } = useRouteLoaderData('root') as LoaderData
    // Kept with the addresses it came from, so it never shows for another store
    // or after one of the documents moved
    const key = [topGeneralTermsUrl, url, generalTermsUrl].join(' ')
    const [result, setResult] = useState<{ key: string, text: string } | null>(null)
    const [attempt, setAttempt] = useState(0)

    const text = result?.key === key ? result.text : ''
    const loaded = Boolean(text)

    useEffect(() => {
        // A closed popup forgets its error, so it does not open on it again.
        if (!enabled) setResult((last) => last?.text ? last : null)
        if (!enabled || loaded || !url || !topGeneralTermsUrl || !generalTermsUrl) return

        let cancelled = false
        setResult(null)
        Promise.all([fetchSharedTerms(topGeneralTermsUrl), fetchTerms(url), fetchSharedTerms(generalTermsUrl)])
            .then((parts) => {
                if (!cancelled) setResult({ key, text: parts.join('') })
            })
            .catch((error) => {
                if (cancelled) return
                console.error('Failed to fetch terms', error)
                setResult({ key, text: '' })
            })

        return () => { cancelled = true }
    }, [enabled, loaded, key, url, topGeneralTermsUrl, generalTermsUrl, attempt])

    return {
        /** Empty until all three documents have loaded. */
        terms: useMemo(
            () => text && injectSupportUrl(injectCashback(text, cashback), supportUrl),
            [text, cashback, supportUrl],
        ),
        termsFailed: result?.key === key && !loaded,
        reloadTerms: () => setAttempt((n) => n + 1),
    }
}
