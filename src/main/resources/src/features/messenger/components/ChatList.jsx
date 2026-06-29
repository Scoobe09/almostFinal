import { useDeferredValue, useState } from "react";
import { getPlatformMeta } from "@/features/messenger/messengerApi";
import { getMessagePreview } from "@/features/messenger/messageAttachments";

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

function getInitials(name) {
    const parts = (name || "").trim().split(/\s+/).filter(Boolean);
    return parts.slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "?";
}

export default function ChatList({ conversations, selectedConversationId, platform, isLoading, onSelectConversation }) {
    const platformMeta = getPlatformMeta(platform);
    const [query, setQuery] = useState("");
    const deferredQuery = useDeferredValue(query.trim().toLowerCase());
    const visibleConversations = deferredQuery
        ? conversations.filter((conversation) => {
              const searchValue = `${conversation.senderName || ""} ${getMessagePreview(conversation)}`.toLowerCase();
              return searchValue.includes(deferredQuery);
          })
        : conversations;

    return (
        <section className="chat-list">
            <div className="chat-list__header">
                <div>
                    <h3>Диалоги</h3>
                    <span>{platformMeta.label}</span>
                </div>
                <span className="section-counter">{conversations.length}</span>
            </div>

            <label className="chat-list__search">
                <span className="visually-hidden">Поиск по диалогам</span>
                <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Поиск"
                />
            </label>

            {isLoading ? <div className="messenger-empty">Загружаем диалоги...</div> : null}

            {!isLoading && conversations.length === 0 ? (
                <div className="messenger-empty">
                    Диалогов пока нет. Подключите платформу или обновите список.
                </div>
            ) : null}

            {!isLoading && conversations.length > 0 && visibleConversations.length === 0 ? (
                <div className="messenger-empty">По вашему запросу ничего не найдено.</div>
            ) : null}

            <div className="chat-list__items">
                {visibleConversations.map((conversation) => {
                    const isActive = conversation.conversationId === selectedConversationId;

                    return (
                        <button
                            key={`${conversation.conversationId}-${conversation.platformMessageId || conversation.timestamp}`}
                            type="button"
                            className={`chat-list__item ${isActive ? "chat-list__item--active" : ""}`}
                            onClick={() => onSelectConversation(conversation)}
                        >
                            <div className="chat-list__avatar">{getInitials(conversation.senderName)}</div>

                            <div className="chat-list__content">
                                <div className="chat-list__row">
                                    <strong>{conversation.senderName || "Без имени"}</strong>
                                    <span>{formatMessageTime(conversation.timestamp)}</span>
                                </div>

                                <p>{getMessagePreview(conversation)}</p>
                            </div>
                        </button>
                    );
                })}
            </div>
        </section>
    );
}
