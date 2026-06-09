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

export default function ChatWindow({ conversation, messages, platformLabel, isLoading }) {
    if (!conversation) {
        return (
            <section className="chat-window chat-window--empty">
                <div className="empty-state">
                    <h3>Выберите диалог</h3>
                    <p>После выбора беседы здесь появится история сообщений и поле отправки.</p>
                </div>
            </section>
        );
    }

    return (
        <section className="chat-window">
            <header className="chat-window__header">
                <div>
                    <span className="section-eyebrow">{platformLabel}</span>
                    <h2>{conversation.senderName || "Диалог"}</h2>
                    <p>ID диалога: {conversation.conversationId}</p>
                </div>

                <div className="chat-window__presence">
                    <span className="status-dot" />
                    <span>{isLoading ? "Обновляем историю" : "Готово к отправке"}</span>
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
                            <p>{message.text || "Нет текста сообщения"}</p>
                            {isOwn && message.status ? <small>{message.status}</small> : null}
                        </article>
                    );
                })}
            </div>
        </section>
    );
}
