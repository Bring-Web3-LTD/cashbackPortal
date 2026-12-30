/**
 * Logic hook for the page an unknown path renders: its labels, heading level
 * and whether it offers the way home, so the view stays pure UI.
 *
 * Standalone, the user owns the address bar, so a wrong path is theirs to fix:
 * "Page not found" and a link home. Inside a wrapper's iframe the user never
 * typed the path, the wrapper did, so they get the generic error text.
 */
import { useRouteLoaderData } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { STANDALONE } from '../../config'

export const useNotFound = () => {
    const { t } = useTranslation()
    const { useMobilePortal } = useRouteLoaderData('root') as LoaderData

    return {
        // The desktop header already holds the page's h1; the mobile tree has
        // no header on this page.
        Heading: (useMobilePortal ? 'h1' : 'h2') as 'h1' | 'h2',
        // The desktop layout docks its own legal bar on every page.
        showLegalBar: useMobilePortal,
        showHome: STANDALONE,
        labels: STANDALONE
            ? {
                title: t('notFoundTitle', 'Page not found'),
                text: t('notFoundText', 'The page you are looking for does not exist.'),
                home: t('notFoundHome', 'Back to home'),
            }
            : {
                title: t('errorGenericTitle', 'Something went wrong.'),
                text: t('errorGenericText', 'Please try again later'),
                home: '',
            },
    }
}
