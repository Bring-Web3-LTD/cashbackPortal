/**
 * Desktop header: title (with the platform's own logo in the hub, if any) and the help
 * actions, which collapse into an overflow menu when the bar narrows.
 * Pure UI — logic in useHeaderDesktop.
 */
import styles from './styles.module.css'
import { Link } from '../../utils/carryParams'
import AccountMenu from '../AccountMenu/AccountMenu'
import ExplainModal from '../Modals/ExplainModal/ExplainModal'
import { useHeaderDesktop, type Action } from './useHeaderDesktop'

const Header = () => {
    const {
        isHub,
        hubLogoSrc,
        scrolled,
        skipToMain,
        helpRef,
        menuOpen,
        toggleMenu,
        closeMenu,
        explainOpen,
        closeExplain,
        barActions,
        menuActions,
        labels,
    } = useHeaderDesktop()

    const renderAction = (action: Action, className: string, suffix: string) => (
        // External links get a plain <a>: Link would add the portal's search params.
        action.to && action.external ? (
            <a
                key={action.key}
                id={`header-${action.key}-${suffix}`}
                href={action.to}
                className={className}
                onClick={closeMenu}
                target="_blank"
                rel="noopener noreferrer"
            >
                {action.label}
            </a>
        ) : action.to ? (
            <Link
                key={action.key}
                id={`header-${action.key}-${suffix}`}
                to={action.to}
                className={className}
                onClick={closeMenu}
            >
                {action.label}
            </Link>
        ) : (
            <button
                key={action.key}
                id={`header-${action.key}-${suffix}`}
                className={className}
                onClick={() => { action.onClick?.(); closeMenu() }}
            >
                {action.label}
            </button>
        )
    )

    const title = <h1 className={styles.title}>{labels.title}</h1>

    return (
        <header className={[
            styles.header,
            isHub ? styles.hub : styles.in_app,
            scrolled ? styles.scrolled : '',
        ].filter(Boolean).join(' ')}>
            {/* First tab stop on every page: lets a keyboard user jump past
                the header straight to the page. Drawn only while focused. */}
            <a id="skip-to-main" className={styles.skip} href="#main-content" onClick={skipToMain}>
                {labels.skipToMain}
            </a>
            {isHub ? (
                <div className={styles.brand}>
                    <img
                        className={styles.wallet_logo}
                        src={hubLogoSrc}
                        alt=""
                        onError={(e) => { e.currentTarget.hidden = true }}
                    />
                    {title}
                </div>
            ) : title}
            <div className={styles.side}>
                <div className={styles.help} ref={helpRef}>
                    <nav className={styles.actions}>
                        {barActions.map(action => renderAction(action, styles.btn, 'link'))}
                    </nav>
                    <button
                        id="header-more-btn"
                        className={styles.more}
                        aria-label={labels.moreActions}
                        aria-haspopup="menu"
                        aria-expanded={menuOpen}
                        onClick={toggleMenu}
                    >
                        <span className={styles.dots} />
                    </button>
                    {menuOpen && (
                        <div className={styles.menu} role="menu">
                            {menuActions.map(action => renderAction(action, styles.menu_row, 'row'))}
                        </div>
                    )}
                </div>
                <AccountMenu />
            </div>
            <ExplainModal open={explainOpen} closeFn={closeExplain} />
        </header>
    )
}

export default Header
