import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthLayout from "@/components/layout/AuthLayout";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import { useAuth } from "@/features/auth/AuthContext";
import { extractApiErrorMessage } from "@/features/auth/authApi";
import { passwordPolicyHint, passwordPolicyItems, validatePasswordPolicy } from "@/features/auth/passwordPolicy";

const highlights = [
    "Новый пользователь получает базовый доступ и может войти сразу после регистрации.",
    "Подтверждение почты выполняется отдельным кодом уже после входа в систему.",
    "Пароль проходит серверную проверку по корпоративной политике безопасности.",
];

const initialForm = {
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
};

export default function RegisterPage() {
    const navigate = useNavigate();
    const { register } = useAuth();
    const [form, setForm] = useState(initialForm);
    const [error, setError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    const validationError = useMemo(() => {
        if (!form.name.trim()) {
            return "Укажите имя пользователя.";
        }

        if (!form.email.trim()) {
            return "Укажите электронную почту для регистрации.";
        }

        if (!/\S+@\S+\.\S+/.test(form.email)) {
            return "Введите корректный адрес электронной почты.";
        }

        const passwordError = validatePasswordPolicy(form.password);
        if (passwordError) {
            return passwordError;
        }

        if (form.password !== form.confirmPassword) {
            return "Пароли не совпадают.";
        }

        return "";
    }, [form.confirmPassword, form.email, form.name, form.password]);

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

        if (validationError) {
            setError(validationError);
            return;
        }

        setIsSubmitting(true);
        setError("");

        try {
            await register({
                name: form.name.trim(),
                email: form.email.trim(),
                password: form.password,
            });

            navigate("/login", {
                replace: true,
                state: {
                    registrationSuccess: "Профиль создан. После входа подтвердите почту кодом из письма.",
                },
            });
        } catch (requestError) {
            if (requestError?.response?.status === 409) {
                setError("Пользователь уже существует. Войдите в систему или используйте другой email.");
            } else {
                setError(
                    extractApiErrorMessage(
                        requestError,
                        "Не удалось создать профиль. Проверьте данные и попробуйте еще раз.",
                        {
                            400: "Проверьте имя, почту и пароль. Одно из полей заполнено неверно.",
                        },
                    ),
                );
            }
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <AuthLayout
            eyebrow="Регистрация"
            title="Создание нового профиля"
            description="Подключите нового пользователя к рабочему контуру и подготовьте учетную запись к первому входу."
            highlights={highlights}
        >
            <div className={`auth-card__body ${isSubmitting ? "auth-card__body--submitting" : ""}`}>
                <div className="auth-card__intro">
                    <span className="auth-card__label">Новый аккаунт</span>
                    <h2>Создать учетную запись</h2>
                    <p>После регистрации пользователь сможет войти в систему и подтвердить почту отдельным кодом из письма.</p>
                </div>

                {error ? <div className="auth-alert auth-alert--error">{error}</div> : null}

                <form className="auth-form" onSubmit={handleSubmit}>
                    <Input
                        label="Имя"
                        type="text"
                        name="name"
                        autoComplete="name"
                        placeholder="Иван Петров"
                        value={form.name}
                        onChange={handleChange}
                    />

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
                        autoComplete="new-password"
                        placeholder="Придумайте пароль"
                        hint={passwordPolicyHint}
                        value={form.password}
                        onChange={handleChange}
                    />

                    <Input
                        label="Повторите пароль"
                        type="password"
                        name="confirmPassword"
                        autoComplete="new-password"
                        placeholder="Введите пароль еще раз"
                        value={form.confirmPassword}
                        onChange={handleChange}
                    />

                    <div className="auth-card__section">
                        <span className="auth-card__section-title">Требования к паролю</span>
                        <ul className="auth-card__list">
                            {passwordPolicyItems.map((item) => (
                                <li key={item}>{item}</li>
                            ))}
                        </ul>
                    </div>

                    <Button type="submit" block isLoading={isSubmitting}>
                        Создать профиль
                    </Button>
                </form>

                <div className="auth-link-row">
                    <span>Уже есть доступ?</span>
                    <Link to="/login">Вернуться ко входу</Link>
                </div>
            </div>
        </AuthLayout>
    );
}
