import messengerAxios from "@/api/messengerAxios";
import { extractApiErrorMessage } from "@/features/auth/authApi";
import { normalizeMessage } from "@/features/messenger/messageAttachments";

const attachmentUploadPath = import.meta.env.VITE_ATTACHMENT_UPLOAD_PATH || "/attachments";
const attachmentUploadField = import.meta.env.VITE_ATTACHMENT_UPLOAD_FIELD || "file";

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
    if (error?.response?.status === 413) {
        return "Файл слишком большой. Максимальный размер — 20 МБ.";
    }

    if (error?.response?.status === 415) {
        return "Этот формат файла не поддерживается или файл передан в неверном формате.";
    }

    if (isPlatformNotConnectedError(error)) {
        return "Платформа еще не подключена. Укажите ID аккаунта и токен доступа, затем обновите список диалогов.";
    }

    return extractApiErrorMessage(error, fallback, {
        400: "Проверьте параметры запроса. Возможно, платформа еще не подключена.",
        401: "Сессия истекла. Войдите в систему заново.",
        403: "У вашей учетной записи нет доступа к этому действию.",
        404: "Данные не найдены. Обновите список и повторите попытку.",
        413: "Файл слишком большой. Максимальный размер — 20 МБ.",
        415: "Этот формат файла не поддерживается.",
        500: "Messenger-сервис временно недоступен. Повторите попытку позже.",
        502: "VK не удалось принять или отправить файл. Повторите попытку позже.",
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

export async function removeConnection(platform) {
    const response = await messengerAxios.delete(`/connections/${encodeURIComponent(platform)}`);
    return response.data;
}

export async function getConversations(platform, count = 20) {
    const response = await messengerAxios.get("/conversations", {
        params: {
            platform,
            count,
        },
    });

    return Array.isArray(response.data) ? response.data.map(normalizeMessage) : [];
}

export async function getMessages({ platform, conversationId, count = 50 }) {
    const response = await messengerAxios.get(`/conversations/${encodeURIComponent(conversationId)}/messages`, {
        params: {
            platform,
            count,
        },
    });

    return Array.isArray(response.data) ? response.data.map(normalizeMessage) : [];
}

export async function sendMessage({ platform, recipientId, text }) {
    const response = await messengerAxios.post("/send", {
        platform,
        recipientId,
        text,
    });

    return response.data;
}

export async function sendAttachment({ platform, recipientId, fileUrl, fileName }) {
    const response = await messengerAxios.post("/send-attachment", {
        platform,
        recipientId,
        fileUrl,
        fileName,
    });

    return response.data;
}

export function getAttachmentUploadConfig() {
    const configuredMaxSize = Number(import.meta.env.VITE_ATTACHMENT_MAX_SIZE_MB || 20);

    return {
        enabled: import.meta.env.VITE_ATTACHMENT_UPLOAD_ENABLED === "true",
        path: attachmentUploadPath,
        maxSizeMb: Number.isFinite(configuredMaxSize) && configuredMaxSize > 0 ? configuredMaxSize : 20,
    };
}

export async function uploadAttachment(file, { onProgress } = {}) {
    const formData = new FormData();
    formData.append(attachmentUploadField, file, file.name);

    const response = await messengerAxios.post(attachmentUploadPath, formData, {
        headers: {
            "Content-Type": "multipart/form-data",
        },
        onUploadProgress: (progressEvent) => {
            if (!progressEvent.total) {
                return;
            }

            onProgress?.(Math.round((progressEvent.loaded * 100) / progressEvent.total));
        },
    });

    const fileUrl = response.data?.fileUrl || response.data?.url || response.data?.path;
    if (!fileUrl) {
        throw new Error("Backend не вернул путь загруженного файла");
    }

    return {
        fileUrl,
        fileName: response.data?.fileName || response.data?.name || file.name,
    };
}

export async function uploadAndSendAttachment({ platform, recipientId, file, onProgress }) {
    const uploadedFile = await uploadAttachment(file, { onProgress });
    const response = await sendAttachment({
        platform,
        recipientId,
        ...uploadedFile,
    });

    return {
        ...response,
        ...uploadedFile,
        contentType: file.type,
        size: file.size,
    };
}
