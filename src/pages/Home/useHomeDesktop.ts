/**
 * Logic hook for the desktop home page. Owns the retailers and filters
 * queries, the infinite scroll, the search/category filters, the coupons view
 * switch — so the page view is pure UI.
 *
 * Named for the surface because `useHomePage` is the mobile home's hook.
 */
import { useEffect, useMemo, useState } from 'react'
import { useRouteLoaderData, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useInView } from 'framer-motion'
import { useRetailers } from '../../hooks/useRetailers'
import { useCategories } from './useCategories'
import { useAnalytics } from '../../hooks/useAnalytics'
import { useWalletAddress } from '../../hooks/useWalletAddress'
import { useBalance } from '../../hooks/useBalance'
import { useSkeletonPreview } from '../../hooks/useSkeletonPreview'
import { usePortalView } from '../../hooks/usePortalView'
import { useListMessages } from '../../components/ListMessage/useListMessages'
import { ENV } from '../../config'
import type { PortalView } from '../../components/Dashboard/Dashboard'
import type { StatusModalState } from '../../components/Modals/StatusModal/StatusModal'

export const useHomeDesktop = () => {
    const { t } = useTranslation()
    const { couponsEnabled } = useRouteLoaderData('root') as LoaderData
    const { sendAnalyticsEvent } = useAnalytics()
    const [searchParams] = useSearchParams()
    const { isTester, couponsIframeSrc, adoptCouponsIframeSrc } = useWalletAddress()
    const skeletonPreview = useSkeletonPreview()

    // /cache answers under the resolved identity (session or kit userId), so
    // its coupons URL carries the identity the token's one may lack.
    const balanceCouponsSrc = useBalance().data?.couponsIframeSrc
    useEffect(() => {
        adoptCouponsIframeSrc(balanceCouponsSrc)
    }, [balanceCouponsSrc, couponsIframeSrc, adoptCouponsIframeSrc])

    const [view, setView] = usePortalView()

    const [search, setSearch] = useState<ReactSelectOptionType | null>(null)
    const [category, setCategory] = useState<Category | null>(null)
    const [isDemo, setIsDemo] = useState(false)
    const [testStatus, setTestStatus] = useState<StatusModalState | null>(null)

    // The sentinel only exists in the Cashback view, so it mounts after the
    // first render on a Hub (which opens on Coupons) and remounts on every
    // switch back. useInView subscribes when its ref object changes, not when
    // `.current` does, so the ref is rebuilt from the mounted element.
    const [paginationEl, setPaginationEl] = useState<HTMLDivElement | null>(null)
    const paginationRef = useMemo(() => ({ current: paginationEl }), [paginationEl])
    const isVisible = useInView(paginationRef)

    const { data: categoriesSearch, isLoading: isLoadingCategories } = useCategories()

    const retailersQuery = useRetailers({ category, search })
    const {
        data: retailers,
        fetchNextPage,
        hasNextPage,
        isFetching,
        isFetchingNextPage,
        isLoadingError,
    } = retailersQuery
    const { listMessage, nextPageMessage } = useListMessages(retailersQuery, {
        text: t('searchNoResults'),
        hint: search ? t('searchNoResultsHint') : undefined,
    })

    // After a failure only Try Again asks for the page: the sentinel is still
    // in view, so this would repeat the request without end.
    const nextPageFailed = nextPageMessage !== null
    useEffect(() => {
        if (hasNextPage && !nextPageFailed && !isFetchingNextPage && isVisible) {
            fetchNextPage()
        }
    }, [isVisible, fetchNextPage, isFetchingNextPage, hasNextPage, nextPageFailed])

    /* The document is the scroller - globals.css hides its bar but the page
       still scrolls - so this goes to the top of the page, header included.
       Scrolling <main> into view instead aligned its first child with the
       scrollport top, which is underneath the sticky header: the dashboard
       ended up behind the bar with its last rows showing through the 20px
       fade, and once the dashboard was filtered away the search row landed
       there instead. */
    const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' })

    const retailersList = retailers?.pages.flatMap((page) => page.items) ?? []
    const retailersMetadata = retailers?.pages[retailers.pages.length - 1]

    return {
        isTester,
        isDemo,
        setIsDemo,
        view,
        // The two views differ in height, so the browser would clamp the scroll.
        setView: (next: PortalView) => {
            setView(next)
            scrollToTop()
        },
        showCoupons: Boolean(couponsEnabled && view === 'coupons'),
        // Can arrive late, through /cache: the view shows a skeleton until then.
        couponsIframeSrc,
        // Callback ref for the pagination sentinel.
        paginationRef: setPaginationEl,
        search,
        category,
        changeSearch: (searchTerm: ReactSelectOptionType) => {
            setSearch(searchTerm)
            setCategory(null)
            scrollToTop()
        },
        changeCategory: (cat: Category) => {
            setCategory(cat)
            setSearch(null)
            scrollToTop()
            sendAnalyticsEvent('category_select', {
                category: 'user_action',
                action: 'click',
                details: cat.name
            })
        },
        resetFilters: () => {
            setCategory(null)
            setSearch(null)
            scrollToTop()
            sendAnalyticsEvent("clear_selection", {
                category: "user_action",
                action: "click",
                details: search?.value ?? category?.name,
            })
        },
        retailersList,
        retailersMetadata,
        retailersLoading: (isFetching && !retailers) || skeletonPreview,
        isFetchingNextPage,
        listMessage,
        nextPageMessage,
        // The search row waits on the filters call, not the retailers one: that
        // call is what supplies its options, and it also feeds the chips beside
        // it, so the two resolve together.
        searchLoading: isLoadingCategories || skeletonPreview,
        categories: categoriesSearch?.categories?.items ?? [],
        searchTerms: categoriesSearch?.searchTerms?.items?.map((term) => ({
            value: term,
            label: term,
        })) ?? [],
        // Empty when the list failed: there is no count, and the list says why.
        dealsCount: retailersMetadata
            ? `Showing ${retailersMetadata.totalItems} deals`
            : isLoadingError ? '' : "Searching for deals...",
        // Drives the ?test=status preview, which opens StatusModal in any
        // state without running a claim. Non-production only, like the other
        // tester-facing affordances.
        statusPreview: ENV !== 'prod' && searchParams.get('test') === 'status',
        testStatus,
        setTestStatus,
        labels: {
            couponsTab: t('couponsTab'),
            loading: t('loading'),
        },
    }
}
