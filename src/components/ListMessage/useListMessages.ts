/**
 * Decides which message, if any, the retailer list shows: it could not load,
 * nothing matches, or its next page could not load. Shared by both home pages.
 */
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { useRetailers } from '../../hooks/useRetailers'
import { FOCUS_FALLBACK_ID } from '../../hooks/useDialogFocus'
import type { ListMessageProps } from './ListMessage'

export const useListMessages = (
    query: ReturnType<typeof useRetailers>,
    /** What to say when the list loads with no retailers. */
    empty: ListMessageProps,
) => {
    const { t } = useTranslation()
    const { data, isLoadingError, isFetchNextPageError, isFetchingNextPage, hasNextPage, refetch, fetchNextPage } = query

    const error = t('retailerLoadError', 'Something went wrong. Please try again.')
    const label = t('tryAgain', 'Try Again')

    let listMessage: ListMessageProps | null = null
    if (isLoadingError) {
        listMessage = {
            text: error,
            retry: {
                label,
                onClick: () => {
                    // The placeholders replace the button, so the focus moves first.
                    document.getElementById(FOCUS_FALLBACK_ID)?.focus({ preventScroll: true })
                    void refetch()
                },
            },
        }
    } else if (data?.pages.every((page) => !page.items.length)) {
        listMessage = empty
    }

    // Stays true while the next page is tried again, until it loads.
    const nextPageFailed = isFetchNextPageError && hasNextPage

    // Once the page loads the button is gone. The focus it had goes to the card
    // it was under, so the next Tab reaches the first new one.
    const lastCard = useRef<HTMLElement | null>(null)
    useEffect(() => {
        if (nextPageFailed) return
        if (document.activeElement === document.body) lastCard.current?.focus({ preventScroll: true })
        lastCard.current = null
    }, [nextPageFailed])

    const retryNextPage = () => {
        const cards = document.querySelectorAll<HTMLElement>('[id^="retailer-card-"], [id^="mobile-retailer-card-"]')
        lastCard.current = cards[cards.length - 1] ?? null
        void fetchNextPage()
    }

    const nextPageMessage: ListMessageProps | null = nextPageFailed
        ? {
            // The text changes on every try, so a second failure is announced too.
            text: isFetchingNextPage ? t('loading', 'Loading...') : error,
            retry: { label, busy: isFetchingNextPage, onClick: retryNextPage },
        }
        : null

    return { listMessage, nextPageMessage }
}
