import { useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthLayout from "@/components/layout/AuthLayout";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import { useAuth } from "@/features/auth/AuthContext";
import { extractApiErrorMessage } from "@/features/auth/authApi";

const highlights = [
    "Вход по корпоративной почте и паролю с короткоживущим токеном доступа.",
    "Сессия продлевается автоматически, если токен продления еще действует.",
    "После входа доступны профиль, подтверждение почты и защищенные рабочие разделы.",
];

export default function LoginPage() {
    const navigate = useNavigate();
    const location = useLocation();
    const { login } = useAuth();
    const noticeMessage =
        location.state?.registrationSuccess || location.state?.passwordResetSuccess || location.state?.sessionMessage || "";
    const redirectTo = location.state?.from?.pathname || "/messenger";

    const [form, setForm] = useState({
        email: "",
        password: "",
    });
    const [error, setError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    const isFormValid = useMemo(() => form.email.trim() !== "" && form.password.trim() !== "", [form.email, form.password]);

    function handleChange(event) {
        const { name, value } = event.target;
        setForm((current) => ({
            ...current,
            [name]: value,
        }));
        setError("");
    }

    async function handleSubmit(event) {
        event.preventDefault();

        if (!isFormValid) {
            setError("Введите почту и пароль, чтобы продолжить.");
            return;
        }

        setIsSubmitting(true);
        setError("");

        try {
            await login({
                email: form.email.trim(),
                password: form.password,
            });

            navigate(redirectTo, { replace: true });
        } catch (requestError) {
            setError(
                extractApiErrorMessage(
                    requestError,
                    "Не удалось выполнить вход. Проверьте почту и пароль.",
                    {
                        401: "Неверная почта или пароль. Проверьте данные и попробуйте снова.",
                    },
                ),
            );
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <AuthLayout
            eyebrow="Портал доступа"
            title="Вход в рабочее пространство"
            description="Используйте учетную запись сотрудника, чтобы перейти в защищенный контур и продолжить работу в сервисах компании."
            highlights={highlights}
        >
            <div className={`auth-card__body ${isSubmitting ? "auth-card__body--submitting" : ""}`}>
                <div className="auth-card__intro">
                    <span className="auth-card__label">Авторизация</span>
                    <h2>Добро пожаловать</h2>
                    <p>Войдите по корпоративной почте. Если сеанс уже был открыт, система постарается продлить его автоматически.</p>
                </div>

                {noticeMessage ? <div className="auth-alert auth-alert--success">{noticeMessage}</div> : null}
                {error ? <div className="auth-alert auth-alert--error">{error}</div> : null}

                <form className="auth-form" onSubmit={handleSubmit}>
                    <Input
                        label="Электронная почта"
                        type="email"
                        name="email"
                        autoComplete="email"
                        placeholder="name@company.ru"
                        value={form.email}
                        onChange={handleChange}
                    />

                    <Input
                        label="Пароль"
                        type="password"
                        name="password"
                        autoComplete="current-password"
                        placeholder="Введите пароль"
                        value={form.password}
                        onChange={handleChange}
                    />

                    <div className="auth-inline-row">
                        <Link className="auth-inline-link" to="/forgot-password">
                            Забыли пароль?
                        </Link>
                    </div>

                    <Button type="submit" block isLoading={isSubmitting}>
                        Войти
                    </Button>
                </form>

                <div className="auth-link-row">
                    <span>Еще нет аккаунта?</span>
                    <Link to="/register">Создать профиль</Link>
                </div>
            </div>
        </AuthLayout>
    );
}
