import { createBrowserRouter } from 'react-router-dom';
import Layout from './layout/Layout';
import { HomeDispatcher, HistoryDispatcher, PendingDispatcher, FaqDispatcher, WhatsThisDispatcher } from './dispatchers';
import ErrorMessage from './components/ErrorMessage/ErrorMessage';
import NotFound from './pages/NotFound/NotFound';
import i18n from 'i18next';
import { loadPlatformNamespace } from './utils/i18n';
import fetchToken from './api/fetchToken';
import checkPortal from './api/checkPortal';
import { DEV_MODE, ENV, STANDALONE, MAINTENANCE_MODE, MOBILE_PORTAL_PLATFORMS, SHOW_TERMS_PLATFORMS, mobilePortalMaxWidth, setCurrencyFormat } from './config';
import { v4 } from 'uuid';
import getUserId from './utils/getUserId';
import { basePlatform, loadStylesheet, normalizePlatform } from './utils/loadStylesheet';
import { selectVariant } from './utils/ABTest/platform-variants';
import { enableSessionCookies } from './api/request';
import { landingRedirect } from './utils/campaignId';
import { clearDeclaredCountry } from './utils/declaredCountry';
import { publicPath } from './utils/publicPath';
import { askKitCountry } from './utils/kitCountry';

// How long the CAB's second verify (with the extension's country) may hold the first render
const REVERIFY_TIMEOUT_MS = 3000

const rootLoader = async () => {
    const params = new URLSearchParams(document.location.search)
    // Standalone mode has no wrapper to put the token on the URL: fetch it here
    const session = STANDALONE ? await checkPortal(params.get('flowId')) : null
    const token = session ? session.token : params.get('token')
    // URL-provided values are kept as a fallback for backward compatibility.
    // The token (verify response) is the newer source of truth and wins when
    // it carries the value.
    const urlExtensionId = params.get('extensionId')
    const urlTheme = params.get('theme')?.toLowerCase()
    const flowId = v4()

    // Dashboard state. The backend owns these — couponsEnabled / isHub from
    // verify, firstTimeUser from cache. Outside prod the dev wrapper may pin a
    // flag by putting an explicit true/false on the URL; anything else falls
    // through to the backend value. The override is prod-gated so a crafted
    // URL cannot flip hub/coupons behaviour for a real user.
    // firstTimeUser / canPairWallet have no verify value — they come from /cache
    // at render time, so the loader only carries an explicit dev override
    // (undefined = none).
    const readOverride = (name: string): boolean | undefined => {
        if (ENV === 'prod') return undefined
        const value = params.get(name)
        return value === 'true' ? true : value === 'false' ? false : undefined
    }

    const readFlag = (name: string, fromBackend?: boolean) => {
        if (ENV !== 'prod') {
            const override = params.get(name)
            if (override === 'true') return true
            if (override === 'false') return false
        }
        return Boolean(fromBackend)
    }

    // If token is provided, use it (works in both dev and prod mode)
    if (token) {
        let res = await fetchToken({ token });
        if (!res || res.status !== 200 || !res.info || !Object.keys(res.info).length) throw Error('There was an error while loading the page')
        // The signed-in check carried the landing page's declared country and
        // the backend has used it: it must not reach an account that signs up
        // later in this tab
        if (STANDALONE && res.info.loginType === 'email') clearDeclaredCountry()
        // CAB: the wrapper's token was issued for the detected country. The
        // country of residence lives in the extension; when it differs, verify
        // again with it, so the asset (first in cryptoSymbols) and
        // isCountryAvailable follow the declared country.
        // kitCountry: what the extension said. 'none' (it answered, no country
        // stored) is the only case where the first Go Shopping declares one;
        // 'unknown' (no answer in time) sends nothing, so a stored country is
        // never overwritten.
        let kitCountry: 'stored' | 'none' | 'unknown' = 'unknown'
        if (res.info.platformType === 'rewards' && res.info.surface === 'extension') {
            const answer = await askKitCountry(res.info.extensionId || urlExtensionId)
            kitCountry = !answer.answered ? 'unknown' : answer.country ? 'stored' : 'none'
            const countryOfResidence = answer.country
            if (countryOfResidence && countryOfResidence !== res.info.countryOfResidence) {
                // The first answer is valid on its own: a failure or a stalled
                // answer here keeps it, the portal still loads (with the
                // detected country's asset)
                res = await fetchToken({ token, countryOfResidence }, false, AbortSignal.timeout(REVERIFY_TIMEOUT_MS)).catch(() => res)
            }
        }
        if (STANDALONE && !MAINTENANCE_MODE && landingRedirect
            && res.info.loginType !== 'email' && res.info.isCountryAvailable !== false) {
            // Router's replace() would keep this page in history on first load.
            // Never resolves, so nothing renders before leaving.
            window.location.replace(landingRedirect)
            return new Promise<never>(() => {})
        }
        const platform = res.info.platform?.toUpperCase() || 'DEFAULT'

        // Resolution order: token (newer) → URL (legacy) → default.
        // terms & autoclaim come from the token only (no URL fallback).
        const theme = res.info.theme?.toLowerCase() || urlTheme || 'light'
        const extensionId = res.info.extensionId || urlExtensionId || null
        const showTerms = res.info.terms !== false || SHOW_TERMS_PLATFORMS.includes(platform)
        const autoclaim = !!res.info.autoclaim
        const noClaim = res.info.claimType === 'noClaim'
        const maxWidth = mobilePortalMaxWidth(platform)
        const useMobilePortal = MOBILE_PORTAL_PLATFORMS.includes(platform) && window.innerWidth <= maxWidth
        // Same number drives the CSS width caps, including the body-portaled modals.
        if (useMobilePortal) document.documentElement.style.setProperty('--mobile-portal-max-w', `${maxWidth}px`)
        // styleAs overrides CSS/icons only — data still comes from real platform.
        // Sanitize: it's interpolated into stylesheet + icon URLs, so restrict
        // to a safe charset (falls back to DEFAULT) to prevent path traversal.
        const stylePlatform = normalizePlatform(params.get('styleAs') || platform)

        loadStylesheet(theme, stylePlatform, useMobilePortal ? 'mobile' : 'desktop')
        setCurrencyFormat(platform)
        // Make sure the platform translation bundle is fetched before we
        // switch to it as the default namespace; missing keys fall back
        // to the base platform, then DEFAULT (see utils/i18n.ts).
        await loadPlatformNamespace(platform, useMobilePortal)

        // Standalone mode is the whole page, not an iframe: name the tab too
        // (the generic Rewards favicon, rewards-logo.png, comes from index.html)
        if (STANDALONE) document.title = i18n.t('title', 'Rewards')

        if (ENV === 'prod') {
            delete res.info.isTester
        } else {
            res.info.isTester = !!res.info.isTester
        }

        const iconsBase = publicPath(useMobilePortal ? `/${stylePlatform}/mobile/icons` : `/${stylePlatform}/icons`)
        const defaultIconsBase = publicPath(useMobilePortal ? `/DEFAULT/mobile/icons` : `/DEFAULT/icons`)
        const baseStylePlatform = basePlatform(stylePlatform)
        const baseIconsBase = baseStylePlatform && publicPath(useMobilePortal ? `/${baseStylePlatform}/mobile/icons` : `/${baseStylePlatform}/icons`)

        const userId = getUserId(res.info.platform)
        const variant = selectVariant(userId, platform)

        // The hub identifies its user by the session cookie, not by a wallet.
        const isHub = readFlag('isHub', res.info.isHub)
        // Standalone has no wrapper either: its sign-in sets the same cookies.
        if (isHub || STANDALONE) enableSessionCookies()
        // The CAB (a rewards platform inside the extension) by the kit's userId.
        const isCab = readFlag('isCab', res.info.platformType === 'rewards' && res.info.surface === 'extension')

        return {
            ...res.info,
            email: session?.email,
            iconsPath: `${iconsBase}/${theme}`,
            defaultIconsPath: `${defaultIconsBase}/${theme}`,
            baseIconsPath: baseIconsBase ? `${baseIconsBase}/${theme}` : undefined,
            userId,
            extensionId,
            showTerms,
            autoclaim,
            noClaim,
            useMobilePortal,
            flowId,
            variant,
            isHub,
            isCab,
            kitCountry,
            couponsEnabled: readFlag('couponsEnabled', res.info.couponsEnabled),
            firstTimeUser: readOverride('firstTimeUser'),
            canPairWallet: readOverride('canPairWallet'),
            hubWalletBalance: readOverride('hubWalletBalance'),
        }
    }

    // Fallback to dev mode parameters if no token provided
    if (DEV_MODE) {
        const theme = urlTheme || 'light'
        const showTerms = params.get('terms')?.toLowerCase() !== 'false' || SHOW_TERMS_PLATFORMS.includes((params.get('platform') || '').toUpperCase())
        const autoclaim = params.get('autoclaim') === 'true'
        const noClaim = params.get('claimType') === 'noClaim'
        const dev = {
            walletAddress: params.get('walletAddress') || null,
            platform: params.get('platform'),
            cryptoSymbols: params.get('cryptoSymbols')?.split(','),
            isCountryAvailable: true,
            claimWithoutSignature: params.get('claimWithoutSignature') === 'true',
            // Mobile Portal — wallet identity normally embedded in the JWT.
            // In dev mode (no token) source them from URL params instead.
            walletName: params.get('walletName') || undefined,
            walletEmoji: params.get('walletEmoji') || undefined,
            bringTou: params.get('bringTou') || undefined,
            privacy: params.get('privacy') || undefined,
            couponsIframeSrc: params.get('couponsIframeSrc') || undefined,
            chromeStoreUrl: params.get('chromeStoreUrl') || undefined,
            supportUrl: params.get('supportUrl') || undefined,
            // The "open in the app" screen: ?appLink= turns it on
            openInApp: params.get('appLink') ? {
                appName: params.get('appName') || 'Wallet',
                appLink: params.get('appLink')!,
                downloadUrl: params.get('downloadUrl') || params.get('appLink')!,
                asksToConfirm: params.get('asksToConfirm') === 'true',
            } : null,
        }
        if (!dev.platform) throw Error('Missing platform')
        const devPlatform = dev.platform.toUpperCase()
        // styleAs=PLATFORM lets you preview a different platform's CSS/icons
        // while still loading data via devPlatform (dev-only, never sent to API).
        // Sanitize before it's interpolated into stylesheet + icon URLs.
        const stylePlatform = normalizePlatform(params.get('styleAs') || devPlatform)
        const maxWidth = mobilePortalMaxWidth(devPlatform)
        const useMobilePortal = MOBILE_PORTAL_PLATFORMS.includes(devPlatform) && window.innerWidth <= maxWidth
        if (useMobilePortal) document.documentElement.style.setProperty('--mobile-portal-max-w', `${maxWidth}px`)
        loadStylesheet(theme, stylePlatform, useMobilePortal ? 'mobile' : 'desktop')
        setCurrencyFormat(devPlatform)
        await loadPlatformNamespace(devPlatform, useMobilePortal)

        const iconsBase = publicPath(useMobilePortal ? `/${stylePlatform}/mobile/icons` : `/${stylePlatform}/icons`)
        const defaultIconsBase = publicPath(useMobilePortal ? `/DEFAULT/mobile/icons` : `/DEFAULT/icons`)
        const baseStylePlatform = basePlatform(stylePlatform)
        const baseIconsBase = baseStylePlatform && publicPath(useMobilePortal ? `/${baseStylePlatform}/mobile/icons` : `/${baseStylePlatform}/icons`)


        const userId = getUserId(dev.platform)
        const variant = selectVariant(userId, dev.platform)

        const isHub = readFlag('isHub')
        if (isHub) enableSessionCookies()
        const isCab = readFlag('isCab', params.get('platformType') === 'rewards' && params.get('surface') === 'extension')

        return {
            ...dev,
            iconsPath: `${iconsBase}/${theme}`,
            defaultIconsPath: `${defaultIconsBase}/${theme}`,
            baseIconsPath: baseIconsBase ? `${baseIconsBase}/${theme}` : undefined,
            userId,
            isTester: false,
            flowId,
            showTerms,
            autoclaim,
            noClaim,
            useMobilePortal,
            extensionId: urlExtensionId,
            variant,
            isHub,
            isCab,
            kitCountry: 'unknown' as const,
            couponsEnabled: readFlag('couponsEnabled'),
            firstTimeUser: readOverride('firstTimeUser'),
            canPairWallet: readOverride('canPairWallet'),
            hubWalletBalance: readOverride('hubWalletBalance'),
        }
    }

    // If no token and not in dev mode, throw error
    throw Error('There was an error while loading the page')
}

const router = createBrowserRouter([
    {
        id: "root",
        path: "/",
        element: <Layout />,
        errorElement: <ErrorMessage />,
        loader: rootLoader,
        shouldRevalidate: () => false,
        children: [
            {
                index: true,
                element: <HomeDispatcher />,
            },
            {
                path: 'history',
                element: <HistoryDispatcher />,
            },
            {
                path: 'pending',
                element: <PendingDispatcher />,
            },
            {
                path: 'faq',
                element: <FaqDispatcher />,
            },
            {
                path: 'whats-this',
                element: <WhatsThisDispatcher />,
            },
            {
                // Under the root, so an unknown path still gets the session,
                // the theme and the layout instead of the bare error screen.
                path: '*',
                element: <NotFound />,
            },
        ],
    },
], {
    // `/` normally; `/<env>` when built with `vite build --base=/<env>/`
    basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/',
});

export default router;