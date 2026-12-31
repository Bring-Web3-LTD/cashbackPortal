interface ReactSelectOptionType {
    label: string
    value: string
}

interface Retailer {
    id: string
    iconPath: string
    name: string
    displayName: string
    section: string
    backgroundColor: string
    maxCashback: number
    cashbackSymbol: string
    isFeatured: number
    exclusionCriteria: null
    termsPath: string
    cashbackCurrency: string
}

interface Category {
    id: number
    name: string
}

interface CryptoToken {
    symbol: string
    name: string
    // User-friendly asset name, e.g. "PAX Gold". `null` when not configured.
    displayName?: string | null
    icon: string
}

interface LoaderData {
    walletAddress: string | null
    platform: string
    cryptoSymbols: string[]
    cryptoTokens?: CryptoToken[]
    isCountryAvailable: boolean
    /** The country the user's asset was picked by (their declared country of
     *  residence, or the detected one until they declare). */
    countryOfResidence?: string | null
    iconsPath: string
    defaultIconsPath: string
    /** Icons of the platform a `<PLATFORM>REWARDS` platform inherits from. */
    baseIconsPath?: string
    flowId: string
    userId: string
    isTester: boolean
    extensionId: string | null
    showTerms: boolean
    autoclaim: boolean
    /** `claimType: 'noClaim'` from the token: the platform pays out itself, so
     *  history shows approved rewards as Approved, never as claimable, and the
     *  Claim button opens a "coming soon" dialog instead of a claim. */
    noClaim: boolean
    /** From the token: the platform's wallet cannot sign, so the portal shows its
     *  own confirmation and submits the claim without asking for a signature. */
    claimWithoutSignature?: boolean
    // Dashboard state. `isHub` and `couponsEnabled` come from /verify,
    // `firstTimeUser` / `canPairWallet` from /cache. The dev wrapper can pin
    // any of them via a URL override outside prod.
    isHub?: boolean
    couponsEnabled?: boolean
    firstTimeUser?: boolean
    canPairWallet?: boolean
    /** Dev override only (never from the backend): in hub mode send the wallet
     *  address instead of nothing, so the balance loads with no session cookie. */
    hubWalletBalance?: boolean
    /** `platformType: 'rewards'` on `surface: 'extension'` from the token: the
     *  portal runs inside the extension with no wallet, and the extension
     *  kit's userId is the identity (see WalletProvider). */
    isCab: boolean
    /** CAB: whether the kit had a country of residence stored at load.
     *  Only 'none' makes an activation declare one; 'unknown' (no answer) sends nothing. */
    kitCountry: 'stored' | 'none' | 'unknown'
    /** Coupon partner iframe. Null when coupons are off or outside the US. */
    couponsIframeSrc?: string | null
    /** Where the claim guide sends a hub user to install the wallet. */
    chromeStoreUrl?: string
    // Mobile Portal — optional wallet identity surfaced from the JWT, plus the
    // computed flag that drives whether the mobile UI is rendered for this load.
    walletEmoji?: string
    walletName?: string
    useMobilePortal?: boolean
    variant: string
    bringTou?: string
    privacy?: string
    /** Support site from the token; see utils/supportUrl for the fallback. */
    supportUrl?: string
    /** `email` when a verified email session issued the token (standalone sign-in). */
    loginType?: 'email' | 'wallet'
    /** Standalone only: the address the user is signed in with, for the account menu. */
    email?: string
    /** From the token: the platform works only inside its own mobile app and this
     *  page is open outside it. Null or absent: the portal opens as usual. */
    openInApp?: OpenInAppInfo | null
    /** From the token, analytics only: the app this page is open in. Null
     *  outside the app and on platforms that are not tied to one. */
    entrySource?: string | null
}

interface OpenInAppInfo {
    /** The app's name, as shown to the user. */
    appName: string
    /** Opens this portal inside the app. Missing when it was not a valid https link. */
    appLink?: string
    /** Where to get the app. Missing when it was not a valid https link. */
    downloadUrl?: string
    /** The app asks the user to confirm before it opens the portal. */
    asksToConfirm?: boolean
}


interface Token {
    tokenSymbol: string
    tokenAmount: number
    tokenName: string
    // User-friendly asset name, e.g. "Tether Gold". `null` when not configured.
    displayName?: string | null
    minimumClaimThreshold: number
    tokenIconPath: string
    tokenInUsd: number
    totalEstimatedUsd: number
    // Backend-formatted display string for the amount. May contain Unicode
    // subscript digits (₀–₉), which render as-is.
    tokenAmountDisplay?: string
}

interface HistoryItem {
    date: string
    action: string
    tokenAmount: number
    tokenSymbol: string
    // Backend-formatted display string for the amount.
    tokenAmountDisplay?: string
}

interface Claim {
    action: string
    date: string
    tokenAmount: number
    tokenSymbol: string
    type?: "claim"
    txid?: string
    // Backend-formatted display string for the amount.
    tokenAmountDisplay?: string
    // Per-platform chain explorer URL for this claim's tx. Hide UI when absent.
    explorerLink?: string
}

interface Deal {
    tokenSymbol: string
    tokenAmount: number
    startDate: string
    /** Null on a pending purchase whose approval date is unknown. */
    eligibleDate: string | null
    status: string
    tokenName: string
    retailerName: string
    retailerDisplayName: string
    retailerIconPath: string
    retailerBackgroundColor: string
    history: HistoryItem[]
    tokenIconPath: string
    tokenInUsd: number
    /** Null when the asset has no exchange rate at the moment. */
    totalEstimatedUsd?: number | null
    date?: string
    type?: "deal"
    // Backend-formatted display string for the amount.
    tokenAmountDisplay?: string
    /** 'bonus' is the first purchase bonus, which has no retailer. */
    rewardType?: 'cashback' | 'coupon' | 'bonus'
}

interface ClaimsTotal {
    tokenSymbol: string
    tokenAmount: number
    // Backend-formatted display string for the summed amount.
    tokenAmountDisplay: string
}

interface Movements {
    claims: Claim[]
    deals: Deal[]
    // One entry per token: the sum of its claims, summed and formatted by the backend.
    claimsTotal?: ClaimsTotal[]
}

interface Link {
    href: string,
    linkText: string
}

interface BackendRequestBody {
    /** Absent in hub mode, where the session cookie identifies the user. */
    userId?: string
    walletAddress?: string | null
    platform: string
    flowId: string
}

interface BackendRequestParams {
    user_id: string
    wallet_address?: string
    platform: string
    flow_id: string
}