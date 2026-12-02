/**
 * The one save of a country pick that can be in flight, and its outcome.
 *
 * It lives outside the components on purpose. A save can take seconds (the
 * extension's worker has to wake and answer), and in that time the picker that
 * started it can be gone: the popup closed, or another retailer's popup open.
 * Every popup reads the same state here, so none of them can start a second
 * save while one is running: the extension is told about a pick exactly once.
 */
import { useSyncExternalStore } from 'react'
import { getKitCountry, setKitCountry } from '../utils/kitCountry'

interface CountrySave {
    /** The country being stored, until the extension answers. */
    savingCode: string | null
    /** The last save got no confirmation. */
    failed: boolean
}

let state: CountrySave = { savingCode: null, failed: false }
const listeners = new Set<() => void>()

const set = (next: CountrySave) => {
    state = next
    listeners.forEach(listener => listener())
}

const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => {
        listeners.delete(listener)
    }
}

/**
 * Hand the user's pick to the extension. Does nothing while another save is
 * running. When the extension stored it the page reloads: the root loader then
 * reads the kit's country and verifies again with it, which is what changes
 * the asset and the offers. It reloads even when the popup was closed
 * meanwhile, or the page would go on showing the old country's asset.
 *
 * A pick of the country the popup already shows is stored too: the shown
 * country comes from the server's answer and may never have been declared (the
 * detected one), or may differ from what the extension holds. The page already
 * shows that country's asset, so there is no reload then: `onUnchanged` runs.
 */
export const saveCountry = (extensionId: string | null, code: string, shownCountry: string | null, onUnchanged?: () => void) => {
    if (state.savingCode) return
    set({ savingCode: code, failed: false })
    void setKitCountry(extensionId, code, shownCountry)
        // No answer in time does not mean the pick was lost: the kit may have
        // stored it and answered late. Ask once what it holds before telling
        // the user it was not saved.
        .then(stored => stored ?? getKitCountry(extensionId).then(held => (held === code ? held : undefined)))
        .then(stored => {
            if (!stored) return set({ savingCode: null, failed: true })
            if (code === shownCountry) {
                set({ savingCode: null, failed: false })
                return onUnchanged?.()
            }
            // Still "saving" from here to the reload, so nothing can be
            // picked in between
            window.location.reload()
        })
}

/** Forget a failed save, once its message has been shown. */
export const clearCountrySaveError = () => {
    if (state.failed && !state.savingCode) set({ savingCode: null, failed: false })
}

export const useCountrySave = () => useSyncExternalStore(subscribe, () => state)
