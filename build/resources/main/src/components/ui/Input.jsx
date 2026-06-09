export default function Input({ label, error, hint, className = "", ...props }) {
    return (
        <label className={`input-field ${className}`.trim()}>
            {label ? <span className="input-field__label">{label}</span> : null}
            <input className={`input-field__control ${error ? "input-field__control--error" : ""}`} {...props} />
            {error ? <span className="input-field__message input-field__message--error">{error}</span> : null}
            {!error && hint ? <span className="input-field__message">{hint}</span> : null}
        </label>
    );
}