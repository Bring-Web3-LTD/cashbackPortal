/**
 * The country picker: a state inside the Go Shopping popup, used by both the
 * desktop and the mobile popup. Back, a title, a search field and every
 * country A to Z with its flag. Pure UI: logic in useCountryPicker.
 *
 * It fills the box its parent gives it, and only the list scrolls. The popup
 * keeps its own close button and its focus trap.
 */
import styles from './styles.module.css'
import { useCountryPicker, CountryPickerProps } from './useCountryPicker'

const CountryPicker = (props: CountryPickerProps) => {
    const { mobile } = props
    const {
        query,
        onQueryChange,
        countries,
        currentCountry,
        savingCode,
        failed,
        pick,
        onBack,
        searchRef,
        listRef,
        onListKeyDown,
        onSearchKeyDown,
        labels,
    } = useCountryPicker(props)
    // The mobile sheet already has a heading above this one
    const Title = mobile ? 'h3' : 'h2'

    return (
        <div className={`${styles.picker} ${mobile ? styles.mobile : ''}`}>
            <div className={styles.header}>
                <button
                    id="country-picker-back-btn"
                    type="button"
                    className={styles.back}
                    // A pick that is being stored cannot be walked away from
                    disabled={Boolean(savingCode)}
                    onClick={onBack}
                >
                    {labels.back}
                </button>
            </div>
            <div className={styles.intro}>
                <Title className={styles.title}>{labels.title}</Title>
                <p id="country-picker-text" className={styles.text}>{labels.text}</p>
            </div>
            <div className={styles.search}>
                <label htmlFor="country-picker-search" className="sr_only">{labels.search}</label>
                <input
                    ref={searchRef}
                    id="country-picker-search"
                    className={styles.search_input}
                    type="text"
                    inputMode="search"
                    enterKeyHint="search"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={labels.search}
                    aria-describedby="country-picker-text"
                    value={query}
                    onChange={onQueryChange}
                    onKeyDown={onSearchKeyDown}
                />
            </div>
            {/* Seen only: the status below is what a screen reader hears */}
            {savingCode &&
                <p className={styles.saving} aria-hidden="true">
                    <span className={styles.spinner} />
                    {labels.saving}
                </p>
            }
            {failed && <p className={styles.error} role="alert">{labels.error}</p>}
            {/* Always on the page, so a screen reader hears it fill in */}
            <p className={countries.length || savingCode ? 'sr_only' : styles.empty} role="status">
                {savingCode ? labels.saving : countries.length ? '' : labels.noResults}
            </p>
            <ul
                ref={listRef}
                className={styles.list}
                aria-label={labels.list}
                aria-busy={Boolean(savingCode)}
                hidden={!countries.length}
                onKeyDown={onListKeyDown}
            >
                {countries.map(({ code, name, flag }) => (
                    <li key={code}>
                        {/* aria-disabled, not disabled: a disabled button
                            would drop the keyboard focus it holds */}
                        <button
                            type="button"
                            className={`${styles.row} ${savingCode ? styles.row_waiting : ''}`}
                            aria-current={code === currentCountry ? 'true' : undefined}
                            aria-disabled={Boolean(savingCode)}
                            onClick={() => pick(code)}
                        >
                            <span className={styles.flag}>
                                {/* loading comes before src: set the other way
                                    round, some browsers start the download
                                    before they learn it is lazy */}
                                <img loading="lazy" decoding="async" src={flag} alt="" width={20} height={20} />
                            </span>
                            <span className={styles.name}>{name}</span>
                        </button>
                    </li>
                ))}
            </ul>
        </div>
    )
}

export default CountryPicker
