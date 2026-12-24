/**
 * `url` only when it is an absolute https address, else undefined.
 *
 * For addresses from the session that reach an `href` or an iframe `src`: both
 * are injection sinks (a javascript: URL would run in the portal's origin), so
 * the scheme is allowlisted even though the value arrives in a verified token.
 * Parsed with the URL API so the check matches how the browser will actually
 * interpret the string.
 */
export const safeHttpsUrl = (url?: string | null): string | undefined => {
    if (!url) return undefined
    try {
        return new URL(url).protocol === 'https:' ? url : undefined
    } catch {
        return undefined
    }
}
