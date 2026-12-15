/**
 * Logic hook for the Hub account menu: its open state and dismissal, and the
 * sign-out. Pure UI in AccountMenu.tsx.
 */
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useRouteLoaderData } from 'react-router-dom'
import logOut from '../../api/logOut'
import { DEFAULT_LANDING_URL, STANDALONE } from '../../config'

export const useAccountMenu = () => {
    const { t } = useTranslation()
    const { platform, isHub, email } = useRouteLoaderData('root') as LoaderData
    const [open, setOpen] = useState(false)
    const [busy, setBusy] = useState(false)
    const [failed, setFailed] = useState(false)
    const rootRef = useRef<HTMLDivElement>(null)
    const buttonRef = useRef<HTMLButtonElement>(null)

    useEffect(() => {
        if (!open) return
        const close = () => setOpen(false)
        const onPointerDown = (e: PointerEvent) => {
            if (!rootRef.current?.contains(e.target as Node)) close()
        }
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return
            close()
            buttonRef.current?.focus()
        }
        document.addEventListener('pointerdown', onPointerDown)
        document.addEventListener('keydown', onKeyDown)
        // A click inside the coupons iframe reaches this page only as a blur
        window.addEventListener('blur', close)
        return () => {
            document.removeEventListener('pointerdown', onPointerDown)
            document.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('blur', close)
        }
    }, [open])

    const signOut = async () => {
        setBusy(true)
        setFailed(false)
        try {
            await logOut(platform)
        } catch {
            // Still signed in: say so instead of leaving the page
            setFailed(true)
            setBusy(false)
            return
        }
        // Back may restore this page from memory, with the balance still on it
        window.addEventListener('pageshow', (e) => { if (e.persisted) window.location.reload() })
        // The Hub's entrance: its landing page, or the sign-in screen without one
        if (DEFAULT_LANDING_URL) window.location.replace(DEFAULT_LANDING_URL)
        else window.location.reload()
    }

    return {
        // Only a standalone Hub has an email session to show and to end
        visible: STANDALONE && Boolean(isHub),
        rootRef,
        buttonRef,
        open,
        toggle: () => { setFailed(false); setOpen(value => !value) },
        close: () => setOpen(false),
        email,
        signOut,
        busy,
        labels: {
            account: t('account', 'Account'),
            logOut: t('logOut', 'Log out'),
            error: failed ? t('signInErrorGeneric', 'Something went wrong. Please try again.') : '',
        },
    }
}
