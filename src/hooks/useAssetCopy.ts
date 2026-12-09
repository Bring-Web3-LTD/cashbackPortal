import { useRouteLoaderData } from 'react-router-dom'

/**
 * Translation options for copy that names the user's asset. The token lists the user's
 * asset first (it follows the country of residence). `context` picks a key's variant for
 * that asset when the translation has one (`welcomeText_PAXG`: the gold copy), and the
 * plain key gets the symbol as `{{symbol}}`.
 */
export const useAssetCopy = () => {
    const root = useRouteLoaderData('root') as LoaderData | undefined
    const symbol = root?.cryptoSymbols?.[0] ?? ''
    return { context: symbol, symbol }
}
