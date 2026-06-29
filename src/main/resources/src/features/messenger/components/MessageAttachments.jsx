import {
    formatAttachmentSize,
    getAttachmentLabel,
    normalizeAttachment,
} from "@/features/messenger/messageAttachments";

function AttachmentIcon({ type }) {
    if (type === "audio" || type === "audio_message") {
        return (
            <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 18V5l10-2v13" />
                <circle cx="6" cy="18" r="3" />
                <circle cx="16" cy="16" r="3" />
            </svg>
        );
    }

    return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 3h7l4 4v14H7z" />
            <path d="M14 3v5h5M10 13h5M10 17h5" />
        </svg>
    );
}

function AttachmentMeta({ attachment }) {
    const parts = [attachment.extension?.toUpperCase(), formatAttachmentSize(attachment.size)].filter(Boolean);
    return <span>{parts.join(" · ") || getAttachmentLabel(attachment.type)}</span>;
}

export default function MessageAttachments({ attachments = [] }) {
    if (!attachments.length) {
        return null;
    }

    return (
        <div className="message-attachments">
            {attachments.map((rawAttachment, index) => {
                const attachment = normalizeAttachment(rawAttachment, index);
                const href = attachment.url || attachment.previewUrl;
                const isImage = ["photo", "sticker"].includes(attachment.type) ||
                    attachment.contentType?.startsWith("image/");
                const hasVisualPreview = Boolean(attachment.previewUrl && (isImage || attachment.type === "video"));

                if (hasVisualPreview) {
                    const content = (
                        <>
                            <img src={attachment.previewUrl} alt={attachment.title} loading="lazy" />
                            <span className="message-attachment__image-caption">
                                <strong>{attachment.title}</strong>
                                <span>{getAttachmentLabel(attachment.type)}</span>
                            </span>
                        </>
                    );

                    return href ? (
                        <a
                            key={attachment.id}
                            className="message-attachment message-attachment--image"
                            href={href}
                            target="_blank"
                            rel="noreferrer"
                        >
                            {content}
                        </a>
                    ) : (
                        <div key={attachment.id} className="message-attachment message-attachment--image">
                            {content}
                        </div>
                    );
                }

                if (["audio", "audio_message"].includes(attachment.type) && attachment.url) {
                    return (
                        <div key={attachment.id} className="message-attachment message-attachment--audio">
                            <div className="message-attachment__icon">
                                <AttachmentIcon type={attachment.type} />
                            </div>
                            <div className="message-attachment__copy">
                                <strong>{attachment.title}</strong>
                                <span>{attachment.duration ? `${attachment.duration} сек.` : "Аудиофайл"}</span>
                            </div>
                            <audio controls preload="none" src={attachment.url}>
                                Ваш браузер не поддерживает аудио.
                            </audio>
                        </div>
                    );
                }

                const content = (
                    <>
                        <span className="message-attachment__icon">
                            <AttachmentIcon type={attachment.type} />
                        </span>
                        <span className="message-attachment__copy">
                            <strong>{attachment.title}</strong>
                            <AttachmentMeta attachment={attachment} />
                        </span>
                        {href ? <span className="message-attachment__action">Открыть</span> : null}
                    </>
                );

                return href ? (
                    <a
                        key={attachment.id}
                        className="message-attachment message-attachment--file"
                        href={href}
                        target="_blank"
                        rel="noreferrer"
                    >
                        {content}
                    </a>
                ) : (
                    <div key={attachment.id} className="message-attachment message-attachment--file">
                        {content}
                    </div>
                );
            })}
        </div>
    );
}
