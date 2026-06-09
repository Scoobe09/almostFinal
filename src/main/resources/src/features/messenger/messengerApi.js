import messengerAxios from "@/api/messengerAxios";
import { extractApiErrorMessage } from "@/features/auth/authApi";

export const SUPPORTED_PLATFORMS = [
    {
        id: "VK",
        label: "VK",
        badge: "Боевой канал",
        description: "Реальные диалоги, история и отправка сообщений через VK API.",
        tokenHint: "Вставьте access token VK",
        userIdHint: "Например: 123456789",
        mode: "production",
        tone: "live",
        requirements: [
            "Числовой ID пользователя VK",
            "Действующий access token с доступом к сообщениям",
            "Подключение сохраняется на backend и используется для загрузки диалогов",
        ],
    },
    {
        id: "WHATSAPP",
        label: "WhatsApp",
        badge: "Демо",
        description: "Тестовые диалоги и имитация отправки для демонстрации интерфейса.",
        tokenHint: "Любой непустой токен",
        userIdHint: "Например: demo-user",
        mode: "demo",
        tone: "demo",
        requirements: [
            "Можно указать любой тестовый ID",
            "Подойдет любой непустой токен",
            "Backend вернет демонстрационные диалоги и примет тестовую отправку",
        ],
    },
    {
        id: "MAX",
        label: "Max",
        badge: "Демо",
        description: "Тестовые диалоги и имитация отправки для демонстрации интерфейса.",
        tokenHint: "Любой непустой токен",
        userIdHint: "Например: demo-user",
        mode: "demo",
        tone: "demo",
        requirements: [
            "Можно указать любой тестовый ID",
            "Подойдет любой непустой токен",
            "Backend вернет демонстрационные диалоги и примет тестовую отправку",
        ],
    },
    {
        id: "DION",
        label: "Dion",
        badge: "Демо",
        description: "Тестовые диалоги и имитация отправки для демонстрации интерфейса.",
        tokenHint: "Любой непустой токен",
        userIdHint: "Например: demo-user",
        mode: "demo",
        tone: "demo",
        requirements: [
            "Можно указать любой тестовый ID",
            "Подойдет любой непустой токен",
            "Backend вернет демонстрационные диалоги и примет тестовую отправку",
        ],
    },
];

export function getPlatformMeta(platformId) {
    return SUPPORTED_PLATFORMS.find((platform) => platform.id === platformId) || SUPPORTED_PLATFORMS[0];
}

export function isPlatformNotConnectedError(error) {
    const status = error?.response?.status;
    const data = error?.response?.data;
    const rawMessage =
        (typeof data === "string" ? data : data?.message || data?.error || error?.message || "").toLowerCase();

    return status === 500 && rawMessage.includes("internal server error");
}

export function getMessengerErrorMessage(
    error,
    fallback = "Не удалось выполнить действие. Повторите попытку позже.",
) {
    if (isPlatformNotConnectedError(error)) {
        return "Платформа еще не подключена. Укажите ID аккаунта и токен доступа, затем обновите список диалогов.";
    }

    return extractApiErrorMessage(error, fallback, {
        400: "Проверьте параметры запроса. Возможно, платформа еще не подключена.",
        401: "Сессия истекла. Войдите в систему заново.",
        403: "У вашей учетной записи нет доступа к этому действию.",
        404: "Данные не найдены. Обновите список и повторите попытку.",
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
