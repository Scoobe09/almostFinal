import Button from "@/components/ui/Button";

function formatRole(role) {
    switch ((role || "").toUpperCase()) {
        case "ADMIN":
            return "Администратор";
        case "MODERATOR":
            return "Модератор";
        case "USER":
            return "Пользователь";
        default:
            return "Пользователь";
    }
}

function getUserInitials(user) {
    const source = user?.name || user?.email || "";
    const parts = source.trim().split(/\s+/).filter(Boolean);
    return parts.slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "T1";
}

export default function AppLayout({ title, subtitle, user, role, onLogout, isLoggingOut = false, children }) {
    const isEmailVerified = user?.isAccountVerified === true;

    return (
        <main className="app-shell">
            <header className="app-shell__topbar">
                <div className="app-shell__brand">
                    <div className="app-shell__logo">T1</div>
                    <div className="app-shell__brand-copy">
                        <h1>{title}</h1>
                    </div>
                </div>

                <div
                    className="app-shell__security"
                    aria-label={isEmailVerified ? "Аккаунт авторизован" : "Почта не подтверждена"}
                >
                    <div
                        className={`app-shell__auth-chip ${
                            isEmailVerified ? "app-shell__auth-chip--verified" : "app-shell__auth-chip--pending"
                        }`}
                    >
                        <span className="app-shell__auth-icon" aria-hidden="true">
                            {isEmailVerified ? (
                                <svg viewBox="0 0 24 24">
                                    <path d="M12 3 5.5 5.7v5.5c0 4.2 2.7 8 6.5 9.8 3.8-1.8 6.5-5.6 6.5-9.8V5.7L12 3Z" />
                                    <path d="m9.1 12 1.8 1.8 4.1-4.1" />
                                </svg>
                            ) : (
                                <svg viewBox="0 0 24 24">
                                    <circle cx="12" cy="12" r="8.5" />
                                    <path d="M12 7.8v5.1M12 16h.01" />
                                </svg>
                            )}
                        </span>
                        <span className="app-shell__auth-copy">
                            <strong>{isEmailVerified ? "Авторизован" : "Не авторизован"}</strong>
                            <small>{isEmailVerified ? "Защищённая сессия" : "Почта не подтверждена"}</small>
                        </span>
                    </div>

                    <span
                        className={`app-shell__online-chip ${
                            isEmailVerified ? "app-shell__online-chip--verified" : "app-shell__online-chip--pending"
                        }`}
                    >
                        <span aria-hidden="true" />
                        {isEmailVerified ? "Онлайн" : "Ожидает подтверждения"}
                    </span>
                </div>

                <div className="app-shell__meta">
                    <div className="app-shell__meta-row">
                        <div className="app-shell__user">
                            <span className="app-shell__user-avatar" aria-hidden="true">{getUserInitials(user)}</span>
                            <span className="app-shell__user-copy">
                                <span className="app-shell__user-heading">
                                    <span className="app-shell__user-name">{user?.name || "Пользователь"}</span>
                                    <span className="app-shell__user-role">{formatRole(role)}</span>
                                </span>
                                <span className="app-shell__user-email">{user?.email || "Почта не указана"}</span>
                            </span>
                        </div>

                        <div className="app-shell__actions">
                            <div className="app-shell__logout-wrap">
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={onLogout}
                                    isLoading={isLoggingOut}
                                    aria-label="Выйти"
                                >
                                    <svg viewBox="0 0 24 24" aria-hidden="true">
                                        <path d="M10 5H6.8A1.8 1.8 0 0 0 5 6.8v10.4A1.8 1.8 0 0 0 6.8 19H10" />
                                        <path d="m15 16 4-4-4-4M19 12H9" />
                                    </svg>
                                    <span className="app-shell__logout-label">Выйти</span>
                                </Button>
                            </div>
                        </div>
                    </div>
                    <span className="app-shell__subtitle">{subtitle}</span>
                </div>
            </header>

            <section className="app-shell__body">{children}</section>
        </main>
    );
}
