import { useLocation, useMatches, useRouteLoaderData } from 'react-router-dom';
import { Navigate } from '../utils/carryParams';
import { AnalyticsProvider } from '../context/AnalyticsContext';
import { MAINTENANCE_MODE, STANDALONE } from '../config';
import '../utils/i18n'
import { useSignedIn } from '../api/request';
import { WalletProvider } from '../context/WalletAddressContext';
import { ClaimProvider } from '../context/ClaimContext';
import Maintenance from '../pages/Maintenance/Maintenance';
import Register from '../pages/Register/Register';
import DesktopOutlet from './DesktopOutlet';
import MobileOutlet from './MobileOutlet';
import AppGate from './AppGate';
import LegalBar from '../components/LegalBar/LegalBar';
import BackToTop from '../components/BackToTop/BackToTop';
import GeoBlockOverlay from '../components/GeoBlockOverlay/GeoBlockOverlay';
import styles from './Layout.module.css';

// What analytics gets as the page path of every unknown URL, instead of the
// typed path.
const NOT_FOUND_PATH = '/404';

/**
 * Root layout. Hosts the shared providers (Wallet, Analytics) once for both
 * platforms; only the route outlet is split — DesktopOutlet vs MobileOutlet.
 */
const Layout = () => {
    const location = useLocation();
    const data = useRouteLoaderData('root') as LoaderData;

    const { platform } = data;
    const signedIn = useSignedIn();
    // Only the catch-all route has a '*' param
    const matches = useMatches();
    const notFound = matches[matches.length - 1]?.params['*'] !== undefined;

    if (MAINTENANCE_MODE) {
        return (
            <Maintenance />
        );

    }

    // Not live in the user's country (TODO#802): the page still renders behind
    // the overlay, inert, so nothing behind it can be clicked, focused or read
    const geoBlocked = data.isCountryAvailable === false;
    const withGeoBlock = (page: JSX.Element) => geoBlocked
        ? <>
            <div className={styles.geoBlocked} {...{ inert: '' }}>{page}</div>
            <GeoBlockOverlay mobile={data.useMobilePortal} />
        </>
        : page;

    // No identity, no portal: standalone users sign in by email, and the token
    // says whether a verified session issued it. A session that dies later (the
    // refresh answered 401) brings the same screen back.
    if (STANDALONE && (data.loginType !== 'email' || signedIn === false)) {
        // The sign-in screen reports its own URL to analytics, and an unknown
        // path is whatever was typed: sign in from the home page instead. The
        // search params (campaign, flow) are kept.
        if (notFound) return <Navigate to="/" replace />;
        return withGeoBlock(<Register />);
    }

    return withGeoBlock(
        <WalletProvider
            initialWalletAddress={data.walletAddress}
            initIsTester={data.isTester}
            initialWalletName={data.walletName}
            initialWalletEmoji={data.walletEmoji}
            initialCouponsIframeSrc={data.couponsIframeSrc ?? undefined}
            mode={data.useMobilePortal ? 'mobile' : 'desktop'}
        >
            <AnalyticsProvider
                platform={platform}
                location={notFound ? NOT_FOUND_PATH : location.pathname}
                flowId={data.flowId}
                userId={data.userId}
            >
                <AppGate>
                    {data.useMobilePortal
                        ? <MobileOutlet pathname={location.pathname} />
                        /* Desktop only: the mobile tree runs its own claim flow. */
                        : <ClaimProvider>
                            <div className={styles.screen}>
                                <DesktopOutlet pathname={location.pathname} />
                                <LegalBar />
                                <BackToTop />
                            </div>
                        </ClaimProvider>}
                </AppGate>
            </AnalyticsProvider>
        </WalletProvider>
    );
};

export default Layout;