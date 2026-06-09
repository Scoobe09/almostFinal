export default function AuthLayout({ eyebrow, title, description, highlights = [], children }) {
    return (
        <main className="auth-layout">
            <section className="auth-layout__panel">
                <div className="auth-layout__depth" aria-hidden="true">
                    <div className="auth-layout__grid" />
                    <div className="auth-layout__glow auth-layout__glow--top" />
                    <div className="auth-layout__glow auth-layout__glow--bottom" />
                    <span className="auth-layout__particle auth-layout__particle--1" />
                    <span className="auth-layout__particle auth-layout__particle--2" />
                    <span className="auth-layout__particle auth-layout__particle--3" />
                    <span className="auth-layout__particle auth-layout__particle--4" />
                    <span className="auth-layout__particle auth-layout__particle--5" />
                </div>

                <div className="auth-layout__brand">
                    <span className="auth-layout__eyebrow">{eyebrow}</span>
                    <h1>{title}</h1>
                    <p>{description}</p>
                </div>

                <div className="auth-layout__visual">
                    <div className="auth-layout__orb auth-layout__orb--large" />
                    <div className="auth-layout__orb auth-layout__orb--medium" />
                    <div className="auth-layout__orb auth-layout__orb--small" />

                    <div className="auth-layout__stat auth-layout__stat--primary">
                        <span>Рабочий контур</span>
                        <strong>Единый доступ</strong>
                    </div>

                    <div className="auth-layout__stat auth-layout__stat--secondary">
                        <span>Сеанс</span>
                        <strong>Защищенное подключение</strong>
                    </div>
                </div>

                <ul className="auth-layout__highlights">
                    {highlights.map((item) => (
                        <li key={item}>{item}</li>
                    ))}
                </ul>
            </section>

            <section className="auth-layout__card">
                <div className="auth-card">{children}</div>
            </section>
        </main>
    );
}
