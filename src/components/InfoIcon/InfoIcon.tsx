/** Decorative "i" in a circle. Takes the text color, so it suits every theme. */
const InfoIcon = ({ className }: { className?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 11v5.5" />
        <path d="M12 7.5v.01" strokeWidth="2" />
    </svg>
)

export default InfoIcon
