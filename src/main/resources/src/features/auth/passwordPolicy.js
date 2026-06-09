export const passwordPolicyHint =
    "Минимум 8 символов, строчные и заглавные буквы, цифра и спецсимвол из набора @#$%^&+=!.";

export const passwordPolicyItems = [
    "не менее 8 символов",
    "хотя бы одна строчная буква",
    "хотя бы одна заглавная буква",
    "хотя бы одна цифра",
    "хотя бы один спецсимвол: @#$%^&+=!",
];

const passwordPolicyPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@#$%^&+=!]).{8,}$/;

export function validatePasswordPolicy(password) {
    if (!password.trim()) {
        return "Введите пароль.";
    }

    if (!passwordPolicyPattern.test(password)) {
        return passwordPolicyHint;
    }

    return "";
}

export function isValidOtp(value) {
    return /^\d{6}$/.test(value);
}
