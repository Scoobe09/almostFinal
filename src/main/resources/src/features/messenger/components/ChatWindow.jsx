import MessageAttachments from "@/features/messenger/components/MessageAttachments";

function formatMessageTime(value) {
    if (!value) {
        return "";
    }

    return new Intl.DateTimeFormat("ru-RU", {
        day: "2-digit",
        month: "long",
        hour: "2-digit",
        minute: "2-digit",
    }).format(new Date(value));
}

function getInitials(name) {
    const parts = (name || "").trim().split(/\s+/).filter(Boolean);
    return parts.slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "?";
}

export default function ChatWindow({ conversation, messages, platformLabel, isLoading, notice = "", noticeTone = "error" }) {
    if (!conversation) {
        return (
            <section className="chat-window chat-window--empty">
                <div className="empty-state">
                    <span className="empty-state__icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24">
                            <path d="m12 2 1.35 4.15L17.5 7.5l-4.15 1.35L12 13l-1.35-4.15L6.5 7.5l4.15-1.35L12 2Zm6.1 9.2.9 2.8 2.8.9-2.8.9-.9 2.8-.9-2.8-2.8-.9 2.8-.9.9-2.8ZM6 13l1.15 3.35L10.5 17.5l-3.35 1.15L6 22l-1.15-3.35L1.5 17.5l3.35-1.15L6 13Z" />
                        </svg>
                    </span>
                    {notice ? (
                        <div className={`empty-state__alert empty-state__alert--${noticeTone}`} role="status">
                            {notice}
                        </div>
                    ) : null}
                    <h3>Откройте диалог</h3>
                    <p>Выберите контакт слева, чтобы посмотреть историю сообщений.</p>
                </div>
            </section>
        );
    }

    return (
        <section className="chat-window">
            <header className="chat-window__header">
                <div className="chat-window__contact">
                    <span className="chat-window__avatar">{getInitials(conversation.senderName)}</span>
                    <div>
                        <h2>{conversation.senderName || "Диалог"}</h2>
                        <p>{platformLabel} · {conversation.conversationId}</p>
                    </div>
                </div>

                <div className="chat-window__presence">
                    <span className="status-dot" />
                    <span>{isLoading ? "Обновление" : "На связи"}</span>
                </div>
            </header>

            <div className="chat-window__messages">
                {isLoading ? <div className="messenger-empty">Загружаем сообщения...</div> : null}

                {!isLoading && messages.length === 0 ? (
                    <div className="messenger-empty">В этой беседе пока нет сообщений.</div>
                ) : null}

                {messages.map((message) => {
                    const isOwn = message.author === "me";

                    return (
                        <article
                            key={message.id || message.platformMessageId || `${message.timestamp}-${message.text}`}
                            className={`chat-message ${isOwn ? "chat-message--own" : "chat-message--incoming"}`}
                        >
                            <div className="chat-message__meta">
                                <strong>{isOwn ? "Вы" : message.senderName || "Собеседник"}</strong>
                                <span>{formatMessageTime(message.timestamp)}</span>
                            </div>
                            {message.text?.trim() ? <p>{message.text}</p> : null}
                            <MessageAttachments attachments={message.attachments} />
                            {!message.text?.trim() && !message.attachments?.length ? (
                                <p className="chat-message__empty">Сообщение без текста</p>
                            ) : null}
                            {isOwn && message.status ? <small>{message.status}</small> : null}
                        </article>
                    );
                })}
            </div>
        </section>
    );
}
