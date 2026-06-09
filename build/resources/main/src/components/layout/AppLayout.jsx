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

export default function AppLayout({ title, subtitle, user, role, onLogout, isLoggingOut = false, children }) {
    return (
        <main className="app-shell">
            <header className="app-shell__topbar">
                <div className="app-shell__brand">
                    <div className="app-shell__logo">T1</div>
                    <div>
                        <span className="section-eyebrow">Рабочее пространство</span>
                        <h1>{title}</h1>
                    </div>
                </div>

                <div className="app-shell__meta">
                    <p>{subtitle}</p>

                    <div className="app-shell__meta-row">
                        <div className="app-shell__user">
                            <span className="app-shell__user-name">{user?.name || "Пользователь"}</span>
                            <span className="app-shell__user-email">{user?.email || "Почта не указана"}</span>
                        </div>

                        <div className="app-shell__actions">
                            <span className="app-shell__role">{formatRole(role)}</span>
                            <Button variant="ghost" size="sm" onClick={onLogout} isLoading={isLoggingOut}>
                                Выйти
                            </Button>
                        </div>
                    </div>
                </div>
            </header>

            <section className="app-shell__body">{children}</section>
        </main>
    );
}
