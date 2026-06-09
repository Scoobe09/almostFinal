export default function Button({
                                   children,
                                   type = "button",
                                   variant = "primary",
                                   size = "md",
                                   block = false,
                                   isLoading = false,
                                   disabled = false,
                                   ...props
                               }) {
    const className = [
        "button",
        `button--${variant}`,
        `button--${size}`,
        block ? "button--block" : "",
    ]
        .filter(Boolean)
        .join(" ");

    return (
        <button type={type} className={className} disabled={disabled || isLoading} {...props}>
            {isLoading ? <span className="button__loader" aria-hidden="true" /> : null}
            <span>{children}</span>
        </button>
    );
}