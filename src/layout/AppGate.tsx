/**
 * Shows the portal, or, when it is open outside the app the platform works in,
 * the way into that app instead. The portal is not mounted then, so it loads
 * nothing and nothing behind the screen can be reached.
 */
import { ReactNode, useContext } from 'react'
import { WalletContext } from '../context/WalletAddressContext'
import OpenInApp from '../components/OpenInApp/OpenInApp'

const AppGate = ({ children }: { children: ReactNode }) => {
    const openInApp = useContext(WalletContext)?.openInApp

    return openInApp ? <OpenInApp {...openInApp} /> : <>{children}</>
}

export default AppGate
