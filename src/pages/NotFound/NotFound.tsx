/*
 * What every unknown path renders, inside the normal layout: "Page not found"
 * with a link home in standalone mode, the generic error text inside a
 * wrapper's iframe. One view for desktop and mobile: it is a title, a line and
 * a link, and its styles read both theme cascades. Pure UI, logic in
 * useNotFound.
 */
import { Link } from '../../utils/carryParams'
import MobileLegalBar from '../../components/LegalBar/LegalBar.mobile'
import { useNotFound } from './useNotFound'
import styles from './styles.module.css'

const NotFound = () => {
    const { Heading, showHome, showLegalBar, labels } = useNotFound()

    return (
        <>
            <main className={styles.container} data-testid="not-found">
                <Heading className={styles.title}>{labels.title}</Heading>
                <p className={styles.text}>{labels.text}</p>
                {showHome && (
                    <Link id="not-found-home-btn" className={styles.home} to="/">
                        {labels.home}
                    </Link>
                )}
            </main>
            {showLegalBar && <MobileLegalBar />}
        </>
    )
}

export default NotFound
