/** Logic hook for BalanceError: the texts, the retry, and where focus goes after it. */
import { useLayoutEffect, useRef } from 'react'
import { useIsFetching, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { FOCUS_FALLBACK_ID } from '../../hooks/useDialogFocus'

export const useBalanceError = () => {
    const { t } = useTranslation()
    // Not useBalance: a new reader of a failed query loads it again when it
    // mounts, so showing the error would start another round by itself.
    const queryClient = useQueryClient()
    const busy = useIsFetching({ queryKey: ['balance'], type: 'active' }) > 0
    const retryRef = useRef<HTMLButtonElement>(null)

    // The button leaves the page once the balance loads. If it holds the focus,
    // hand it to the dialog around it, or else to the page area.
    useLayoutEffect(() => {
        const button = retryRef.current
        const target = button?.closest<HTMLElement>('[role="dialog"]') ?? document.getElementById(FOCUS_FALLBACK_ID)
        return () => {
            if (button && document.activeElement === button) target?.focus({ preventScroll: true })
        }
    }, [])

    return {
        retryRef,
        busy,
        retry: () => { queryClient.refetchQueries({ queryKey: ['balance'], type: 'active' }, { cancelRefetch: false }) },
        labels: {
            error: t('retailerLoadError', 'Something went wrong. Please try again.'),
            tryAgain: t('tryAgain', 'Try Again'),
        },
    }
}
