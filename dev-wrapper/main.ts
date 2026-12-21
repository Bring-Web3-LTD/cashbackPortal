/// <reference types="vite/client" />

import { createMockWallet, type MockWallet } from './mockWallet'
import { createNightlyWallet } from './nightlyWallet'
import { createSolflareWallet } from './solflareWallet'
import { createYoroiWallet } from './yoroiWallet'
import { createGeroWallet } from './geroWallet'
import { createCasperWallet } from './casperWallet'
import { createEckoWallet } from './eckoWallet'
import { createReadyWallet } from './readyWallet'
import { createPortalBridge, type LogKind } from './portalBridge'
import { mountVisualDiffOverlay } from './visualDiffOverlay'

// The visual-diff overlay is an authoring aid for pixel-comparing the page
// against a design. It's included in the hosted build too: the URL/file/drag
// loaders are pure client-side, and the Figma loader works either via the
// dev-only `/__figma-image` proxy (local, using the server FIGMA_TOKEN) or by
// a Figma token pasted into the overlay (which stays in the browser). No
// secret is ever baked into the build. VITE_VISUAL_DIFF controls whether it
// starts expanded (1/true).
mountVisualDiffOverlay({
    startExpanded: import.meta.env.VITE_VISUAL_DIFF === '1' || import.meta.env.VITE_VISUAL_DIFF === 'true',
})

type Theme = 'light' | 'dark'

interface PortalApiResponse {
    /** New field. Use this. */
    portalUrl?: string
    /** Legacy field, kept by the API for backward compat. Ignored here. */
    iframeUrl?: string
    token: string
}

const env = import.meta.env

// Shared/default API config. Used as a fallback when a provider-specific
// override isn't set.
const API_BASE = env.VITE_PORTAL_API as string | undefined
const API_KEY = env.VITE_PORTAL_API_KEY as string | undefined

// Per-provider API config keyed by the wallet-provider id (the values of the
// "Wallet provider" <select>). Each platform/partner has its own API key (and
// optionally its own API URL). Anything left unset falls back to the shared
// VITE_PORTAL_API / VITE_PORTAL_API_KEY above.
const PROVIDER_API: Record<string, { url?: string; key?: string }> = {
    mock: { url: env.VITE_PORTAL_API_MOCK, key: env.VITE_PORTAL_API_KEY_MOCK },
    nightly: { url: env.VITE_PORTAL_API_NIGHTLY, key: env.VITE_PORTAL_API_KEY_NIGHTLY },
    solflare: { url: env.VITE_PORTAL_API_SOLFLARE, key: env.VITE_PORTAL_API_KEY_SOLFLARE },
    yoroi: { url: env.VITE_PORTAL_API_YOROI, key: env.VITE_PORTAL_API_KEY_YOROI },
    gero: { url: env.VITE_PORTAL_API_GERO, key: env.VITE_PORTAL_API_KEY_GERO },
    casper: { url: env.VITE_PORTAL_API_CASPER, key: env.VITE_PORTAL_API_KEY_CASPER },
    ecko: { url: env.VITE_PORTAL_API_ECKO, key: env.VITE_PORTAL_API_KEY_ECKO },
    ready: { url: env.VITE_PORTAL_API_READY, key: env.VITE_PORTAL_API_KEY_READY },
    // SolflareRewards portal key (platform 13, SOLFLAREREWARDS theme, claimType noClaim) — the
    // in-repo stand-in for the standalone portal on rewrds.xyz.
    solflareRewards: { url: env.VITE_PORTAL_API_SOLFLAREREWARDS, key: env.VITE_PORTAL_API_KEY_SOLFLAREREWARDS },
    // EckoRewards key (platform 14): the CAB, no wallet. The wrapper plays the kit.
    eckoRewards: { url: env.VITE_PORTAL_API_ECKOREWARDS, key: env.VITE_PORTAL_API_KEY_ECKOREWARDS },
    // KuCoin portal key (platform 15, KUCOIN theme, USDC on Solana, manual claim)
    kucoin: { url: env.VITE_PORTAL_API_KUCOIN, key: env.VITE_PORTAL_API_KEY_KUCOIN },
}

// The API URL has the shape `https://host/<stage>/v1/extension/check/portal`.
// The `<stage>` segment is fixed at build time and is shown read-only in the UI
// for information only.
const stageOf = (url?: string): string => {
    if (!url) return ''
    try {
        return new URL(url).pathname.split('/').filter(Boolean)[0] ?? ''
    } catch {
        return ''
    }
}

const defaultStage = stageOf(API_BASE)

const apiStage = defaultStage
// envName (localStorage): check/portal stage for all providers, forwarded as ?envName=
const ENV_NAME_RE = /^[\w-]+$/
let envName = localStorage.getItem('envName') || ''
if (!ENV_NAME_RE.test(envName)) envName = ''
// Resolved against the currently selected wallet provider at call time.
const getProviderApiUrl = (): string | undefined => PROVIDER_API[activeProvider]?.url || API_BASE
const getApiUrl = (): string | undefined => envName
    ? `https://api.bringweb3.io/${envName}/v1/extension/check/portal`
    : getProviderApiUrl()
const getApiKey = (): string | undefined => PROVIDER_API[activeProvider]?.key || API_KEY

const DEFAULT_EXT_ID = (env.VITE_PORTAL_EXTENSION_ID as string | undefined) ?? ''
const LOCAL_PORTAL_URL = (env.VITE_PORTAL_LOCAL_URL as string | undefined) ?? ''
const DEFAULT_WALLET = (env.VITE_PORTAL_WALLET as string | undefined) ?? ''
// CAB: the userId the wrapper hands the portal in place of the extension kit.
const CAB_USER_ID = ((env.VITE_PORTAL_CAB_USER_ID as string | undefined) ?? '').trim() || 'dev-kit-user-0001'
// Email the SolflareRewards provider signs in with when the field is left empty.
const DEFAULT_EMAIL = ((env.VITE_PORTAL_EMAIL as string | undefined) ?? '').trim()
const DEFAULT_THEME = ((env.VITE_PORTAL_THEME as string | undefined) ?? '').trim().toLowerCase()
const DEFAULT_VIEW_MODE = ((env.VITE_PORTAL_VIEW_MODE as string | undefined) ?? '').trim().toLowerCase()

const $ = <T extends HTMLElement>(id: string) => {
    const el = document.getElementById(id)
    if (!el) throw new Error(`Missing element: #${id}`)
    return el as T
}

const themeEl = $<HTMLSelectElement>('theme')
const walletEl = $<HTMLInputElement>('wallet')
const walletLabelEl = $<HTMLSpanElement>('walletLabel')
const extensionEl = $<HTMLInputElement>('extensionId')
const walletNameEl = $<HTMLInputElement>('walletName')
const walletEmojiEl = $<HTMLInputElement>('walletEmoji')
const apiStageInfoEl = $<HTMLInputElement>('apiStageInfo')
const envNameErrorEl = $<HTMLElement>('envNameError')
// Empty msg clears: red border via aria-invalid, text under the field
const setEnvNameError = (msg: string) => {
    apiStageInfoEl.setAttribute('aria-invalid', String(!!msg))
    envNameErrorEl.textContent = msg
}
const refreshBtn = $<HTMLButtonElement>('refresh')
const iframeEl = $<HTMLIFrameElement>('portal')
const frameEl = $<HTMLElement>('frame')
const viewModeEl = $<HTMLSelectElement>('viewMode')
const styleAsEl = $<HTMLSelectElement>('styleAs')
const lastUrlEl = $<HTMLTextAreaElement>('lastUrl')
const lastTokenRawEl = $<HTMLTextAreaElement>('lastTokenRaw')
const lastTokenDecodedEl = $<HTMLDivElement>('lastTokenDecoded')
const statusEl = $<HTMLParagraphElement>('status')

const START_CONNECTED_KEY = 'bring-dev-wrapper:start-connected'
const startConnected = localStorage.getItem(START_CONNECTED_KEY) === '1'

extensionEl.value = DEFAULT_EXT_ID
// Wallet starts empty; if "Start connected" is on and the provider is mock, we
// pre-fill the default address below (once the active provider is known) so the
// first bootstrap logs the portal in.
walletEl.value = ''
themeEl.value = DEFAULT_THEME === 'dark' || DEFAULT_THEME === 'light' ? DEFAULT_THEME : ''
apiStageInfoEl.value = envName
apiStageInfoEl.placeholder = apiStage || '(default)'

const layoutEl = $<HTMLElement>('layout')
const toggleBtn = $<HTMLButtonElement>('toggleSidebar')
const SIDEBAR_KEY = 'bring-dev-wrapper:sidebar-collapsed'
if (localStorage.getItem(SIDEBAR_KEY) === '1') layoutEl.classList.add('collapsed')
toggleBtn.addEventListener('click', () => {
    const collapsed = layoutEl.classList.toggle('collapsed')
    localStorage.setItem(SIDEBAR_KEY, collapsed ? '1' : '0')
})

// View-mode switcher: Desktop (full width), Mobile (constrained iframe width
// so the portal's `window.innerWidth <= MOBILE_PORTAL_MAX_WIDTH` check fires
// and renders the mobile portal), or Responsive (exact user-set px dimensions).
// The portal only reads innerWidth at bootstrap, so changing modes reloads the
// iframe.
const VIEW_MODE_KEY = 'bring-dev-wrapper:view-mode'
const RESPONSIVE_SIZE_KEY = 'bring-dev-wrapper:responsive-size'
const responsiveWidthEl = $<HTMLInputElement>('responsiveWidth')
const responsiveHeightEl = $<HTMLInputElement>('responsiveHeight')

const savedSize = (() => {
    try {
        const parsed = JSON.parse(localStorage.getItem(RESPONSIVE_SIZE_KEY) || '')
        if (Number.isFinite(parsed?.w) && Number.isFinite(parsed?.h)) return parsed as { w: number; h: number }
    } catch { /* fall through to defaults */ }
    return { w: 1024, h: 768 }
})()
responsiveWidthEl.value = String(savedSize.w)
responsiveHeightEl.value = String(savedSize.h)

const applyResponsiveSize = () => {
    frameEl.style.setProperty('--responsive-w', `${savedSize.w}px`)
    frameEl.style.setProperty('--responsive-h', `${savedSize.h}px`)
}
applyResponsiveSize()

// Device presets (CSS viewport sizes, portrait) for the Mobile/Responsive
// modes, mirroring browser devtools device emulation. In Mobile mode a preset
// sizes the stage to the exact device viewport; in Responsive mode it drives
// the width/height inputs, so drag-resize and manual edits still work (and
// drop the selection back to "Custom"). Orientation is a separate flag so
// rotate survives switching devices.
type DevicePlatform = 'ios' | 'android'
const DEVICES: { key: string; label: string; w: number; h: number; group: string; platform: DevicePlatform }[] = [
    { key: 'iphone-se', label: 'iPhone SE', w: 375, h: 667, group: 'Phones', platform: 'ios' },
    { key: 'iphone-14', label: 'iPhone 14', w: 390, h: 844, group: 'Phones', platform: 'ios' },
    { key: 'iphone-16', label: 'iPhone 15 / 16', w: 393, h: 852, group: 'Phones', platform: 'ios' },
    { key: 'iphone-17', label: 'iPhone 17', w: 402, h: 874, group: 'Phones', platform: 'ios' },
    { key: 'iphone-17-pro-max', label: 'iPhone 17 Pro Max', w: 440, h: 956, group: 'Phones', platform: 'ios' },
    { key: 'pixel-7', label: 'Pixel 7', w: 412, h: 915, group: 'Phones', platform: 'android' },
    { key: 'galaxy-s8-plus', label: 'Galaxy S8+', w: 360, h: 740, group: 'Phones', platform: 'android' },
    { key: 'galaxy-s20-ultra', label: 'Galaxy S20 Ultra', w: 412, h: 915, group: 'Phones', platform: 'android' },
    { key: 'galaxy-z-fold', label: 'Galaxy Z Fold (folded)', w: 344, h: 882, group: 'Phones', platform: 'android' },
    { key: 'ipad-mini', label: 'iPad Mini', w: 768, h: 1024, group: 'Tablets', platform: 'ios' },
    { key: 'ipad-air', label: 'iPad Air', w: 820, h: 1180, group: 'Tablets', platform: 'ios' },
    { key: 'ipad-pro-11', label: 'iPad Pro 11″', w: 834, h: 1194, group: 'Tablets', platform: 'ios' },
    { key: 'ipad-pro-129', label: 'iPad Pro 12.9″', w: 1024, h: 1366, group: 'Tablets', platform: 'ios' },
]
const DEVICE_KEY = 'bring-dev-wrapper:device'
const DEVICE_LANDSCAPE_KEY = 'bring-dev-wrapper:device-landscape'
const deviceEl = $<HTMLSelectElement>('devicePreset')
const rotateBtn = $<HTMLButtonElement>('rotateDevice')

{
    const custom = document.createElement('option')
    custom.value = ''
    custom.textContent = 'Custom / default'
    deviceEl.append(custom)
    const groups = new Map<string, HTMLOptGroupElement>()
    for (const device of DEVICES) {
        let group = groups.get(device.group)
        if (!group) {
            group = document.createElement('optgroup')
            group.label = device.group
            groups.set(device.group, group)
            deviceEl.append(group)
        }
        const option = document.createElement('option')
        option.value = device.key
        option.textContent = `${device.label} (${device.w}×${device.h})`
        group.append(option)
    }
}

let deviceLandscape = localStorage.getItem(DEVICE_LANDSCAPE_KEY) === '1'
const savedDevice = localStorage.getItem(DEVICE_KEY) || ''
deviceEl.value = DEVICES.some(d => d.key === savedDevice) ? savedDevice : ''

const applyDevice = (mode: string) => {
    // Toolbar controls stay visible in every mode and gray out when inactive,
    // so the header doesn't reflow as the mode changes.
    const framed = mode === 'mobile' || mode === 'responsive'
    deviceEl.disabled = !framed
    const device = DEVICES.find(d => d.key === deviceEl.value)
    // In Mobile mode with no device there's nothing to rotate (fixed 360px
    // column); in Responsive mode rotate always works (swaps custom size too).
    rotateBtn.disabled = !framed || (!device && mode === 'mobile')
    frameEl.classList.toggle('has-device', Boolean(device) && mode === 'mobile')
    if (!device) return
    const w = deviceLandscape ? device.h : device.w
    const h = deviceLandscape ? device.w : device.h
    if (mode === 'mobile') {
        frameEl.style.setProperty('--device-w', `${w}px`)
        frameEl.style.setProperty('--device-h', `${h}px`)
    } else if (mode === 'responsive') {
        savedSize.w = w
        savedSize.h = h
        responsiveWidthEl.value = String(w)
        responsiveHeightEl.value = String(h)
        applyResponsiveSize()
        localStorage.setItem(RESPONSIVE_SIZE_KEY, JSON.stringify(savedSize))
    }
}

// Platform hint sent in the check/portal body so the backend can bake the
// coupon partner's `platform` param into couponsIframeSrc (explicit platform
// instead of UA sniffing, which sees the desktop browser). Derived from the
// device preset; plain Mobile mode defaults to ios, Desktop/custom-Responsive
// send nothing. Harmlessly ignored until the backend supports the field.
const getDevicePlatform = (): DevicePlatform | undefined => {
    const device = DEVICES.find(d => d.key === deviceEl.value)
    if (viewModeEl.value === 'mobile') return device?.platform ?? 'ios'
    if (viewModeEl.value === 'responsive') return device?.platform
    return undefined
}

// Manual size edits / drag-resize mean the size no longer matches the preset.
const clearDeviceSelection = () => {
    if (!deviceEl.value) return
    deviceEl.value = ''
    localStorage.setItem(DEVICE_KEY, '')
    applyDevice(viewModeEl.value)
}

deviceEl.addEventListener('change', () => {
    // Drop focus once picked, so the toolbar doesn't keep a focus ring and
    // stray arrow keys can't re-trigger a device change.
    deviceEl.blur()
    localStorage.setItem(DEVICE_KEY, deviceEl.value)
    applyDevice(viewModeEl.value)
    // Re-bootstrap so the portal re-evaluates useMobilePortal at the new width.
    void refresh()
})

rotateBtn.addEventListener('click', () => {
    if (!deviceEl.value && viewModeEl.value === 'responsive') {
        // Custom size: rotate just swaps the current width/height.
        ;[savedSize.w, savedSize.h] = [savedSize.h, savedSize.w]
        responsiveWidthEl.value = String(savedSize.w)
        responsiveHeightEl.value = String(savedSize.h)
        applyResponsiveSize()
        localStorage.setItem(RESPONSIVE_SIZE_KEY, JSON.stringify(savedSize))
    } else {
        deviceLandscape = !deviceLandscape
        localStorage.setItem(DEVICE_LANDSCAPE_KEY, deviceLandscape ? '1' : '0')
        applyDevice(viewModeEl.value)
    }
    void refresh()
})

// Portal backdrop: what shows under the portal iframe, visible wherever the
// portal page is transparent — a flat colour or an image (both persisted);
// the image wins while loaded and switched on. The wrapper
// surround around the stage keeps a fixed grey+hatch (see .frame in
// style.css); the ▣/⛶ scope button extends the colour/image from the stage
// to the full wrapper instead. ↺ removes colour and image together.
// (PAGE_BG_KEY predates this control — same storage key as when it lived in
// the visual-diff panel, so an already-picked colour carries over.)
const PAGE_BG_KEY = 'bring.visualDiff.pageBg'
const PAGE_BG_DEFAULT = '#0f0f1a'
const pageBgColorEl = $<HTMLInputElement>('pageBgColor')
const pageBgResetBtn = $<HTMLButtonElement>('pageBgReset')
const pageBgImageBtn = $<HTMLButtonElement>('pageBgImage')
const pageBgImageScopeBtn = $<HTMLButtonElement>('pageBgImageScope')
const pageBgImageFileEl = $<HTMLInputElement>('pageBgImageFile')
// Declared here (not at the drag-resize code) because applyPageBg paints the
// stage-scoped backdrop image onto it at module init.
const frameStageEl = $<HTMLDivElement>('frameStage')

// Backdrop image (e.g. a partner-site screenshot behind a transparent
// portal). Click = file picker when none is loaded, or toggle the loaded
// image off/on (the colour shows while off); Shift+click = paste from the
// clipboard (image data or a copied URL); Alt+click = type/paste a URL;
// Ctrl+click = clear/forget the image. Paste is scoped to the button — a
// page-wide Ctrl+V is already claimed by the visual-diff overlay. The image
// persists across reloads in IndexedDB — localStorage can't hold a
// screenshot-sized blob. Remote URLs are stored as plain strings; the
// off/on and scope choices persist in localStorage.
const PAGE_BG_SCOPE_KEY = 'bring-dev-wrapper:page-bg-scope'
const PAGE_BG_IMAGE_ON_KEY = 'bring-dev-wrapper:page-bg-image-on'
let pageBgScope: 'frame' | 'stage' =
    localStorage.getItem(PAGE_BG_SCOPE_KEY) === 'frame' ? 'frame' : 'stage'
let pageBgImageUrl: string | null = null
let pageBgImageOn = localStorage.getItem(PAGE_BG_IMAGE_ON_KEY) !== '0'
const saveImageOn = () => localStorage.setItem(PAGE_BG_IMAGE_ON_KEY, pageBgImageOn ? '1' : '0')

// Tiny key-value IndexedDB store for the image. All operations are
// best-effort: if IDB is unavailable the image simply doesn't survive a
// reload, everything else keeps working.
// One lazily-opened connection, reused for every operation - a fresh open()
// per call would pile up connections that are never closed.
let bgDbPromise: Promise<IDBDatabase> | null = null
const openBgDb = () => bgDbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('bring-dev-wrapper', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('pageBgImage')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
})
const idbDone = <T>(req: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
})
const bgImageStore = async (mode: IDBTransactionMode) =>
    (await openBgDb()).transaction('pageBgImage', mode).objectStore('pageBgImage')
const persistBgImage = async (value: Blob | string) => {
    try { await idbDone((await bgImageStore('readwrite')).put(value, 'image')) } catch { /* best-effort */ }
}
const deletePersistedBgImage = async () => {
    try { await idbDone((await bgImageStore('readwrite')).delete('image')) } catch { /* best-effort */ }
}
const restoreBgImage = async () => {
    try {
        const stored = await idbDone<Blob | string | undefined>((await bgImageStore('readonly')).get('image'))
        if (!stored) return
        pageBgImageUrl = typeof stored === 'string' ? stored : URL.createObjectURL(stored)
        applyPageBg()
    } catch { /* best-effort */ }
}

// Drop the in-memory image (revoking a blob's object URL; remote URLs from
// the Shift/Alt+click paths have nothing to revoke).
const revokeBgImageUrl = () => {
    if (!pageBgImageUrl) return
    if (pageBgImageUrl.startsWith('blob:')) URL.revokeObjectURL(pageBgImageUrl)
    pageBgImageUrl = null
}
// User-facing clear (Ctrl+click / ↺): forget the image everywhere.
const clearPageBgImage = () => {
    revokeBgImageUrl()
    void deletePersistedBgImage()
}
// `source` is what gets persisted: the image Blob itself, or the remote URL.
const setPageBgImage = (url: string, source: Blob | string) => {
    revokeBgImageUrl()
    pageBgImageUrl = url
    pageBgImageOn = true
    saveImageOn()
    void persistBgImage(source)
    applyPageBg()
}
// Async Clipboard API (needs clipboard-read permission): prefer image data,
// fall back to a copied http(s) URL used directly as the background source.
const pasteBgFromClipboard = async () => {
    if (!navigator.clipboard?.read) {
        setStatus('Clipboard API unavailable — use Alt+click to enter a URL', true)
        return
    }
    try {
        for (const item of await navigator.clipboard.read()) {
            const type = item.types.find(t => t.startsWith('image/'))
            if (!type) continue
            const blob = await item.getType(type)
            setPageBgImage(URL.createObjectURL(blob), blob)
            setStatus('Backdrop image pasted from clipboard')
            return
        }
        const text = (await navigator.clipboard.readText().catch(() => '')).trim()
        if (/^https?:\/\//.test(text)) {
            setPageBgImage(text, text)
            setStatus('Backdrop image set from copied URL')
            return
        }
        setStatus('Clipboard has no image or URL', true)
    } catch (err) {
        setStatus(`Paste failed: ${err instanceof Error ? err.message : String(err)}`, true)
    }
}

let pageBgColor: string | null = (() => {
    try {
        const parsed = JSON.parse(localStorage.getItem(PAGE_BG_KEY) || '') as { color?: string }
        if (typeof parsed.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.color)) return parsed.color
    } catch { /* nothing stored / corrupt — use the default */ }
    return null
})()
const savePageBgColor = () => {
    if (pageBgColor) localStorage.setItem(PAGE_BG_KEY, JSON.stringify({ color: pageBgColor }))
    else localStorage.removeItem(PAGE_BG_KEY)
}
// `live` paints a not-yet-committed picker value while the colour wheel is
// open. The fill goes on the scoped target as an inline style (overriding
// the stylesheet grey+hatch when the scope is the full wrapper); the other
// element keeps its stylesheet look.
const applyPageBg = (live?: string) => {
    const imageShown = Boolean(pageBgImageUrl) && pageBgImageOn
    pageBgColorEl.value = live ?? pageBgColor ?? PAGE_BG_DEFAULT
    pageBgImageBtn.classList.toggle('active', imageShown)
    pageBgImageScopeBtn.textContent = pageBgScope === 'stage' ? '▣' : '⛶'
    pageBgImageScopeBtn.title = pageBgScope === 'stage'
        ? 'Backdrop colour/image covers the portal stage only — click for full wrapper'
        : 'Backdrop colour/image covers the full wrapper — click for portal stage only'
    frameEl.style.background = ''
    frameStageEl.style.background = ''
    // While the colour picker is open, preview the colour even over an image.
    // JSON.stringify escapes quotes/backslashes an Alt+click-typed URL could
    // contain, which would otherwise invalidate the whole declaration.
    const fill = live
        ?? (imageShown ? `url(${JSON.stringify(pageBgImageUrl)}) top center / cover no-repeat` : pageBgColor)
    if (!fill) return
    const target = pageBgScope === 'frame' ? frameEl : frameStageEl
    target.style.background = fill
}
// Repaint live while the picker is open; persist only on commit, so dragging
// through the colour wheel doesn't write on every frame.
pageBgColorEl.addEventListener('input', () => applyPageBg(pageBgColorEl.value))
pageBgColorEl.addEventListener('change', () => {
    // Committing a colour is an explicit "show the colour": switch a loaded
    // image off (it stays loaded — click 🖼 to bring it back).
    pageBgImageOn = false
    saveImageOn()
    pageBgColor = pageBgColorEl.value
    savePageBgColor()
    applyPageBg()
})
// Dismissing the colour picker without picking: repaint the current state
// (restores an image the live preview painted over).
pageBgColorEl.addEventListener('cancel', () => applyPageBg())
pageBgResetBtn.addEventListener('click', () => {
    clearPageBgImage()
    pageBgColor = null
    savePageBgColor()
    applyPageBg()
})
pageBgImageBtn.addEventListener('click', (e) => {
    if (e.ctrlKey) {
        clearPageBgImage()
        applyPageBg()
        return
    }
    if (e.shiftKey) {
        void pasteBgFromClipboard()
        return
    }
    if (e.altKey) {
        const url = prompt('Backdrop image URL:')?.trim()
        if (url) setPageBgImage(url, url)
        return
    }
    // A loaded image toggles off/on (colour shows while off); with none
    // loaded, plain click opens the file picker.
    if (pageBgImageUrl) {
        pageBgImageOn = !pageBgImageOn
        saveImageOn()
        applyPageBg()
        return
    }
    pageBgImageFileEl.click()
})
pageBgImageScopeBtn.addEventListener('click', () => {
    pageBgScope = pageBgScope === 'stage' ? 'frame' : 'stage'
    localStorage.setItem(PAGE_BG_SCOPE_KEY, pageBgScope)
    applyPageBg()
})
pageBgImageFileEl.addEventListener('change', () => {
    const file = pageBgImageFileEl.files?.[0]
    if (!file) return
    setPageBgImage(URL.createObjectURL(file), file)
    // Reset the input so picking the same file again still fires `change`.
    pageBgImageFileEl.value = ''
})
applyPageBg()
// Async: repaints with the persisted image once (if) it loads from IndexedDB.
void restoreBgImage()

const applyViewMode = (mode: string) => {
    frameEl.classList.toggle('mobile', mode === 'mobile')
    frameEl.classList.toggle('responsive', mode === 'responsive')
    responsiveWidthEl.disabled = mode !== 'responsive'
    responsiveHeightEl.disabled = mode !== 'responsive'
    // In Desktop the stage covers the whole frame, so the stage-vs-full-
    // wrapper backdrop scope makes no visible difference — gray it out.
    pageBgImageScopeBtn.disabled = mode !== 'mobile' && mode !== 'responsive'
    applyDevice(mode)
}
const savedViewMode = localStorage.getItem(VIEW_MODE_KEY)
    || (['desktop', 'mobile', 'responsive'].includes(DEFAULT_VIEW_MODE) ? DEFAULT_VIEW_MODE : 'desktop')
viewModeEl.value = savedViewMode
applyViewMode(savedViewMode)
viewModeEl.addEventListener('change', () => {
    // Drop focus once picked (see the device select above).
    viewModeEl.blur()
    const mode = viewModeEl.value
    localStorage.setItem(VIEW_MODE_KEY, mode)
    applyViewMode(mode)
    // Re-bootstrap so the portal re-evaluates useMobilePortal at the new width.
    void refresh()
})

const clampSize = (el: HTMLInputElement, fallback: number) => {
    const min = Number(el.min)
    const max = Number(el.max)
    const value = Number(el.value)
    if (!Number.isFinite(value) || el.value.trim() === '') return fallback
    return Math.min(max, Math.max(min, Math.round(value)))
}
// Resize the stage live while typing; re-bootstrap only on commit (blur/Enter)
// since the portal reads innerWidth once at bootstrap.
const onSizeInput = () => {
    savedSize.w = clampSize(responsiveWidthEl, savedSize.w)
    savedSize.h = clampSize(responsiveHeightEl, savedSize.h)
    applyResponsiveSize()
}
const onSizeCommit = () => {
    onSizeInput()
    responsiveWidthEl.value = String(savedSize.w)
    responsiveHeightEl.value = String(savedSize.h)
    localStorage.setItem(RESPONSIVE_SIZE_KEY, JSON.stringify(savedSize))
    clearDeviceSelection()
    void refresh()
}
for (const el of [responsiveWidthEl, responsiveHeightEl]) {
    el.addEventListener('input', onSizeInput)
    el.addEventListener('change', onSizeCommit)
}

// Drag-resize: east/west/south edges and the SE/SW corners of the responsive
// stage.
// Sizes are computed from the cursor position against the stage rect (not
// deltas) so the dragged edge tracks the cursor even though the stage is
// centered and shifts as it grows.
const clampNum = (value: number, el: HTMLInputElement) =>
    Math.min(Number(el.max), Math.max(Number(el.min), Math.round(value)))
const setupResizeHandle = (id: string, axes: { x?: 'e' | 'w'; y?: boolean }) => {
    const handle = $<HTMLDivElement>(id)
    handle.addEventListener('pointerdown', (e) => {
        e.preventDefault()
        handle.setPointerCapture(e.pointerId)
        frameEl.classList.add('resizing')
        const startW = savedSize.w
        const startH = savedSize.h
        const onMove = (ev: PointerEvent) => {
            const rect = frameStageEl.getBoundingClientRect()
            // The stage is centered, so a west drag mirrors the east math:
            // width is measured from the cursor to the opposite edge.
            if (axes.x === 'e') savedSize.w = clampNum(ev.clientX - rect.left, responsiveWidthEl)
            if (axes.x === 'w') savedSize.w = clampNum(rect.right - ev.clientX, responsiveWidthEl)
            if (axes.y) savedSize.h = clampNum(ev.clientY - rect.top, responsiveHeightEl)
            applyResponsiveSize()
            responsiveWidthEl.value = String(savedSize.w)
            responsiveHeightEl.value = String(savedSize.h)
        }
        const onUp = () => {
            handle.removeEventListener('pointermove', onMove)
            frameEl.classList.remove('resizing')
            if (savedSize.w === startW && savedSize.h === startH) return
            localStorage.setItem(RESPONSIVE_SIZE_KEY, JSON.stringify(savedSize))
            clearDeviceSelection()
            // Re-bootstrap at the final size (portal reads innerWidth once).
            void refresh()
        }
        handle.addEventListener('pointermove', onMove)
        handle.addEventListener('pointerup', onUp, { once: true })
        handle.addEventListener('pointercancel', onUp, { once: true })
    })
}
setupResizeHandle('resizeE', { x: 'e' })
setupResizeHandle('resizeW', { x: 'w' })
setupResizeHandle('resizeS', { y: true })
setupResizeHandle('resizeSE', { x: 'e', y: true })
setupResizeHandle('resizeSW', { x: 'w', y: true })

const STYLE_AS_KEY = 'bring-dev-wrapper:style-as'
styleAsEl.value = localStorage.getItem(STYLE_AS_KEY) || ''
styleAsEl.addEventListener('change', () => {
    localStorage.setItem(STYLE_AS_KEY, styleAsEl.value)
    // CSS loads at init time — must fully reload the iframe.
    isFirstLoad = true
    void refresh()
})

// Adds `?test=status` to the portal URL, which shows the portal's claim
// status-modal preview buttons. The portal ignores the flag on a prod build.
const STATUS_PREVIEW_KEY = 'bring-dev-wrapper:status-preview'
const statusPreviewEl = $<HTMLInputElement>('statusPreview')
statusPreviewEl.checked = localStorage.getItem(STATUS_PREVIEW_KEY) === '1'
statusPreviewEl.addEventListener('change', () => {
    localStorage.setItem(STATUS_PREVIEW_KEY, statusPreviewEl.checked ? '1' : '0')
    // The flag is read from the query string at bootstrap — reload to apply.
    isFirstLoad = true
    void refresh()
})

// Dashboard state flags. The backend owns these (couponsEnabled / isHub from
// verify, firstTimeUser / canPairWallet from cache); the checkbox is seeded from whatever it
// returned. Ticking it away from that value pins an override on the portal
// URL for testing; ticking it back to the backend value clears the override.
// `hubWalletBalance` is wrapper-only: with it the hub portal sends the
// connected wallet instead of relying on a session cookie, so a balance loads.
// `isCab` pins the CAB mode on any provider; the wrapper then plays the
// extension kit and answers the portal's identity request (see applyPortalFlags).
const DASHBOARD_FLAGS = ['firstTimeUser', 'couponsEnabled', 'isHub', 'canPairWallet', 'hubWalletBalance', 'isCab'] as const
type DashboardFlag = typeof DASHBOARD_FLAGS[number]

// The portal owns these. A box is only an *override* while the developer has
// deliberately moved it away from the backend value, and that lives in memory
// only — persisting it meant a stale "0" from an old session kept masking the
// backend on every later load, which is exactly the bug this replaces.
const overrides = new Map<DashboardFlag, boolean>()
const backendFlags: Partial<Record<DashboardFlag, boolean>> = { firstTimeUser: true }

// Drop the keys the persisted version left behind; nothing reads them now.
for (const name of DASHBOARD_FLAGS) localStorage.removeItem(`bring-dev-wrapper:${name}`)

const dashboardFlagEls = DASHBOARD_FLAGS.map(name => {
    const el = $<HTMLInputElement>(name)
    el.checked = Boolean(backendFlags[name])
    el.addEventListener('change', () => {
        // Back on the backend value means "no override".
        if (el.checked === backendFlags[name]) overrides.delete(name)
        else overrides.set(name, el.checked)
        // Read from the query string at bootstrap — reload to apply.
        isFirstLoad = true
        void refresh()
    })
    return [name, el] as const
})

// Pair Wallet screens. Reaching one for real needs a registered email, a live
// OTP and a wallet signature, so each chip posts the portal straight to that
// state. The portal only listens for this outside prod.
const PAIR_SCREENS: readonly (readonly [string, string])[] = [
    ['email', 'Email'],
    ['emailFilled', 'Email·typed'],
    ['emailInvalid', 'Email·error'],
    ['code', 'Code'],
    ['codeFilled', 'Code·typed'],
    ['codeInvalid', 'Code·error'],
    ['error', 'Not found'],
    ['success', 'Paired'],
]

const postToPortal = (data: Record<string, unknown>, label: string) => {
    if (!iframeEl.contentWindow || !iframeEl.src) return setStatus('Portal not loaded.', true)
    try {
        const msg = { ...data, to: 'bringweb3' }
        iframeEl.contentWindow.postMessage(msg, new URL(iframeEl.src).origin)
        recordMessage('out', 'to portal', msg)
    } catch (err) {
        setStatus(`${label} failed: ${(err as Error).message}`, true)
    }
}

// Portal preview toggles. Live, not a URL param: the point is to hold a state
// against the design without waiting on a response. Re-sent whenever the
// portal reloads, since the flag lives in the portal's memory.
//  - Skeleton mode forces every loading placeholder on.
//  - Claim enabled preview shows the Claim button enabled with no balance
//    (look only: a click does nothing).
const wirePreviewToggle = (id: string, action: string, label: string) => {
    const el = $<HTMLInputElement>(id)
    const push = () => postToPortal({ action, on: el.checked }, label)
    el.addEventListener('change', push)
    iframeEl.addEventListener('load', () => {
        if (el.checked) push()
    })
}
wirePreviewToggle('skeletonPreview', 'PORTAL_SKELETON', 'skeleton mode')
wirePreviewToggle('claimPreview', 'PORTAL_CLAIM_PREVIEW', 'claim preview')

const pairScreensEl = $<HTMLDivElement>('pairScreens')
for (const [screen, label] of PAIR_SCREENS) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.textContent = label
    btn.addEventListener('click', () => {
        // Opens the modal first — a jump into a closed one renders nothing.
        postToPortal({ action: 'PAIR_DEV_OPEN' }, 'pair dev open')
        postToPortal({ action: 'PAIR_DEV_SCREEN', screen }, `pair dev screen: ${screen}`)
    })
    pairScreensEl.append(btn)
}

// Applies the flags the portal resolved from verify / cache, leaving any
// developer override in place.
function applyPortalFlags(flags: Record<string, boolean>) {
    for (const [name, el] of dashboardFlagEls) {
        const value = flags[name]
        if (typeof value !== 'boolean') continue
        backendFlags[name] = value
        if (!overrides.has(name)) el.checked = value
    }
    // CAB (the eckoRewards provider, or the isCab flag on any other): the kit
    // answers the portal's GET_USER_ID with the userId it created at install.
    // That request is posted inside the iframe, so the wrapper cannot hear it;
    // PORTAL_FLAGS proves the portal is up and listening, so answer unasked
    // here. The portal keeps the first userId it gets.
    if (overrides.get('isCab') || activeProvider === 'eckoRewards') postToPortal({ action: 'USER_ID', userId: CAB_USER_ID }, 'kit userId')
}

const startConnectedEl = $<HTMLInputElement>('startConnected')
startConnectedEl.checked = startConnected
startConnectedEl.addEventListener('change', () => {
    localStorage.setItem(START_CONNECTED_KEY, startConnectedEl.checked ? '1' : '0')
})
const manualConnectBtn = $<HTMLButtonElement>('manualConnect')
const walletBtn = $<HTMLButtonElement>('walletBtn')
const walletProviderEl = $<HTMLSelectElement>('walletProvider')
const logEl = $<HTMLDivElement>('log')
const clearLogBtn = $<HTMLButtonElement>('clearLog')

// "Log out" clears the CloudFront HTTP basic-auth credentials the browser has
// cached for this origin. It only makes sense on the hosted build (the local
// dev server isn't password-protected), so the button stays hidden on
// localhost / 127.0.0.1.
const logoutBtn = $<HTMLButtonElement>('logoutBtn')
const isLocalHost = ['localhost', '127.0.0.1', '0.0.0.0', '[::1]'].includes(location.hostname)
if (!isLocalHost) {
    logoutBtn.hidden = false
    logoutBtn.addEventListener('click', () => {
        // Overwrite the stored Basic-Auth credentials with bogus ones so the
        // browser drops the cached pair for this realm, then reload to force a
        // fresh 401 / credentials prompt.
        try {
            const xhr = new XMLHttpRequest()
            xhr.open('GET', location.href, true, 'logout', String(Date.now()))
            xhr.onloadend = () => location.reload()
            xhr.send()
        } catch {
            location.reload()
        }
    })
}

const logCountEl = $<HTMLSpanElement>('logCount')
let logCount = 0

function appendLog(kind: LogKind, label: string, payload?: unknown) {
    logCount++
    logCountEl.textContent = String(logCount)
    const entry = document.createElement('div')
    entry.className = 'entry'
    const ts = new Date().toLocaleTimeString(undefined, { hour12: false })
    const head = document.createElement('span')
    const tsSpan = document.createElement('span')
    tsSpan.className = 'ts'
    tsSpan.textContent = ts
    const labelSpan = document.createElement('span')
    labelSpan.className = kind
    const direction = kind === 'in' ? '←' : kind === 'out' ? '→' : kind === 'err' ? '✗' : '·'
    labelSpan.textContent = `${direction} ${label}`
    head.appendChild(tsSpan)
    head.appendChild(labelSpan)
    entry.appendChild(head)
    if (payload !== undefined) {
        const pre = document.createElement('div')
        const text = typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2)
        pre.textContent = text
        entry.appendChild(pre)
    }
    logEl.appendChild(entry)
    logEl.scrollTop = logEl.scrollHeight
}

clearLogBtn.addEventListener('click', () => {
    logCount = 0
    logCountEl.textContent = '0'
    logEl.innerHTML = ''
})

// "Window messages" drawer: raw postMessage recorder. Unlike the Event log
// (which only shows traffic the bridge accepts — `from: 'bringweb3'` with an
// action — and no sender metadata), this records EVERY message event this page
// receives with its origin and source window (portal iframe / self / other
// frame — e.g. a nested coupons iframe posting to `top`), plus every message
// the wrapper posts to the portal. Collapsed by default; the summary badge
// counts entries so activity is visible while closed.
const msgLogEl = $<HTMLDivElement>('msgLog')
const msgCountEl = $<HTMLSpanElement>('msgCount')
const clearMsgLogBtn = $<HTMLButtonElement>('clearMsgLog')
const MSG_LOG_MAX = 200
const MSG_PAYLOAD_MAX = 2000
let msgCount = 0

const stringifyPayload = (data: unknown): string => {
    let text: string
    try {
        text = typeof data === 'string' ? data : JSON.stringify(data, null, 2) ?? String(data)
    } catch {
        text = String(data)
    }
    return text.length > MSG_PAYLOAD_MAX
        ? `${text.slice(0, MSG_PAYLOAD_MAX)}… (${text.length} chars)`
        : text
}

const recordMessage = (direction: 'in' | 'out', meta: string, data: unknown) => {
    msgCount++
    msgCountEl.textContent = String(msgCount)
    const entry = document.createElement('div')
    entry.className = 'entry'
    const head = document.createElement('span')
    const tsSpan = document.createElement('span')
    tsSpan.className = 'ts'
    tsSpan.textContent = new Date().toLocaleTimeString(undefined, { hour12: false })
    const labelSpan = document.createElement('span')
    labelSpan.className = direction
    const action = (data as { action?: unknown } | null)?.action
    labelSpan.textContent = `${direction === 'in' ? '←' : '→'} ${typeof action === 'string' ? action : '(no action)'} · ${meta}`
    head.append(tsSpan, labelSpan)
    entry.appendChild(head)
    const pre = document.createElement('div')
    pre.textContent = stringifyPayload(data)
    entry.appendChild(pre)
    msgLogEl.appendChild(entry)
    while (msgLogEl.childElementCount > MSG_LOG_MAX) msgLogEl.firstElementChild?.remove()
    msgLogEl.scrollTop = msgLogEl.scrollHeight
}

const describeSource = (event: MessageEvent): string => {
    const from = event.source === window ? 'self'
        : event.source === iframeEl.contentWindow ? 'portal iframe'
        : 'other frame'
    return `${from} · ${event.origin || '(no origin)'}`
}

window.addEventListener('message', (event) => recordMessage('in', describeSource(event), event.data))

clearMsgLogBtn.addEventListener('click', () => {
    msgCount = 0
    msgCountEl.textContent = '0'
    msgLogEl.innerHTML = ''
})

const shortAddress = (addr: string) =>
    addr.length > 10 ? `${addr.slice(0, 4)}…${addr.slice(-4)}` : addr

// SolflareRewards users sign in by email, not with a wallet: the standalone
// portal shows its own sign-in screen, so this button only labels the mock
// session as a sign-in.
const isSolflareRewards = () => walletProviderEl.value === 'solflareRewards'

function setWalletButton(address: string | null) {
    if (address) {
        walletBtn.dataset.state = 'connected'
        walletBtn.textContent = isSolflareRewards() ? address : shortAddress(address)
        walletBtn.title = `${address} — click to ${isSolflareRewards() ? 'sign out' : 'disconnect'}`
    } else {
        walletBtn.dataset.state = 'disconnected'
        walletBtn.textContent = isSolflareRewards() ? 'Sign in' : 'Connect wallet'
        walletBtn.title = isSolflareRewards() ? 'Click to sign in with email (mock session for now)' : 'Click to connect mock wallet'
    }
}

setWalletButton(walletEl.value.trim() || null)

walletEl.addEventListener('input', () => {
    // Typing an email is not signing in; only the Sign in button does that.
    if (isSolflareRewards()) return
    setWalletButton(walletEl.value.trim() || null)
})

const wallet = createMockWallet({
    getPreferredAddress: () => walletEl.value.trim() || DEFAULT_WALLET,
})

// `wallet` above is the in-page mock. The bridge always talks to a single
// `MockWallet` reference, so we wrap a proxy that forwards to whichever
// adapter the user picks in the sidebar (mock | nightly | ...).
type WalletProviderId = 'mock' | 'nightly' | 'solflare' | 'yoroi' | 'gero' | 'casper' | 'ecko' | 'ready' | 'solflareRewards' | 'eckoRewards' | 'kucoin'
const WALLET_PROVIDER_KEY = 'bring-dev-wrapper:wallet-provider'

const mockAdapter = wallet
let nightlyAdapter: MockWallet | null = null
const getNightlyAdapter = (): MockWallet => {
    if (!nightlyAdapter) {
        nightlyAdapter = createNightlyWallet({
            onSign: ({ key }) => appendLog('info', `Nightly signed with ${shortAddress(key)}`),
        })
    }
    return nightlyAdapter
}
let solflareAdapter: MockWallet | null = null
const getSolflareAdapter = (): MockWallet => {
    if (!solflareAdapter) {
        solflareAdapter = createSolflareWallet({
            onSign: ({ key }) => appendLog('info', `Solflare signed with ${shortAddress(key)}`),
        })
    }
    return solflareAdapter
}
let yoroiAdapter: MockWallet | null = null
const getYoroiAdapter = (): MockWallet => {
    if (!yoroiAdapter) {
        yoroiAdapter = createYoroiWallet({
            onSign: ({ key }) => appendLog('info', `Yoroi signed with ${shortAddress(key)}`),
        })
    }
    return yoroiAdapter
}
let geroAdapter: MockWallet | null = null
const getGeroAdapter = (): MockWallet => {
    if (!geroAdapter) {
        geroAdapter = createGeroWallet({
            onSign: ({ key }) => appendLog('info', `Gero signed with ${shortAddress(key)}`),
        })
    }
    return geroAdapter
}
let casperAdapter: MockWallet | null = null
const getCasperAdapter = (): MockWallet => {
    if (!casperAdapter) {
        casperAdapter = createCasperWallet({
            onSign: ({ key }) => appendLog('info', `Casper signed with ${shortAddress(key)}`),
        })
    }
    return casperAdapter
}
let eckoAdapter: MockWallet | null = null
const getEckoAdapter = (): MockWallet => {
    if (!eckoAdapter) eckoAdapter = createEckoWallet()
    return eckoAdapter
}
let readyAdapter: MockWallet | null = null
const getReadyAdapter = (): MockWallet => {
    if (!readyAdapter) readyAdapter = createReadyWallet()
    return readyAdapter
}
// SolflareRewards: the identity is an email, not a wallet. The "address" this adapter
// hands the bridge is the email; bootstrap() sends it as `email` with no
// `walletAddress`. There is no wallet, so nothing to sign (SolflareRewards is noClaim).
let solflareRewardsEmail: string | null = null
const defaultSolflareRewardsEmail = () => DEFAULT_EMAIL || `dev+${crypto.randomUUID().slice(0, 8)}@bring.network`
const solflareRewardsAdapter: MockWallet = {
    getAddress: () => solflareRewardsEmail,
    async connect(override) {
        solflareRewardsEmail = override || defaultSolflareRewardsEmail()
        return solflareRewardsEmail
    },
    async signMessage() {
        throw new Error('SolflareRewards has no wallet to sign with')
    },
    async disconnect() {
        solflareRewardsEmail = null
    },
}

// ?provider= picks the provider on load (how an automated run opens one), else the
// saved one. 'bring' was renamed to 'solflareRewards' (TODO#736): keep a saved selection working
const urlProvider = new URLSearchParams(location.search).get('provider')
const savedProvider = ([...walletProviderEl.options].some(o => o.value === urlProvider) ? urlProvider : null)
    ?? localStorage.getItem(WALLET_PROVIDER_KEY)
const initialProvider = ((savedProvider === 'bring' ? 'solflareRewards' : savedProvider) as WalletProviderId | null) ?? 'mock'
walletProviderEl.value = initialProvider
let activeProvider: WalletProviderId = initialProvider
// Now that the active provider is known, show its API stage.
apiStageInfoEl.placeholder = stageOf(getProviderApiUrl()) || '(default)'
// envName combobox (ARIA combobox pattern). Picking an option commits it; typed
// text still commits on Enter/blur via the change handler below.
const envNamesEl = $<HTMLUListElement>('envNames')
let envNames: string[] | null = null // null = still loading
let envActive = -1

const envOptionEls = () => [...envNamesEl.querySelectorAll<HTMLLIElement>('[role="option"]')]

function setEnvActive(i: number) {
    const opts = envOptionEls()
    envActive = opts.length ? (i + opts.length) % opts.length : -1
    opts.forEach((el, j) => el.classList.toggle('active', j === envActive))
    const el = opts[envActive]
    if (el) {
        apiStageInfoEl.setAttribute('aria-activedescendant', el.id)
        el.scrollIntoView({ block: 'nearest' })
    } else {
        apiStageInfoEl.removeAttribute('aria-activedescendant')
    }
}

function openEnvNames(filter = '') {
    const q = filter.trim().toLowerCase()
    const option = (value: string, i: number) => {
        const li = document.createElement('li')
        li.id = `envName-opt-${i}`
        li.setAttribute('role', 'option')
        li.setAttribute('aria-selected', String(value === envName))
        li.dataset.value = value
        if (value) {
            li.textContent = value
        } else {
            li.className = 'default'
            li.append('Build default ', Object.assign(document.createElement('span'), { textContent: apiStageInfoEl.placeholder }))
        }
        return li
    }
    const names = (envNames ?? []).filter((n) => n.toLowerCase().includes(q))
    const items = [option('', 0), ...names.map((n, i) => option(n, i + 1))]
    if (!names.length) {
        const empty = document.createElement('li')
        empty.className = 'empty'
        empty.textContent = envNames === null ? 'Loading envs…' : q ? 'No match' : 'No envs (AWS CLI unavailable)'
        items.push(empty)
    }
    envNamesEl.replaceChildren(...items)
    envNamesEl.hidden = false
    apiStageInfoEl.setAttribute('aria-expanded', 'true')
    setEnvActive(-1)
}

function closeEnvNames() {
    envNamesEl.hidden = true
    apiStageInfoEl.setAttribute('aria-expanded', 'false')
    setEnvActive(-1)
}

const pickEnvName = (value: string) => {
    apiStageInfoEl.value = value
    closeEnvNames()
    apiStageInfoEl.dispatchEvent(new Event('change'))
}

// Dev server only (vite.config.ts); hosted builds just get no suggestions
fetch('/__env-names')
    .then((r) => (r.ok ? r.json() : []))
    .then((names: string[]) => { envNames = names })
    .catch(() => { envNames = [] })
    .finally(() => { if (!envNamesEl.hidden) openEnvNames(apiStageInfoEl.value) })

apiStageInfoEl.addEventListener('input', () => openEnvNames(apiStageInfoEl.value))
apiStageInfoEl.addEventListener('blur', closeEnvNames)
apiStageInfoEl.addEventListener('keydown', (e) => {
    const open = !envNamesEl.hidden
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        if (!open) openEnvNames()
        setEnvActive(envActive + (e.key === 'ArrowDown' ? 1 : -1))
    } else if (e.key === 'Enter' && open && envActive >= 0) {
        e.preventDefault()
        pickEnvName(envOptionEls()[envActive].dataset.value ?? '')
    } else if (e.key === 'Escape' && open) {
        e.preventDefault()
        e.stopPropagation() // visual-diff overlay also listens for Esc
        closeEnvNames()
    }
})
apiStageInfoEl.addEventListener('click', () => { if (envNamesEl.hidden) openEnvNames() })
// mousedown + preventDefault keeps focus in the input, so blur doesn't close first
const envNamesToggleEl = $<HTMLButtonElement>('envNamesToggle')
envNamesToggleEl.addEventListener('mousedown', (e) => e.preventDefault())
envNamesToggleEl.addEventListener('click', () => {
    if (envNamesEl.hidden) openEnvNames()
    else closeEnvNames()
    apiStageInfoEl.focus()
})
envNamesEl.addEventListener('mousedown', (e) => e.preventDefault())
envNamesEl.addEventListener('click', (e) => {
    const li = (e.target as HTMLElement).closest<HTMLLIElement>('[role="option"]')
    if (li) pickEnvName(li.dataset.value ?? '')
})
// New stage = new session: full iframe reload
apiStageInfoEl.addEventListener('change', () => {
    const next = apiStageInfoEl.value.trim()
    if (next && !ENV_NAME_RE.test(next)) return setEnvNameError(`Invalid envName "${next}": letters, digits, _ and - only`)
    setEnvNameError('')
    if (next === envName) return
    envName = next
    apiStageInfoEl.value = envName
    if (envName) localStorage.setItem('envName', envName)
    else localStorage.removeItem('envName')
    appendLog('info', `envName → ${envName || '(build default)'}`)
    isFirstLoad = true
    void refresh()
})

const pickAdapter = (): MockWallet => {
    switch (activeProvider) {
        case 'nightly': return getNightlyAdapter()
        case 'solflare': return getSolflareAdapter()
        // The KuCoin app's wallet is not on desktop: any Solana wallet signs the same way
        case 'kucoin': return getSolflareAdapter()
        case 'yoroi': return getYoroiAdapter()
        case 'gero': return getGeroAdapter()
        case 'casper': return getCasperAdapter()
        case 'ecko': return getEckoAdapter()
        case 'ready': return getReadyAdapter()
        case 'solflareRewards': return solflareRewardsAdapter
        default: return mockAdapter
    }
}

const walletProxy: MockWallet = {
    getAddress: () => pickAdapter().getAddress(),
    connect: (override) => pickAdapter().connect(override),
    signMessage: (msg) => pickAdapter().signMessage(msg),
    disconnect: () => pickAdapter().disconnect(),
}

// What the connect buttons pass the adapter: the typed address (or the default)
// for the mock, the typed email for SolflareRewards, nothing for extensions, which own
// the key.
const connectOverride = (): string | undefined => {
    if (activeProvider === 'mock') return walletEl.value.trim() || DEFAULT_WALLET || undefined
    if (isSolflareRewards()) return walletEl.value.trim() || undefined
    return undefined
}

const applyProviderUi = () => {
    // SolflareRewards always runs standalone: the wallet controls feed check/portal,
    // which the wrapper does not call there, so they are disabled
    const standalone = isStandalone()
    standaloneRowEl.hidden = !standalone
    hintWrapperEl.hidden = standalone
    hintStandaloneEl.hidden = !standalone
    // The CAB has no wallet either: the kit's userId is its shopper (applyPortalFlags)
    const noWallet = standalone || activeProvider === 'eckoRewards'
    // identityStart is left to syncIdentityUi, the one place its rule lives
    for (const id of ['wallet', 'startConnected', 'manualConnect', 'walletName', 'walletEmoji']) {
        $<HTMLInputElement | HTMLButtonElement>(id).disabled = noWallet
    }
    // No sign-in to simulate: on rewrds.xyz the portal signs in by itself (#702)
    walletBtn.hidden = noWallet
    setWalletButton(walletBtn.dataset.state === 'connected' ? walletEl.value.trim() || null : null)
    walletLabelEl.textContent = isSolflareRewards() ? 'Email' : 'Wallet address'
    if (isSolflareRewards()) {
        walletEl.readOnly = false
        walletEl.type = 'email'
        walletEl.placeholder = DEFAULT_EMAIL || 'you@example.com (empty = random dev email)'
        return
    }
    walletEl.type = 'text'
    if (activeProvider === 'eckoRewards') {
        walletEl.placeholder = '(no wallet: the CAB is the kit userId)'
        return
    }
    const isExternal = activeProvider !== 'mock'
    // External wallets supply their own address; the input becomes a display.
    walletEl.readOnly = isExternal
    walletEl.placeholder = isExternal
        ? '(provided by extension)'
        : '0x… (leave empty for null)'
    walletBtn.title = isExternal
        ? 'Click to connect via the selected wallet extension'
        : (walletBtn.dataset.state === 'connected'
            ? `${walletEl.value} — click to disconnect`
            : 'Click to connect mock wallet')
}
// Standalone mode (TODO#701): on rewrds.xyz the portal runs with no wrapper and
// fetches its own session. For SolflareRewards (the only standalone platform for now) the
// wrapper skips check/portal and loads the local portal with `?standalone=true`
// (honoured outside prod only) and no token, so the portal's own bootstrap runs.
const standaloneRowEl = $<HTMLElement>('standaloneRow')
const hintWrapperEl = $<HTMLElement>('hintWrapper')
const hintStandaloneEl = $<HTMLElement>('hintStandalone')
const isStandalone = () => activeProvider === 'solflareRewards'

function standaloneSrc(): string | null {
    if (!LOCAL_PORTAL_URL) return null
    const u = new URL(LOCAL_PORTAL_URL)
    u.search = ''
    u.searchParams.set('standalone', 'true')
    applyDevParams(u)
    return u.toString()
}

$<HTMLButtonElement>('standaloneOpen').addEventListener('click', () => {
    const src = standaloneSrc()
    if (!src) return setStatus('Standalone needs VITE_PORTAL_LOCAL_URL (the local portal)', true)
    window.open(src, '_blank', 'noopener')
})

applyProviderUi()

walletProviderEl.addEventListener('change', async () => {
    const next = walletProviderEl.value as WalletProviderId
    if (next === activeProvider) return
    // Disconnect the current adapter cleanly so its internal state matches the UI.
    try { await bridge.disconnect() } catch { /* ignore */ }
    activeProvider = next
    localStorage.setItem(WALLET_PROVIDER_KEY, activeProvider)
    appendLog('info', `Wallet provider → ${activeProvider}`)
    applyProviderUi()
    syncIdentityUi()
    // Switching provider = new platform/API key = brand-new portal session:
    // reflect the (possibly different) stage and force a full iframe reload.
    apiStageInfoEl.placeholder = stageOf(getProviderApiUrl()) || '(default)'
    isFirstLoad = true
    void refresh()
})

const bridge = createPortalBridge({
    iframe: iframeEl,
    wallet: walletProxy,
    // Outbound bridge posts also feed the raw "Window messages" drawer (inbound
    // is covered by its own window listener; the bridge posts carry an implicit
    // `to: 'bringweb3'` added in post()).
    log: (kind, label, payload) => {
        appendLog(kind, label, payload)
        if (kind === 'out') recordMessage('out', 'to portal', payload)
    },
    onPortalFlags: applyPortalFlags,
    // LOGIN / SIGN_MESSAGE are always auto-answered (the bridge defaults to
    // responding); the old opt-out toggles were removed.
    refreshToken: async (address) => {
        // Standalone: the portal owns its session; nothing to push
        if (isStandalone()) return null
        const data = await bootstrap(address)
        return data?.token ?? null
    },
    onAddressChange: (address) => {
        walletEl.value = address ?? ''
        setWalletButton(address)
        // The SolflareRewards identity is an email: log the event, not the address.
        if (address) appendLog('info', isSolflareRewards() ? 'SolflareRewards signed in' : `${activeProvider === 'mock' ? 'Mock' : activeProvider} wallet connected: ${address}`)
    },
})

// "Start connected": bring the wallet up on load.
//  - mock: pre-fill the default address so the first bootstrap logs the portal
//    in, and sync the mock adapter's internal state to match.
//  - external: the extension owns the address, so we can't fill it in up front;
//    instead connect once the portal iframe has loaded, which prompts the
//    extension if it's available ("if possible").
//  - SolflareRewards: nothing; it runs standalone and the portal fetches its own session.
if (startConnected) {
    if (activeProvider === 'mock') {
        if (DEFAULT_WALLET.trim()) {
            walletEl.value = DEFAULT_WALLET
            setWalletButton(DEFAULT_WALLET.trim())
            void mockAdapter.connect(DEFAULT_WALLET.trim())
        }
    } else if (activeProvider === 'solflareRewards' || activeProvider === 'eckoRewards') {
        // Standalone, or the CAB: no wallet to bring up
    } else {
        iframeEl.addEventListener('load', () => { void bridge.connect(connectOverride()) }, { once: true })
    }
}

manualConnectBtn.addEventListener('click', () => {
    void bridge.connect(connectOverride())
})
walletBtn.addEventListener('click', () => {
    if (walletBtn.dataset.state === 'connected') {
        void bridge.disconnect()
    } else {
        void bridge.connect(connectOverride())
    }
})

let isFirstLoad = true
let pendingId = 0

function setStatus(text: string, isError = false) {
    statusEl.textContent = text
    statusEl.classList.toggle('error', isError)
    if (text) appendLog(isError ? 'err' : 'info', text)
}

function decodeJwtSegment(seg: string): unknown {
    const b64 = seg.replace(/-/g, '+').replace(/_/g, '/')
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4)
    return JSON.parse(atob(padded))
}

interface DecodedJwt {
    header: unknown
    payload: Record<string, unknown>
    signature: string
}

function decodeJwt(token: string): DecodedJwt | null {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    try {
        return {
            header: decodeJwtSegment(parts[0]),
            payload: decodeJwtSegment(parts[1]) as Record<string, unknown>,
            signature: parts[2],
        }
    } catch {
        return null
    }
}

function formatTimestamp(value: unknown): string | null {
    if (typeof value !== 'number' || !Number.isFinite(value)) return null
    const date = new Date(value * 1000)
    if (Number.isNaN(date.getTime())) return null
    const delta = value * 1000 - Date.now()
    const abs = Math.abs(delta)
    const seconds = Math.round(abs / 1000)
    const rel =
        seconds < 60 ? `${seconds}s`
        : seconds < 3600 ? `${Math.round(seconds / 60)}m`
        : seconds < 86400 ? `${Math.round(seconds / 3600)}h`
        : `${Math.round(seconds / 86400)}d`
    return `${date.toLocaleString()} (${delta >= 0 ? 'in ' : ''}${rel}${delta >= 0 ? '' : ' ago'})`
}

function renderDecodedJwt(token: string) {
    lastTokenRawEl.value = token
    lastTokenDecodedEl.innerHTML = ''

    const decoded = decodeJwt(token)
    if (!decoded) {
        const p = document.createElement('p')
        p.className = 'hint error'
        p.textContent = 'Token is not a valid JWT (expected three dot-separated segments).'
        lastTokenDecodedEl.appendChild(p)
        return
    }

    const section = (title: string, body: HTMLElement) => {
        const wrap = document.createElement('div')
        wrap.className = 'jwt-section'
        const h = document.createElement('h4')
        h.textContent = title
        wrap.appendChild(h)
        wrap.appendChild(body)
        lastTokenDecodedEl.appendChild(wrap)
    }

    const pre = (value: unknown) => {
        const el = document.createElement('pre')
        el.textContent = typeof value === 'string' ? value : JSON.stringify(value, null, 2)
        return el
    }

    section('Header', pre(decoded.header))

    section('Payload', pre(decoded.payload))

    const claimsTable = document.createElement('table')
    claimsTable.className = 'jwt-claims'
    const tsClaims: Array<[string, string]> = [
        ['iat', 'Issued at'],
        ['exp', 'Expires at'],
        ['nbf', 'Not before'],
    ]
    let hasRows = false
    for (const [key, label] of tsClaims) {
        const formatted = formatTimestamp(decoded.payload[key])
        if (!formatted) continue
        hasRows = true
        const row = document.createElement('tr')
        const th = document.createElement('th')
        th.textContent = `${label} (${key})`
        const td = document.createElement('td')
        td.textContent = formatted
        row.appendChild(th)
        row.appendChild(td)
        claimsTable.appendChild(row)
    }
    if (hasRows) section('Timestamps', claimsTable)

    section('Signature', pre(decoded.signature))
}

function buildIframeSrc(returnedUrl: string, token: string): string {
    const base = (() => {
        if (!LOCAL_PORTAL_URL) return returnedUrl
        try {
            const remote = new URL(returnedUrl)
            const local = new URL(LOCAL_PORTAL_URL)
            local.search = remote.search
            local.pathname = remote.pathname === '/' ? local.pathname : remote.pathname
            return local.toString()
        } catch {
            return returnedUrl
        }
    })()
    try {
        const u = new URL(base)
        if (!u.searchParams.get('token')) u.searchParams.set('token', token)
        return u.toString()
    } catch {
        return base
    }
}

async function bootstrap(walletAddress: string | null): Promise<PortalApiResponse | null> {
    const apiUrl = getApiUrl()
    const apiKey = getApiKey()
    if (!apiUrl || !apiKey) {
        setStatus(`Missing API URL or key for provider "${activeProvider}" (set VITE_PORTAL_API / VITE_PORTAL_API_KEY, or the per-provider overrides VITE_PORTAL_API_<PROVIDER> / VITE_PORTAL_API_KEY_<PROVIDER>, in .env.local)`, true)
        return null
    }

    // SolflareRewards signs in by email: the identity is an email, never a
    // wallet, and the backend takes it from the session cookies, not the body.
    const email = isSolflareRewards() ? walletAddress : null
    const body = {
        extensionId: extensionEl.value.trim() || undefined,
        walletAddress: email ? null : walletAddress,
        email: email || undefined,
        // Optional wallet identity — /check/portal embeds these in the JWT,
        // surfaced in the Mobile Portal claim screen.
        walletName: walletNameEl.value.trim() || undefined,
        walletEmoji: walletEmojiEl.value.trim() || undefined,
        // Empty string means "don't include theme in the payload" so the
        // portal/API uses its own defaults.
        theme: (themeEl.value || undefined) as Theme | undefined,
        // Platform of the emulated device, so the backend can pass it through
        // to platform-sensitive iframe URLs (e.g. AppCard coupons).
        devicePlatform: getDevicePlatform(),
    }

    const requestId = ++pendingId
    setStatus('Calling check/portal…')

    let res: Response
    try {
        res = await fetch(apiUrl, {
            method: 'POST',
            headers: {
                'x-api-key': apiKey,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(body),
        })
    } catch (err) {
        if (requestId !== pendingId) return null
        setStatus(`Network error: ${(err as Error).message}`, true)
        if (envName) setEnvNameError(`Env "${envName}" doesn't exist`)
        return null
    }

    if (requestId !== pendingId) return null

    if (!res.ok) {
        setStatus(`HTTP ${res.status} ${res.statusText}`, true)
        if (envName) setEnvNameError(`Env "${envName}" doesn't exist`)
        return null
    }
    // Don't wipe a format error still sitting in the field
    if (apiStageInfoEl.value.trim() === envName) setEnvNameError('')

    let data: PortalApiResponse
    try {
        data = (await res.json()) as PortalApiResponse
    } catch (err) {
        setStatus(`Invalid JSON: ${(err as Error).message}`, true)
        return null
    }

    const { portalUrl, token } = data
    if (!portalUrl || !token) {
        setStatus('Response is missing portalUrl or token', true)
        return null
    }

    // Only a SUCCESSFUL bootstrap consumed the current inputs — clear the
    // pending-edit highlight on the refresh icon now, not when the request
    // starts, so a failed call leaves the icon blue (the portal still hasn't
    // picked the edits up).
    refreshBtn.classList.remove('dirty')
    lastUrlEl.value = portalUrl
    renderDecodedJwt(token)
    return data
}

// Dev-only portal URL params, the same on a token load and a standalone load
function applyDevParams(u: URL) {
    if (styleAsEl.value) u.searchParams.set('styleAs', styleAsEl.value)
    if (statusPreviewEl.checked) u.searchParams.set('test', 'status')
    if (envName) u.searchParams.set('envName', envName)
    for (const [name, value] of overrides) u.searchParams.set(name, String(value))
}

async function refresh() {
    if (isStandalone()) {
        // The portal bootstraps itself; there is no session to push later
        if (!isFirstLoad) return
        const src = standaloneSrc()
        if (!src) return setStatus('Standalone needs VITE_PORTAL_LOCAL_URL (the local portal)', true)
        iframeEl.src = src
        lastUrlEl.value = src
        isFirstLoad = false
        setStatus('Loaded standalone: the portal fetches its own session.')
        return
    }
    const walletValue = walletEl.value.trim()
    const data = await bootstrap(walletValue === '' ? null : walletValue)
    if (!data) return
    const { portalUrl, token } = data

    if (isFirstLoad) {
        // First load: token is embedded in portalUrl's query string.
        const src = buildIframeSrc(portalUrl!, token)
        const u = new URL(src)
        applyDevParams(u)
        iframeEl.src = u.toString()
        isFirstLoad = false
        setStatus('Loaded.')
    } else {
        // Subsequent updates (theme / extensionId): push fresh token via
        // SESSION_UPDATE — the same message used for wallet changes.
        try {
            const targetOrigin = new URL(iframeEl.src).origin
            const msg = { to: 'bringweb3', action: 'SESSION_UPDATE', token }
            iframeEl.contentWindow?.postMessage(msg, targetOrigin)
            recordMessage('out', 'to portal', msg)
            setStatus('Posted refreshed token to iframe.')
        } catch (err) {
            setStatus(`postMessage failed: ${(err as Error).message}`, true)
        }
    }
}

themeEl.addEventListener('change', refresh)
extensionEl.addEventListener('change', refresh)
walletNameEl.addEventListener('change', refresh)
walletEmojiEl.addEventListener('change', refresh)
refreshBtn.addEventListener('click', refresh)

// Text inputs only re-bootstrap on commit (blur/Enter), so while one is being
// edited the portal is stale. Highlight the refresh icon until the next
// bootstrap picks the edits up (committing the field, connecting the wallet,
// or clicking the icon all clear it via bootstrap()).
const markDirty = () => refreshBtn.classList.add('dirty')
for (const el of [extensionEl, walletEl, walletNameEl, walletEmojiEl]) {
    el.addEventListener('input', markDirty)
}

// Wallet identity persistence: "Start with this identity" stores the
// name/emoji so a page reload restores them BEFORE the first bootstrap — the
// very first check/portal call then already carries them, simulating an
// integration that always sends the identity. The checkbox is only available
// while a value is set, and the summary dot marks a set identity even when
// the drawer is collapsed.
const IDENTITY_KEY = 'bring-dev-wrapper:wallet-identity'
const identityStartEl = $<HTMLInputElement>('identityStart')
const identityDotEl = $<HTMLSpanElement>('identityDot')

const saveIdentity = () => {
    const name = walletNameEl.value.trim()
    const emoji = walletEmojiEl.value.trim()
    if (identityStartEl.checked && (name || emoji)) {
        localStorage.setItem(IDENTITY_KEY, JSON.stringify({ name, emoji }))
    } else {
        localStorage.removeItem(IDENTITY_KEY)
    }
}

const syncIdentityUi = () => {
    const anySet = Boolean(walletNameEl.value.trim() || walletEmojiEl.value.trim())
    identityDotEl.hidden = !anySet
    identityStartEl.disabled = !anySet || isStandalone()
    // Clearing the last value withdraws the opt-in - nothing left to start with.
    if (!anySet && identityStartEl.checked) {
        identityStartEl.checked = false
        saveIdentity()
    }
}

// Restore before the initial refresh() below, so the first bootstrap already
// includes the stored identity.
try {
    const stored = JSON.parse(localStorage.getItem(IDENTITY_KEY) || '') as { name?: string; emoji?: string }
    if (stored.name) walletNameEl.value = stored.name
    if (stored.emoji) walletEmojiEl.value = stored.emoji
    if (stored.name || stored.emoji) identityStartEl.checked = true
} catch { /* nothing stored */ }
syncIdentityUi()

identityStartEl.addEventListener('change', saveIdentity)
for (const el of [walletNameEl, walletEmojiEl]) {
    el.addEventListener('input', syncIdentityUi)
    // Keep the stored copy in sync when an opted-in value is edited.
    el.addEventListener('change', saveIdentity)
}

// Wallet input edits go through the bridge so the mock wallet's internal state
// stays in sync and the same SESSION_UPDATE flow is used.
walletEl.addEventListener('change', () => {
    // SolflareRewards' field is an email: leaving it is not signing in, only the Sign
    // in button does that.
    if (isSolflareRewards()) return
    const v = walletEl.value.trim()
    if (v) void bridge.connect(v)
    else void bridge.disconnect()
})

refresh()
