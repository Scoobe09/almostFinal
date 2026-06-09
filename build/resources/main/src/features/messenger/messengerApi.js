import messengerAxios from "@/api/messengerAxios";
import { extractApiErrorMessage } from "@/features/auth/authApi";

export const SUPPORTED_PLATFORMS = [
    {
        id: "VK",
        label: "VK",
        description: "Реальные диалоги, история и отправка через VK API.",
        tokenHint: "Токен VK API",
        userIdHint: "Числовой ID пользователя VK",
        mode: "production",
    },
    {
        id: "WHATSAPP",
        label: "WhatsApp",
        description: "Тестовые диалоги и фиктивная отправка для демонстрации.",
        tokenHint: "Любой непустой токен",
        userIdHint: "Любой ID аккаунта",
        mode: "stub",
    },
    {
        id: "MAX",
        label: "Max",
        description: "Тестовые диалоги и фиктивная отправка для демонстрации.",
        tokenHint: "Любой непустой токен",
        userIdHint: "Любой ID аккаунта",
        mode: "stub",
    },
    {
        id: "DION",
        label: "Dion",
        description: "Тестовые диалоги и фиктивная отправка для демонстрации.",
        tokenHint: "Любой непустой токен",
        userIdHint: "Любой ID аккаунта",
        mode: "stub",
    },
];

export function getPlatformMeta(platformId) {
    return SUPPORTED_PLATFORMS.find((platform) => platform.id === platformId) || SUPPORTED_PLATFORMS[0];
}

export function getMessengerErrorMessage(error, fallback = "Не удалось выполнить действие. Повторите попытку позже.") {
    return extractApiErrorMessage(error, fallback, {
        400: "Проверьте параметры запроса. Возможно, платформа еще не подключена.",
        401: "Сессия истекла. Войдите в систему заново.",
        500: "Messenger-сервис временно недоступен. Повторите попытку позже.",
    });
}

export async function addConnection({ platform, platformUserId, accessToken }) {
    const response = await messengerAxios.post("/connections", {
        platform,
        platformUserId,
        accessToken,
    });

    return response.data;
}

export async function getConversations(platform, count = 20) {
    const response = await messengerAxios.get("/conversations", {
        params: {
            platform,
            count,
        },
    });

    return Array.isArray(response.data) ? response.data : [];
}

export async function getMessages({ platform, conversationId, count = 50 }) {
    const response = await messengerAxios.get(`/conversations/${encodeURIComponent(conversationId)}/messages`, {
        params: {
            platform,
            count,
        },
    });

    return Array.isArray(response.data) ? response.data : [];
}

export async function sendMessage({ platform, recipientId, text }) {
    const response = await messengerAxios.post("/send", {
        platform,
        recipientId,
        text,
    });

    return response.data;
}
