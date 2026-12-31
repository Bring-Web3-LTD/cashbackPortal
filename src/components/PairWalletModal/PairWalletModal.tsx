import styles from './styles.module.css'
import Modal from '../Modal/Modal'
import StatusModal from '../Modals/StatusModal/StatusModal'
import LoginModal from '../Modals/LoginModal/LoginModal'
import { ComponentProps } from 'react'
import Icon from '../Icon/Icon'
import { usePairWalletModal } from './usePairWalletModal'

const shellOverrides = {
    '--custom-modal-bg': 'var(--modal-popup-frame-bg, var(--modal-bg))',
    '--custom-modal-radius': 'var(--modal-popup-radius, var(--modal-radius))',
}

type Props = Omit<ComponentProps<typeof Modal>, 'children' | 'label'>

const PairWalletModal = ({ open, closeFn }: Props) => {
    // Flow, validation and the API round-trips are shared with the mobile
    // sheet; only this view is desktop-specific.
    const {
        step, busy,
        email, setEmail, emailErrorKey, emailError, canSubmitEmail, continueWithGoogle,
        code, codeLength, codeErrorKey, codeError, codeInvalid, canSubmitCode,
        resendCode, resendIn,fatalErrorKey, goToEmail,
        loginOpen, connectWallet, closeLogin,
        digitRefs, handleDigitChange, handleDigitKeyDown, digitLabel,
        isCode, submit, labels,
    } = usePairWalletModal(open)

    // Swapped in, not stacked: two Modals would double-dim and each emit its
    // own POPUP_OPENED. The hook's state survives, so connecting resumes.
    if (loginOpen) {
        return (
            <LoginModal
                open={open}
                onConnect={connectWallet}
                closeFn={closeLogin}
            />
        )
    }

    // Both outcomes are already drawn as StatusModal cards; the 'paired' one
    // ignores messageKey/onRetry, so neither needs guarding by step.
    if (step === 'success' || step === 'error') {
        return (
            <StatusModal
                open={open}
                closeFn={closeFn}
                status={step === 'success' ? 'paired' : 'pairFailed'}
                messageKey={fatalErrorKey}
                onRetry={goToEmail}
            />
        )
    }

    return (
        <Modal
            open={open}
            label={isCode ? labels.enterCode : labels.pairWallet}
            closeFn={closeFn}
            className={styles.overlay}
            contentClassName={`${styles.shell} ${isCode ? styles.shell_code : styles.shell_email}`}
            closeBtnClassName={styles.close}
            style={shellOverrides}
        >
            <div className={styles.header} />
            <form className={styles.form} onSubmit={submit}>
                {isCode ? (
                    <div className={styles.content_code}>
                        <div className={styles.code_title}>{labels.enterCode}</div>
                        <div className={styles.code_group}>
                            <div className={styles.otp_wrap}>
                            <div className={styles.otp} role="group" aria-label={labels.enterCode}>
                                {Array.from({ length: codeLength }, (_, i) => (
                                    <input
                                        key={i}
                                        aria-label={digitLabel(i)}
                                        aria-invalid={codeInvalid}
                                        aria-describedby={codeErrorKey ? 'pair-wallet-code-error' : undefined}
                                        ref={el => { digitRefs.current[i] = el }}
                                        className={[
                                            styles.otp_box,
                                            code[i] ? styles.otp_box_filled : '',
                                            codeInvalid ? styles.otp_box_error : '',
                                        ].filter(Boolean).join(' ')}
                                        // A number input would bring spinners and
                                        // let `e`/`+` through; the mode is what
                                        // raises the numeric soft keyboard.
                                        type="text"
                                        inputMode="numeric"
                                        autoComplete="one-time-code"
                                        // The whole code, not 1: the browser
                                        // truncates a paste to maxLength before
                                        // onChange sees it, and useOtpInputs
                                        // needs the full string to spread across
                                        // the boxes. The rendered value stays one
                                        // character because `code[i]` is.
                                        maxLength={codeLength}
                                        value={code[i] ?? ''}
                                        onChange={e => handleDigitChange(i, e.target.value)}
                                        onKeyDown={e => handleDigitKeyDown(i, e)}
                                    />
                                ))}
                            </div>
                                {codeErrorKey && <div id="pair-wallet-code-error" className={styles.error} role="alert">{codeError}</div>}
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className={styles.content}>
                        <div className={styles.title}>{labels.pairWallet}</div>
                        {/* Google's branding guidelines fix the fill, border,
                            radius and type, so this button is not themed. */}
                        <button
                            id="pair-wallet-google-btn"
                            type="button"
                            className={styles.google}
                            disabled={busy}
                            onClick={continueWithGoogle}
                        >
                            <Icon className={styles.google_logo} name="google.svg" alt="" />
                            <span className={styles.google_label}>{labels.signInWithGoogle}</span>
                        </button>
                        <div className={styles.divider}>
                            <span className={styles.divider_line} />
                            <span className={styles.divider_label}>{labels.or}</span>
                            <span className={styles.divider_line} />
                        </div>
                        <input
                            id="pair-wallet-email"
                            className={`${styles.input} ${emailErrorKey ? styles.input_error : ''}`}
                            type="email"
                            inputMode="email"
                            autoComplete="email"
                            placeholder={labels.emailPlaceholder}
                            aria-label={labels.emailPlaceholder}
                            aria-invalid={Boolean(emailErrorKey)}
                            aria-describedby={emailErrorKey ? 'pair-wallet-email-error' : undefined}
                            value={email}
                            onChange={e => setEmail(e.target.value)}
                        />
                        {/* Read out, not drawn: the design shows a bad email
                            as a red field with no message. */}
                        {emailErrorKey && <span id="pair-wallet-email-error" className="sr_only" role="alert">{emailError}</span>}
                    </div>
                )}
                <div className={`${styles.footer} ${isCode ? styles.footer_code : ''}`}>
                    <button
                        id="pair-wallet-submit-btn"
                        type="submit"
                        className={styles.btn}
                        disabled={busy || (isCode ? !canSubmitCode : !canSubmitEmail)}
                    >
                        {labels.submit}
                    </button>
                    {isCode && (
                        <>
                            <button
                                id="pair-wallet-resend-btn"
                                type="button"
                                className={styles.resend}
                                disabled={busy || resendIn > 0}
                                onClick={resendCode}
                            >
                                {labels.resendCode}
                            </button>
                            {/* Read out once, when a resend is allowed again:
                                reading every second would drown the form. */}
                            <span className="sr_only" role="status">{resendIn > 0 ? '' : labels.resendCode}</span>
                        </>
                    )}
                </div>
            </form>
        </Modal>
    )
}

export default PairWalletModal
