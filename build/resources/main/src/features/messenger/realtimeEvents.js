export const MESSENGER_EVENT_TYPES = {
    NEW_MESSAGE: "new_message",
};

export function parseMessengerEvent(payload) {
    const event = typeof payload === "string" ? JSON.parse(payload) : payload;

    if (!event || typeof event !== "object" || typeof event.type !== "string") {
        throw new Error("Получено некорректное событие мессенджера");
    }

    const platform = typeof event.platform === "string" ? event.platform.toUpperCase() : "";
    const conversationId = event.conversationId == null ? "" : String(event.conversationId);
    const timestamp = event.occurredAt || event.timestamp || new Date().toISOString();

    return {
        ...event,
        id: event.id || `${event.type}:${platform}:${conversationId}:${timestamp}`,
        platform,
        conversationId,
        preview: event.preview || event.message?.text || "Новое сообщение",
        timestamp,
    };
}

export function handleMessengerEvent(payload, handlers = {}) {
    const event = parseMessengerEvent(payload);

    if (event.type === MESSENGER_EVENT_TYPES.NEW_MESSAGE) {
        handlers.onNewMessage?.(event);
    } else {
        handlers.onUnknownEvent?.(event);
    }

    return event;
}

export function getMessengerRealtimeConfig() {
    const enabled = import.meta.env.VITE_MESSENGER_REALTIME_ENABLED === "true";

    return {
        url: import.meta.env.VITE_MESSENGER_WS_URL || "/ws",
        enabled,
        authMode: import.meta.env.VITE_MESSENGER_WS_AUTH_MODE || "cookie",
        tokenQueryParam: import.meta.env.VITE_MESSENGER_WS_TOKEN_QUERY_PARAM || "access_token",
    };
}
