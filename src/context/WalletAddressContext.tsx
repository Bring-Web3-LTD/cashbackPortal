import { createContext, useState, useCallback, ReactNode, useEffect } from 'react';
import { useRouteLoaderData } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import fetchToken from '../api/fetchToken';
import { ENV, STANDALONE } from '../config';
import { loadStylesheet } from '../utils/loadStylesheet';
import type { StylesheetMode } from '../utils/loadStylesheet';

interface WalletContextType {
    isTester: boolean
    walletAddress: string | null;
    setWalletAddress: (address: string | null) => void;
    /** Wallet display name — from the JWT (verify) or dev URL params. */
    walletName?: string;
    /** Wallet emoji asset URL — from the JWT (verify) or dev URL params. */
    walletEmoji?: string;
    /** Coupons iframe URL - refreshed wholesale on every SESSION_UPDATE
     *  verify: absent in the new response means absent here (unlike
     *  walletName/Emoji it does NOT keep the stale value, so the UI can
     *  fall back to its connect placeholder). */
    couponsIframeSrc?: string;
    /** Takes a coupons URL that carries an identity in place of one that does
     *  not; a URL that already carries one is kept. */
    adoptCouponsIframeSrc: (src?: string | null) => void;
    /** CAB only: the userId the extension kit created at install, which
     *  stands in for the wallet. Null until the kit has answered. */
    kitUserId: string | null;
    /** CAB only: the kit did not answer any of the asks, so the extension is
     *  most likely not installed. Cleared if an answer still comes in. */
    kitMissing: boolean;
}

export const WalletContext = createContext<WalletContextType | undefined>(undefined);

// How often, and how long, the portal keeps asking the kit for its userId
// while there is no answer: the content script may attach after the portal
// has already asked.
const KIT_ASK_INTERVAL_MS = 1000
const KIT_ASK_ATTEMPTS = 5

// Only https may reach the coupons <iframe src> - an iframe src is an
// injection sink (a javascript: URL would run in the portal's origin), so
// allowlist the scheme even though the value arrives via the verified JWT.
// Parsed with the URL API so the check matches how the browser will actually
// interpret the string (anything not parseable as an absolute URL is dropped).
const safeIframeSrc = (src?: string | null): string | undefined => {
    if (!src) return undefined
    try {
        return new URL(src).protocol === 'https:' ? src : undefined
    } catch {
        return undefined
    }
}

// The identity rides in the clickId AppCard echoes back on a redemption.
const hasIdentity = (src: string): boolean => new URL(src).searchParams.has('external_id')

export function WalletProvider({
    children,
    initialWalletAddress,
    initIsTester,
    initialWalletName,
    initialWalletEmoji,
    initialCouponsIframeSrc,
    mode = 'desktop',
}: {
    children: ReactNode,
    initialWalletAddress: string | null,
    initIsTester: boolean,
    initialWalletName?: string,
    initialWalletEmoji?: string,
    initialCouponsIframeSrc?: string,
    // Current portal mode — preserved when a SESSION_UPDATE re-themes, so the
    // mobile stylesheet tags aren't stripped by a default 'desktop' call.
    mode?: StylesheetMode,
}) {
    const { isHub, isCab, extensionId } = useRouteLoaderData('root') as LoaderData
    const queryClient = useQueryClient()
    const [walletAddress, setWalletAddress] = useState<string | null>(initialWalletAddress);
    const [kitUserId, setKitUserId] = useState<string | null>(null)
    const [kitMissing, setKitMissing] = useState(false)

    // CAB: the identity lives in the extension. Ask its content script, which
    // runs in this very window, and take the first answer. Outside prod the
    // answer may also come from the host page (the dev wrapper stands in for
    // the kit); in prod the host is whatever page frames the portal, and a
    // userId is verified by nobody, so it may not pick the identity.
    useEffect(() => {
        if (!isCab) return
        const ask = () => window.postMessage({ from: 'bringweb3', action: 'GET_USER_ID', extensionId }, window.location.origin)
        let attempts = 0
        const timer = setInterval(() => {
            if (++attempts >= KIT_ASK_ATTEMPTS) clearInterval(timer)
            ask()
        }, KIT_ASK_INTERVAL_MS)
        ask()
        // One interval after the last ask with no answer: no kit in this page.
        const missingTimer = setTimeout(() => setKitMissing(true), KIT_ASK_INTERVAL_MS * (KIT_ASK_ATTEMPTS + 1))

        const onUserId = (event: MessageEvent) => {
            const fromKit = event.source === window && event.origin === window.location.origin
            const fromDevWrapper = ENV !== 'prod' && event.source === window.parent
            if (!fromKit && !fromDevWrapper) return
            const data = event.data
            if (!data || typeof data !== 'object' || data.to !== 'bringweb3' || data.action !== 'USER_ID') return
            if (typeof data.userId !== 'string' || !data.userId) return
            // First answer wins: the identity never changes for the visit
            clearInterval(timer)
            clearTimeout(missingTimer)
            window.removeEventListener('message', onUserId)
            setKitUserId(data.userId)
            setKitMissing(false)
        }
        window.addEventListener('message', onUserId)
        return () => {
            clearInterval(timer)
            clearTimeout(missingTimer)
            window.removeEventListener('message', onUserId)
        }
    }, [isCab, extensionId])
    const [isTester, setIsTester] = useState(initIsTester)
    // Wallet identity is seeded from the loader (JWT or dev URL params) and
    // refreshed on SESSION_UPDATE whenever the new token carries it, so a
    // wallet switch updates the name/emoji without a full reload.
    const [walletName, setWalletName] = useState<string | undefined>(initialWalletName)
    const [walletEmoji, setWalletEmoji] = useState<string | undefined>(initialWalletEmoji)
    const [couponsIframeSrc, setCouponsIframeSrc] = useState<string | undefined>(() => safeIframeSrc(initialCouponsIframeSrc))
    const adoptCouponsIframeSrc = useCallback((src?: string | null) => {
        const next = safeIframeSrc(src)
        if (!next) return
        setCouponsIframeSrc(current => current && hasIdentity(current) ? current : next)
    }, [])

    useEffect(() => {
        // Standalone mode has no host page, and window.parent is the portal
        // itself, so any script on it could otherwise swap the session
        if (STANDALONE) return
        const handleMessage = async (event: MessageEvent) => {
            // Only the embedding host page may drive the session. When the
            // portal is embedded, the host is `window.parent`; anything else -
            // the nested coupons iframe (its messages arrive with `source` set
            // to that iframe's window), wallet-extension content scripts
            // posting to this window (`source === window`), or any other
            // frame — must not be able to swap the session or re-theme the
            // portal. When the portal runs top-level, `window.parent` is the
            // window itself, so dev/console posts still work.
            if (event.source !== window.parent) return
            const data = event.data
            // Validate message shape before trusting the payload.
            if (!data || typeof data !== 'object') return
            // `SESSION_UPDATE` is the current name; `WALLET_ADDRESS_UPDATE` is
            // kept as a legacy alias so existing partner integrations keep
            // working. Both carry the same `{ token }` payload.
            if (data.action === 'SESSION_UPDATE' || data.action === 'WALLET_ADDRESS_UPDATE') {
                const { token } = data
                if (token) {
                    const res = await fetchToken({ token })
                    setWalletAddress(res.info.walletAddress || null)
                    setIsTester(!!res.info.isTester && ENV !== 'prod')
                    // Only overwrite when the new token actually carries the
                    // field — otherwise keep the value seeded from the loader
                    // (e.g. dev URL params the JWT doesn't echo).
                    if (res.info.walletName) setWalletName(res.info.walletName)
                    if (res.info.walletEmoji) setWalletEmoji(res.info.walletEmoji)
                    // Replace, don't merge: a verify without couponsIframeSrc
                    // (e.g. wallet disconnected) must clear the stale URL.
                    setCouponsIframeSrc(safeIframeSrc(res.info.couponsIframeSrc))
                    if (res.info.theme) {
                        loadStylesheet(res.info.theme.toLowerCase(), res.info.platform || 'DEFAULT', mode)
                    }
                }
                else if (ENV === 'development') {
                    setWalletAddress(data.walletAddress || null)
                }
                // Hub users are told apart by their session cookie, which the
                // balance query key cannot see. Wallet users are keyed by address.
                if (isHub) queryClient.resetQueries({ queryKey: ['balance'] })
            }
        };

        window.addEventListener('message', handleMessage);

        return () => {
            window.removeEventListener('message', handleMessage);
        };
    }, [mode, isHub, queryClient])

    return (
        <WalletContext.Provider value={{ isTester, walletAddress, setWalletAddress, walletName, walletEmoji, couponsIframeSrc, adoptCouponsIframeSrc, kitUserId, kitMissing }}>
            {children}
        </WalletContext.Provider>
    );
}