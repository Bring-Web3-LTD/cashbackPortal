import styles from './LegalLinks.module.css'

// The under-button legal note: the consent sentence with the Terms of Use, then
// the Privacy link. The dot keeps Privacy out of what the click agrees to.
// Without `text`, only the two links.
export default function LegalLinks({
  text,
  termsText,
  termsHref,
  privacyText,
  privacyHref,
}: {
  text?: string
  termsText: string
  termsHref: string
  privacyText: string
  privacyHref: string
}) {
  return (
    <p className={styles.legal}>
      {text}{' '}
      <a href={termsHref} target="_blank" rel="noreferrer">{termsText}</a>
      <span className={styles.dot} aria-hidden="true">·</span>
      <a href={privacyHref} target="_blank" rel="noreferrer">{privacyText}</a>
    </p>
  )
}
