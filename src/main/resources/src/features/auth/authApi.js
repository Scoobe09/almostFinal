import axiosInstance, { clearAuthHeader, setAuthHeader } from "@/api/axios";

const ACCESS_TOKEN_KEY = "auth.accessToken";
const REFRESH_TOKEN_KEY = "auth.refreshToken";

const DEFAULT_STATUS_MESSAGES = {
    400: "Проверьте заполненные данные и повторите попытку.",
    401: "Сессия истекла или данные входа неверны. Войдите снова.",
    403: "У вас нет доступа к этой операции.",
    404: "Запрошенные данные не найдены.",
    409: "Такая запись уже существует.",
    429: "Слишком много запросов. Подождите немного и повторите попытку.",
    500: "Сервис временно недоступен. Повторите попытку позже.",
    502: "Сервис временно недоступен. Повторите попытку позже.",
    503: "Сервис временно недоступен. Повторите попытку позже.",
    504: "Сервис временно недоступен. Повторите попытку позже.",
};

const GENERIC_SERVER_MESSAGES = new Set([
    "internal server error",
    "bad request",
    "unauthorized",
    "forbidden",
    "not found",
]);

function getSessionStorage() {
    if (typeof window === "undefined") {
        return null;
    }

    return window.sessionStorage;
}

function getPersistentStorage() {
    if (typeof window === "undefined") {
        return null;
    }

    return window.localStorage;
}

function decodeJwtPayload(token) {
    if (!token) {
        return null;
    }

    const parts = token.split(".");
    if (parts.length < 2) {
        return null;
    }

    try {
        const base64 = parts[1]
            .replace(/-/g, "+")
            .replace(/_/g, "/")
            .padEnd(Math.ceil(parts[1].length / 4) * 4, "=");

        return JSON.parse(window.atob(base64));
    } catch {
        return null;
    }
}

function isGenericServerMessage(value) {
    if (typeof value !== "string") {
        return false;
    }

    const normalized = value.trim().toLowerCase();
    const isHtmlDocument = normalized.includes("<!doctype html") || normalized.includes("<html");

    return !normalized || isHtmlDocument || GENERIC_SERVER_MESSAGES.has(normalized);
}

function pickHumanReadableMessage(responseData) {
    if (typeof responseData === "string" && !isGenericServerMessage(responseData)) {
        return responseData.trim();
    }

    if (typeof responseData?.message === "string" && !isGenericServerMessage(responseData.message)) {
        return responseData.message.trim();
    }

    if (typeof responseData?.error === "string" && !isGenericServerMessage(responseData.error)) {
        return responseData.error.trim();
    }

    if (Array.isArray(responseData?.errors) && responseData.errors.length > 0) {
        return responseData.errors.join(", ");
    }

    return "";
}

export function getStoredAccessToken() {
    return getSessionStorage()?.getItem(ACCESS_TOKEN_KEY) || "";
}

export function getStoredRefreshToken() {
    return getPersistentStorage()?.getItem(REFRESH_TOKEN_KEY) || getSessionStorage()?.getItem(REFRESH_TOKEN_KEY) || "";
}

export function extractRoleFromToken(token) {
    const payload = decodeJwtPayload(token);
    const role = payload?.role;

    if (typeof role !== "string") {
        return null;
    }

    return role.replace(/^ROLE_/, "");
}

export function persistSession({ accessToken = "", refreshToken = "" }) {
    const sessionStorage = getSessionStorage();
    const persistentStorage = getPersistentStorage();

    if (!sessionStorage && !persistentStorage) {
        return;
    }

    if (accessToken && sessionStorage) {
        sessionStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
        setAuthHeader(accessToken);
    }

    if (refreshToken && persistentStorage) {
        persistentStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    }

    if (refreshToken && sessionStorage) {
        sessionStorage.removeItem(REFRESH_TOKEN_KEY);
    }
}

export function clearStoredSession() {
    const sessionStorage = getSessionStorage();
    const persistentStorage = getPersistentStorage();

    if (sessionStorage) {
        sessionStorage.removeItem(ACCESS_TOKEN_KEY);
        sessionStorage.removeItem(REFRESH_TOKEN_KEY);
    }

    if (persistentStorage) {
        persistentStorage.removeItem(REFRESH_TOKEN_KEY);
    }

    clearAuthHeader();
}

export function restoreSessionHeader() {
    const token = getStoredAccessToken();

    if (token) {
        setAuthHeader(token);
    }

    return token;
}

restoreSessionHeader();

export function extractApiErrorMessage(error, fallback = "Не удалось выполнить запрос. Повторите попытку позже.", statusMessages = {}) {
    const response = error?.response;
    const responseData = response?.data;
    const status = response?.status;

    if (!response) {
        if (error?.code === "ECONNABORTED") {
            return "Сервер отвечает слишком долго. Повторите попытку чуть позже.";
        }

        return "Не удалось связаться с сервером. Проверьте подключение и повторите попытку.";
    }

    const humanMessage = pickHumanReadableMessage(responseData);
    if (humanMessage) {
        return humanMessage;
    }

    if (statusMessages[status]) {
        return statusMessages[status];
    }

    if (DEFAULT_STATUS_MESSAGES[status]) {
        return DEFAULT_STATUS_MESSAGES[status];
    }

    return fallback;
}

export async function login(payload) {
    const response = await axiosInstance.post("/login", payload, {
        skipAuthRefresh: true,
    });

    const accessToken = response.data?.accessToken || response.data?.token || "";
    const refreshToken = response.data?.refreshToken || "";

    persistSession({ accessToken, refreshToken });

    return response.data;
}

export async function register(payload) {
    const response = await axiosInstance.post("/register", payload, {
        skipAuthRefresh: true,
    });
    return response.data;
}

export async function refreshAccessToken() {
    const refreshToken = getStoredRefreshToken();

    if (!refreshToken) {
        throw new Error("Токен продления сессии не найден. Войдите в систему заново.");
    }

    const response = await axiosInstance.post(
        "/refresh",
        { refreshToken },
        {
            skipAuthRefresh: true,
        },
    );

    const nextAccessToken = response.data?.accessToken || response.data?.token || "";
    persistSession({ accessToken: nextAccessToken, refreshToken });

    return response.data;
}

export async function logout() {
    try {
        await axiosInstance.post(
            "/logout",
            {},
            {
                skipAuthRefresh: true,
            },
        );
    } finally {
        clearStoredSession();
    }
}

export async function checkAuth() {
    const response = await axiosInstance.get("/is-authenticated");
    return Boolean(response.data);
}

function parseBooleanFlag(value) {
    if (typeof value === "boolean") {
        return value;
    }

    if (typeof value === "number") {
        return value === 1;
    }

    if (typeof value === "string") {
        const normalizedValue = value.trim().toLowerCase();
        return normalizedValue === "true" || normalizedValue === "1" || normalizedValue === "yes";
    }

    return false;
}

function normalizeProfileResponse(data) {
    if (!data || typeof data !== "object") {
        return {
            userId: null,
            name: "",
            email: "",
            isAccountVerified: false,
        };
    }

    const email = data.email || data.sub || data.preferred_username || "";
    const name = data.name || data.preferred_username || email || "";

    return {
        userId: data.userId ?? null,
        name,
        email,
        isAccountVerified: parseBooleanFlag(data.isAccountVerified ?? data.email_verified),
    };
}

export async function getProfile() {
    const endpoints = ["/profile", "/me", "/userinfo"];
    let lastError = null;

    for (const endpoint of endpoints) {
        try {
            const response = await axiosInstance.get(endpoint);
            return normalizeProfileResponse(response.data);
        } catch (error) {
            lastError = error;

            if (error?.response?.status === 404) {
                continue;
            }

            if (error?.response?.status === 401 || error?.response?.status === 403) {
                throw error;
            }
        }
    }

    throw lastError || new Error("Не удалось получить профиль пользователя.");
}

export async function sendResetOtp(email) {
    await axiosInstance.post(
        "/send-reset-otp",
        null,
        {
            params: { email },
            skipAuthRefresh: true,
        },
    );
}

export async function resetPassword(payload) {
    await axiosInstance.post("/reset", payload, {
        skipAuthRefresh: true,
    });
}

export async function sendOtp() {
    await axiosInstance.post("/send-otp");
}

export async function verifyOtp(otp) {
    await axiosInstance.post("/verify-otp", { otp });
}

export function resetSessionHeader() {
    clearStoredSession();
}
