# CLAUDE.md

Rules for every change in this repo. GDPR and accessibility sections are mandatory, not advisory.

This repo is public. Describe only what the portal itself does, here and in comments, commits and pull requests: never how the backend works inside. Some older comments still do: do not copy or extend them.

## Project

- Cashback Portal: React 18 + Vite + TypeScript, CSS Modules. Runs hosted or inside a partner iframe (see README.md).
- Most components have a desktop `X.tsx` and a mobile `X.mobile.tsx`. Every rule below applies to both. Update both.
- i18n: react-i18next. Strings live in `public/<PLATFORM>/translations/<lang>.json`. Never hardcode user-facing text; use `t('key', 'Fallback')`.
- Checks: `yarn lint` and `yarn build`. No test runner and no jsx-a11y lint, so the checklists below are the enforcement.
- Logic vs UI: `useX.ts` holds state, effects, queries, handlers and resolved `t()` labels; `X.tsx` only renders. No `useState`/`useEffect`/`useQuery`/`t()` in a `.tsx`.

## GDPR / privacy

Personal data this app handles (wallet addresses are pseudonymous personal data under GDPR):

| Data | Where | Purpose |
| --- | --- | --- |
| `walletAddress` | session (from `fetchToken`), analytics payload | identify user for cashback/claims |
| `userId` (UUID) | `localStorage` key `bring_<platform>_id` via `src/utils/getUserId.ts`; analytics payload | stable per-browser id |
| `flowId` (UUID) | memory, analytics payload; with the campaign id, in the app link and QR code of the "open in the app" screen (`src/components/OpenInApp`), which go to the platform's own app | per-session correlation, kept when the visit moves to the app |
| session JWT | URL query param, memory | the user's session |
| page URL (no query string) / path / title | analytics `page_view` | usage analytics |
| entry source: the app, `mobile_browser` or `desktop` (only platforms that work inside their own app) | analytics, on the first `page_view` of an open and on the taps of the "open in the app" screen; nothing more about the device | count opens inside and outside the app |
| kit `userId` (CAB only) | memory (`WalletProvider`), asked from the extension kit on load (`GET_USER_ID` / `USER_ID` messages); sent instead of `walletAddress` | identify a CAB user, who has no wallet |
| country of residence (rewards platforms) | memory only; on the CAB asked from the extension kit (`GET_COUNTRY_OF_RESIDENCE` / `COUNTRY_OF_RESIDENCE` messages, `src/utils/kitCountry.ts`) and sent back to it on activation when the kit has none, and when the user picks another one (`SET_COUNTRY_OF_RESIDENCE`); sent to Bring only by the existing calls in `src/api/` that take it, do not add it to others; never stored by the portal (except the landing page's pick, `rh_declared_country` below), never in analytics. The picker's flags are files of the build (`circle-flags` package), no third-party request | the asset the user earns in, and whether the portal is available to them, depend on their country |
| session cookies | HttpOnly: the portal never reads them, only sends them (`credentials: 'include'`), and only in hub and standalone mode (`src/api/request.ts`, `src/api/checkPortal.ts`) | identify a hub user who has no wallet |
| `email` | memory only: typed by the user to sign in or to pair a wallet, or read from the loader data and shown in the Hub account menu; sent to Bring only for those two (`src/api/signIn.ts`, `src/api/pair.ts`); never stored, never in analytics | email sign-up / sign-in; pair a wallet with the account; show the user which account they are signed in with |
| `rh_flow_id`, `rh_click_id`, `rh_campaign_id` | `sessionStorage` (`src/utils/flow.ts`, `clickId.ts`, `campaignId.ts`), cleared when the tab closes; sent on the sign-in calls and the funnel events (`src/utils/rhAnalytics.ts`), the latter only with a campaign id; `rh_campaign_id` also on the standalone portal check (`src/api/checkPortal.ts`). The default campaign's id is stored but never sent: use the `campaignId` export, not the stored value | tie one sign-in visit together and to the campaign it came from; not redirect a visitor to the landing page twice |
| `rh_declared_country` | `sessionStorage` (`src/utils/declaredCountry.ts`), from the landing page's `?residence=` (always removed from the address bar on load), cleared after the first signed-in check and when the tab closes; sent to Bring only on the standalone portal check (`src/api/checkPortal.ts`); never in analytics | save the country the user declared on the landing page as their country of residence |

Rules:

1. **Data minimisation.** Send and store only what the feature needs. Never add email, IP, user agent, geolocation, device fingerprint, or raw user input to analytics or storage. New analytics fields must be justified in the PR description.
2. **No new client-side persistence** (localStorage, sessionStorage, cookies, IndexedDB) unless strictly necessary. Prefer in-memory state. If unavoidable, add a row to the table above with key, purpose, and when it is cleared.
3. **No third-party trackers or SDKs** (GA, Mixpanel, Hotjar, Sentry, pixels, remote fonts, external CDNs). Analytics goes only through `src/api/analytics.ts` to the Bring backend, stays first-party, and measures only portal usage. That keeps it inside the audience-measurement exemption that lets us run without consent.
4. **Never log personal data.** No `console.log`/`console.error` containing walletAddress, userId, JWT, signatures, or decoded token payloads. Strip them before logging errors.
5. **Tokens stay in memory.** The JWT arrives in the URL; never copy it into storage, analytics, or logs. Never forward it to a non-Bring origin.
6. **`postMessage` always uses an explicit target origin.** Never `'*'`. Validate `event.data.action` before acting on incoming messages.
7. **Privacy and Terms links** (`privacy`, `bringTou` from the session) must stay visible and reachable on every page and theme. Do not hide them behind breakpoints.
8. **No consent banner, by design.** This portal must stay consent-free, so it may only do strictly necessary processing. Anything that would legally require consent is out of scope: marketing, profiling, cross-site tracking, third-party cookies, non-essential storage. Reject such requests and say why; do not add a consent UI to unlock them.
9. **Respect geo gating.** Honour `isCountryAvailable`; do not add a way around it.
10. **Erasure path.** Anything stored client-side that is tied to a wallet must be clearable on disconnect.

## Accessibility (WCAG 2.2 AA)

1. **Semantics.** `<button>` for actions, `<a href>` for navigation. No `div`/`span` with `onClick`. Only exception: overlay backdrops, which must be `aria-hidden="true"` and have a keyboard alternative (Escape or a real close button).
2. **Keyboard.** Every interactive element works with Tab, Enter, Space, and Escape. Custom widgets (cards, chips, suggestions) need `tabIndex={0}` plus `onKeyDown`, or better, become a real `<button>`.
3. **Focus visible.** Buttons and links get the shared ring from `src/globals.css`; do not restyle it per component unless the design needs to. Never `outline: none` without a `:focus-visible` replacement of at least 2px and 3:1 contrast in both themes. Exceptions: text fields the design draws with no focus state (email, code boxes), where the caret marks focus, and containers focused only by script (`tabIndex={-1}`).
4. **Modals.** `role="dialog"`, `aria-modal="true"`, and a name (`aria-label` or `aria-labelledby` the title). Focus moves inside on open, Tab stays inside, Escape closes, focus returns to the trigger on close: all of that is `src/hooks/useDialogFocus.ts`. Desktop dialogs get it by using `Modal` (pass `label`); a mobile sheet calls the hook itself.
5. **Images and icons.** Meaningful `<img>` gets a descriptive `alt` (retailer name, not "logo"). Decorative images get `alt=""`. Icon-only buttons get a translated `aria-label`, e.g. `aria-label={t('close', 'Close')}`; `alt="x-mark"` is not a name.
6. **Contrast.** 4.5:1 for body text, 3:1 for large text and UI borders/icons. Verify in both dark and light themes. Never convey state by colour alone; add text or an icon.
7. **Text scaling.** Layout must survive 200% zoom. Use `rem` for type; avoid fixed-height containers that clip text.
8. **Forms and search.** Every input has a `<label>` or `aria-label`. Errors use `aria-describedby` and `role="alert"`; where the design shows an error with no text, add the text with the global `sr_only` class. Autocomplete follows the combobox pattern: `role="combobox"`, `aria-expanded`, `aria-controls`, arrow-key navigation.
9. **Motion.** Gate framer-motion, Swiper autoplay, and Rive animations behind `prefers-reduced-motion: reduce` (CSS `@media` or framer's `useReducedMotion()`). No auto-advancing content without a pause control.
10. **Structure.** One `<h1>` per page, no skipped heading levels, landmarks (`<main>`, `<header>`, `<nav>`). Live values such as countdowns and claim status use `aria-live="polite"`.
11. **Touch targets.** Minimum 24x24 CSS px everywhere, 44x44 in `.mobile.tsx` variants.
12. **Language.** Keep `<html lang>` in sync with the active i18n language.

## Before finishing any UI change

- [ ] `yarn lint` and `yarn build` pass
- [ ] Tab through the feature: every control reachable, focus visible, Escape closes modals, focus returns to the trigger
- [ ] Every button has an accessible name, every image has correct `alt`, dialogs have a title
- [ ] Both desktop and `.mobile.tsx` variants updated
- [ ] No new storage keys, analytics fields, or logs containing personal data
- [ ] New strings added to the translation JSON, not hardcoded
- [ ] New or rewritten components split into `useX.ts` + a view with no hooks or `t()`
