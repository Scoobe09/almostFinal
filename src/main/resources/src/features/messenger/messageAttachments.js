const ATTACHMENT_LABELS = {
    photo: "Фотография",
    doc: "Документ",
    document: "Документ",
    video: "Видео",
    audio: "Аудиозапись",
    audio_message: "Голосовое сообщение",
    link: "Ссылка",
    sticker: "Стикер",
    other: "Вложение",
};

export function normalizeAttachment(attachment, index = 0) {
    const type = attachment?.type || "other";
    return {
        ...attachment,
        id: attachment?.id || `${type}-${index}`,
        type,
        title: attachment?.title || attachment?.fileName || ATTACHMENT_LABELS[type] || "Вложение",
        url: attachment?.url || attachment?.fileUrl || "",
        previewUrl: attachment?.previewUrl || attachment?.preview || "",
    };
}

export function normalizeMessage(message) {
    const attachments = Array.isArray(message?.attachments)
        ? message.attachments.map(normalizeAttachment)
        : [];

    return {
        ...message,
        attachments,
        author: message?.author || (message?.outgoing ? "me" : "contact"),
    };
}

export function getMessagePreview(message) {
    const text = message?.text?.trim();
    if (text) {
        return text;
    }

    const attachments = Array.isArray(message?.attachments) ? message.attachments : [];
    if (attachments.length === 0) {
        return "Сообщение без текста";
    }
    if (attachments.length > 1) {
        const lastTwoDigits = attachments.length % 100;
        const lastDigit = attachments.length % 10;
        const noun = lastTwoDigits >= 11 && lastTwoDigits <= 14
            ? "вложений"
            : lastDigit === 1
              ? "вложение"
              : lastDigit >= 2 && lastDigit <= 4
                ? "вложения"
                : "вложений";
        return `${attachments.length} ${noun}`;
    }

    const attachment = normalizeAttachment(attachments[0]);
    const label = ATTACHMENT_LABELS[attachment.type] || "Вложение";
    return attachment.title && attachment.title !== label ? `${label}: ${attachment.title}` : label;
}

export function formatAttachmentSize(size) {
    if (!Number.isFinite(Number(size)) || Number(size) <= 0) {
        return "";
    }

    const bytes = Number(size);
    if (bytes < 1024) {
        return `${bytes} Б`;
    }
    if (bytes < 1024 * 1024) {
        return `${Math.round(bytes / 1024)} КБ`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} МБ`;
}

export function getAttachmentLabel(type) {
    return ATTACHMENT_LABELS[type] || "Вложение";
}
