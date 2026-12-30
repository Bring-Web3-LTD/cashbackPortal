/*
 * Mobile FAQ — bottom-sheet overlay. Pure UI — logic in useFaqPage.
 */
import MobileHeader from '../../components/Header/Header.mobile'
import MobileFaqItem from '../../components/FaqItem/FaqItem.mobile'
import MobileLegalBar from '../../components/LegalBar/LegalBar.mobile'
import MobileHome from '../Home/Home.mobile'
import { useFaqPage } from './useFaqPage'
import styles from './styles.mobile.module.css'

const SKELETON_COUNT = 7

const MobileFaq = () => {
    const { labels, faq, indentationMark, isLoading, openId, close, onToggle, openSupport } =
        useFaqPage()

    return (
        <div className={styles.root} data-testid="mobile-faq">
            <div className={styles.behind} aria-hidden="true">
                <MobileHome />
            </div>
            <div className={styles.darken} aria-hidden="true" onClick={close} />
            <div className={styles.sheet} role="dialog" aria-modal="true">
                <MobileHeader title={labels.title} onClose={close} />
                <main className={styles.content}>
                    {isLoading ? (
                        <div className={styles.list} aria-hidden="true">
                            {Array.from({ length: SKELETON_COUNT }).map((_, i) => (
                                <span key={i} className={styles.skeletonItem}>
                                    <span className={styles.skeletonBar} />
                                </span>
                            ))}
                        </div>
                    ) : (
                        <>
                        <p className={styles.intro}>
                            {labels.intro}
                        </p>
                        <div className={styles.body}>
                            <div className={styles.list}>
                                {faq.map((item) => (
                                    <MobileFaqItem
                                        key={item.id}
                                        id={item.id}
                                        question={item.question}
                                        answer={item.answer}
                                        links={item.links ?? []}
                                        indentationMark={indentationMark}
                                        isOpen={openId === item.id}
                                        onToggle={() => onToggle(item.id)}
                                    />
                                ))}
                            </div>
                            <div className={styles.contact}>
                                <p className={styles.contactText}>{labels.didntFind}</p>
                                <button
                                    type="button"
                                    className={styles.contactBtn}
                                    onClick={openSupport}
                                >
                                    {labels.contactUs}
                                </button>
                            </div>
                        </div>
                        </>
                    )}
                    <MobileLegalBar />
                </main>
            </div>
        </div>
    )
}

export default MobileFaq
