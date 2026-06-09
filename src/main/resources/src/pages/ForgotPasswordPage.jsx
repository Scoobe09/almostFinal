import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthLayout from "@/components/layout/AuthLayout";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import { extractApiErrorMessage, resetPassword, sendResetOtp } from "@/features/auth/authApi";
import { isValidOtp, passwordPolicyHint, validatePasswordPolicy } from "@/features/auth/passwordPolicy";

const highlights = [
    "Код для сброса пароля отправляется на почту и действует ограниченное время.",
    "Новый пароль сразу проверяется по корпоративной парольной политике.",
    "После успешного сброса можно вернуться на экран входа и войти с новым паролем.",
];

export default function ForgotPasswordPage() {
    const navigate = useNavigate();
    const [step, setStep] = useState("request");
    const [email, setEmail] = useState("");
    const [otp, setOtp] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [isRequestingOtp, setIsRequestingOtp] = useState(false);
    const [isResettingPassword, setIsResettingPassword] = useState(false);

    const resetValidationError = useMemo(() => {
        if (!email.trim()) {
            return "Укажите электронную почту пользователя.";
        }

        if (!isValidOtp(otp.trim())) {
            return "Введите 6-значный код из письма.";
        }

        const passwordError = validatePasswordPolicy(newPassword);
        if (passwordError) {
            return passwordError;
        }

        if (newPassword !== confirmPassword) {
            return "Пароли не совпадают.";
        }

        return "";
    }, [confirmPassword, email, newPassword, otp]);

    async function handleRequestOtp(event) {
        event.preventDefault();

        if (!email.trim()) {
            setError("Укажите электронную почту пользователя.");
            return;
        }

        setIsRequestingOtp(true);
        setError("");
        setSuccess("");

        try {
            await sendResetOtp(email.trim());
            setStep("reset");
            setSuccess("Код отправлен на почту. Введите его вместе с новым паролем.");
        } catch (requestError) {
            setError(
                extractApiErrorMessage(
                    requestError,
                    "Не удалось отправить код для восстановления. Проверьте адрес почты и попробуйте позже.",
                    {
                        404: "Пользователь с таким email не найден. Проверьте адрес или зарегистрируйте аккаунт.",
                        429: "Код уже был отправлен недавно. Подождите минуту и попробуйте снова.",
                    },
                ),
            );
        } finally {
            setIsRequestingOtp(false);
        }
    }

    async function handleResetPassword(event) {
        event.preventDefault();

        if (resetValidationError) {
            setError(resetValidationError);
            return;
        }

        setIsResettingPassword(true);
        setError("");
        setSuccess("");

        try {
            await resetPassword({
                email: email.trim(),
                otp: otp.trim(),
                newPassword,
            });

            navigate("/login", {
                replace: true,
                state: {
                    passwordResetSuccess: "Пароль обновлен. Войдите в систему с новыми данными.",
                },
            });
        } catch (requestError) {
            setError(
                extractApiErrorMessage(
                    requestError,
                    "Не удалось обновить пароль. Проверьте код из письма и попробуйте еще раз.",
                    {
                        400: "Код недействителен или срок его действия истек. Запросите новый код и повторите попытку.",
                    },
                ),
            );
        } finally {
            setIsResettingPassword(false);
        }
    }

    return (
        <AuthLayout
            eyebrow="Восстановление доступа"
            title="Сброс пароля"
            description="Если пользователь не может войти в систему, отправьте код на почту и задайте новый пароль в рамках политики безопасности."
            highlights={highlights}
        >
            <div className="auth-card__intro">
                <span className="auth-card__label">Восстановление</span>
                <h2>Вернуть доступ к аккаунту</h2>
                <p>Процесс состоит из двух шагов: сначала отправка кода, затем подтверждение и установка нового пароля.</p>
            </div>

            {success ? <div className="auth-alert auth-alert--success">{success}</div> : null}
            {error ? <div className="auth-alert auth-alert--error">{error}</div> : null}

            <section className="auth-card__section">
                <span className="auth-card__section-title">Шаг 1. Отправка кода</span>
                <form className="auth-form" onSubmit={handleRequestOtp}>
                    <Input
                        label="Электронная почта"
                        type="email"
                        name="email"
                        autoComplete="email"
                        placeholder="name@company.ru"
                        value={email}
                        onChange={(event) => {
                            setEmail(event.target.value);
                            setError("");
                        }}
                    />

                    <Button type="submit" variant="secondary" block isLoading={isRequestingOtp}>
                        Отправить код
                    </Button>
                </form>
            </section>

            <section className="auth-card__section">
                <span className="auth-card__section-title">Шаг 2. Новый пароль</span>
                <form className="auth-form" onSubmit={handleResetPassword}>
                    <Input
                        label="Код из письма"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="654321"
                        value={otp}
                        onChange={(event) => {
                            setOtp(event.target.value.replace(/\D/g, "").slice(0, 6));
                            setError("");
                        }}
                        hint="Код состоит из 6 цифр."
                    />

                    <Input
                        label="Новый пароль"
                        type="password"
                        autoComplete="new-password"
                        placeholder="Введите новый пароль"
                        value={newPassword}
                        onChange={(event) => {
                            setNewPassword(event.target.value);
                            setError("");
                        }}
                        hint={passwordPolicyHint}
                    />

                    <Input
                        label="Повторите новый пароль"
                        type="password"
                        autoComplete="new-password"
                        placeholder="Повторите новый пароль"
                        value={confirmPassword}
                        onChange={(event) => {
                            setConfirmPassword(event.target.value);
                            setError("");
                        }}
                    />

                    <Button type="submit" block isLoading={isResettingPassword}>
                        Обновить пароль
                    </Button>
                </form>
            </section>

            <div className="auth-link-row">
                <span>Вспомнили пароль?</span>
                <Link to="/login">Вернуться ко входу</Link>
            </div>
        </AuthLayout>
    );
}
