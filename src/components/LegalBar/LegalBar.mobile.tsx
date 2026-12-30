/**
 * Mobile legal links: a plain footer at the end of a page. Each mobile page
 * scrolls inside its own box (the sheets are fixed over Home), so every page
 * renders this as the last child of its scroller rather than the outlet
 * rendering it once. Pure UI, logic in useLegalBar.
 *
 * No ids on the links, unlike the desktop bar: Home stays mounted behind the
 * sheets, so two of these can be on the page.
 */
import styles from './styles.mobile.module.css'
import { useLegalBar } from './useLegalBar'

const MobileLegalBar = () => {
    const { privacy, bringTou, visible, labels } = useLegalBar()

    if (!visible) return null

    return (
        <footer className={styles.bar}>
            {privacy ?
                <a href={privacy} target='_blank' rel='noreferrer' className={styles.link}>
                    {labels.privacy}
                </a>
                : null}
            {bringTou ?
                <a href={bringTou} target='_blank' rel='noreferrer' className={styles.link}>
                    {labels.termsOfUse}
                </a>
                : null}
        </footer>
    )
}

export default MobileLegalBar
