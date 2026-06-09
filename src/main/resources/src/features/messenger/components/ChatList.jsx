import { getPlatformMeta } from "@/features/messenger/messengerApi";

function formatMessageTime(value) {
    if (!value) {
        return "";
    }

    return new Intl.DateTimeFormat("ru-RU", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
    }).format(new Date(value));
}

export default function ChatList({ conversations, selectedConversationId, platform, isLoading, onSelectConversation }) {
    const platformMeta = getPlatformMeta(platform);

    return (
        <section className="chat-list">
            <div className="chat-list__header">
                <div>
                    <span className="section-eyebrow">Диалоги</span>
                    <h3>{platformMeta.label}</h3>
                </div>
                <span className="section-counter">{conversations.length}</span>
            </div>

            {isLoading ? <div className="messenger-empty">Загружаем диалоги...</div> : null}

            {!isLoading && conversations.length === 0 ? (
                <div className="messenger-empty">
                    Диалогов пока нет. Подключите платформу или обновите список.
                </div>
            ) : null}

            <div className="chat-list__items">
                {conversations.map((conversation) => {
                    const isActive = conversation.conversationId === selectedConversationId;

                    return (
                        <button
                            key={`${conversation.conversationId}-${conversation.platformMessageId || conversation.timestamp}`}
                            type="button"
                            className={`chat-list__item ${isActive ? "chat-list__item--active" : ""}`}
                            onClick={() => onSelectConversation(conversation)}
                        >
                            <div className="chat-list__avatar">{platformMeta.label.slice(0, 2).toUpperCase()}</div>

                            <div className="chat-list__content">
                                <div className="chat-list__row">
                                    <strong>{conversation.senderName || "Без имени"}</strong>
                                    <span>{formatMessageTime(conversation.timestamp)}</span>
                                </div>

                                <span className="chat-list__description">ID: {conversation.conversationId}</span>
                                <p>{conversation.text || "Нет текста сообщения"}</p>
                            </div>
                        </button>
                    );
                })}
            </div>
        </section>
    );
}
