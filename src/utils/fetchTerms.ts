const TIMEOUT_MS = 10_000
const RETRY_DELAY_MS = 1000

const load = async (url: string): Promise<string> => {
    const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (!response.ok) throw new Error(`Request failed: ${response.status}`)
    return response.text()
}

/** Tries once more when the connection failed, which fetch reports as a TypeError. */
const fetchTerms = (url: string): Promise<string> => load(url).catch(async (error) => {
    if (!(error instanceof TypeError)) throw error
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS))
    return load(url)
})

const shared = new Map<string, Promise<string>>()

/**
 * For the general terms, which are the same for every store: loaded once per
 * page. A failed load is not kept, so the next call tries again.
 */
export const fetchSharedTerms = (url: string): Promise<string> => {
    let terms = shared.get(url)
    if (!terms) {
        terms = fetchTerms(url).catch((error) => {
            shared.delete(url)
            throw error
        })
        shared.set(url, terms)
    }
    return terms
}

export default fetchTerms
