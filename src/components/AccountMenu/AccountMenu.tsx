/**
 * Hub account button and its menu: the email the user is signed in with, and
 * Log out. One component for both headers: `mobile` only changes sizes and adds
 * the overlay. Pure UI, logic in useAccountMenu.
 */
import styles from './styles.module.css'
import { useAccountMenu } from './useAccountMenu'

const AccountMenu = ({ mobile = false }: { mobile?: boolean }) => {
    const { visible, rootRef, buttonRef, open, toggle, close, email, signOut, busy, labels } = useAccountMenu()

    if (!visible) return null

    return (
        <div ref={rootRef} className={mobile ? `${styles.account} ${styles.mobile}` : styles.account}>
            <button
                ref={buttonRef}
                id="account-btn"
                type="button"
                className={styles.button}
                aria-label={labels.account}
                aria-expanded={open}
                aria-controls="account-menu"
                onClick={toggle}
            />
            {open && (
                <>
                    {mobile && <div className={styles.overlay} aria-hidden="true" onClick={close} />}
                    <div id="account-menu" className={styles.menu}>
                        {email && <p className={styles.email} title={email}>{email}</p>}
                        <button
                            id="account-logout-btn"
                            type="button"
                            className={styles.logout}
                            disabled={busy}
                            onClick={signOut}
                        >
                            {labels.logOut}
                        </button>
                        {labels.error && <p className={styles.error} role="alert">{labels.error}</p>}
                    </div>
                </>
            )}
        </div>
    )
}

export default AccountMenu
