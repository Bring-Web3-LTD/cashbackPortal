/**
 * Logic hook for the desktop header. Owns the scrolled flag, the overflow
 * menu's open state and its dismissal, the explain modal's state and the
 * action list both surfaces render — so the view is pure UI.
 *
 * Named for the surface because `useHeader` is the mobile header's hook.
 */
import { MouseEvent, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useRouteLoaderData } from 'react-router-dom'
import { useWalletAddress } from '../../hooks/useWalletAddress'
import { buildSupportUrl } from '../../utils/supportUrl'

export interface Action {
    key: string
    label: string
    to?: string
    external?: boolean
    onClick?: () => void
}

export const useHeaderDesktop = () => {
    const { t } = useTranslation()
    const { platform, isHub, iconsPath, supportUrl: supportBase } = useRouteLoaderData('root') as LoaderData
    const { walletAddress, kitUserId } = useWalletAddress()
    const [menuOpen, setMenuOpen] = useState(false)
    const [explainOpen, setExplainOpen] = useState(false)
    const [scrolled, setScrolled] = useState(false)
    const helpRef = useRef<HTMLDivElement>(null)
    const supportUrl = buildSupportUrl(supportBase, platform, walletAddress ?? kitUserId)

    // The fade only belongs there once rows are actually passing underneath.
    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 0)
        onScroll()
        window.addEventListener('scroll', onScroll, { passive: true })
        return () => window.removeEventListener('scroll', onScroll)
    }, [])

    useEffect(() => {
        if (!menuOpen) return
        const onPointerDown = (e: PointerEvent) => {
            if (!helpRef.current?.contains(e.target as Node)) setMenuOpen(false)
        }
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setMenuOpen(false)
        }
        document.addEventListener('pointerdown', onPointerDown)
        document.addEventListener('keydown', onKeyDown)
        return () => {
            document.removeEventListener('pointerdown', onPointerDown)
            document.removeEventListener('keydown', onKeyDown)
        }
    }, [menuOpen])

    const whatsThis: Action = { key: 'whats-this', label: t('whatsThis'), onClick: () => setExplainOpen(true) }
    const needHelp: Action = { key: 'need-help', label: t('needHelp'), to: '/faq' }
    const missingReward: Action = { key: 'missing-reward', label: t('frequentlyAskedQuestion'), to: supportUrl, external: true }

    return {
        isHub,
        // The hub is the generic Rewards site: a logo only from the platform's
        // own folder (never one inherited from its base), else none.
        hubLogoSrc: `${iconsPath}/wallet-logo.png`,
        scrolled,
        // Moves focus by hand instead of following the #hash: the address
        // stays clean, and the router sees no navigation.
        skipToMain: (e: MouseEvent<HTMLAnchorElement>) => {
            e.preventDefault()
            document.getElementById('main-content')?.focus()
        },
        helpRef,
        menuOpen,
        toggleMenu: () => setMenuOpen(open => !open),
        closeMenu: () => setMenuOpen(false),
        explainOpen,
        closeExplain: () => setExplainOpen(false),
        // The bar and the overflow menu carry the same actions in different orders.
        barActions: [needHelp, missingReward, whatsThis],
        menuActions: [whatsThis, needHelp, missingReward],
        labels: {
            title: t('title'),
            moreActions: t('moreActions'),
            skipToMain: t('skipToMain', 'Skip to main content'),
        },
    }
}
