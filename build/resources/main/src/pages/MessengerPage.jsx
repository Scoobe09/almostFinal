import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import ChatList from "@/features/messenger/components/ChatList";
import ChatWindow from "@/features/messenger/components/ChatWindow";
import MessageInput from "@/features/messenger/components/MessageInput";
import {
    SUPPORTED_PLATFORMS,
    addConnection,
    getConversations,
    getMessengerErrorMessage,
    getMessages,
    getPlatformMeta,
    sendMessage,
} from "@/features/messenger/messengerApi";
import { useAuth } from "@/features/auth/AuthContext";

const DEFAULT_PLATFORM = "VK";

function mapConversationToMessage(conversation) {
    return {
        id: conversation.platformMessageId,
        platformMessageId: conversation.platformMessageId,
        conversationId: conversation.conversationId,
        senderId: conversation.senderId,
        senderName: conversation.senderName,
        text: conversation.text,
        timestamp: conversation.timestamp,
    };
}

export default function MessengerPage() {
    const navigate = useNavigate();
    const { user, role, logout } = useAuth();

    const [activePlatform, setActivePlatform] = useState(DEFAULT_PLATFORM);
    const [connectionForm, setConnectionForm] = useState({
        platformUserId: "",
        accessToken: "",
    });
    const [connectionMessage, setConnectionMessage] = useState("");
    const [connectionError, setConnectionError] = useState("");
    const [isConnecting, setIsConnecting] = useState(false);

    const [conversations, setConversations] = useState([]);
    const [messages, setMessages] = useState([]);
    const [selectedConversation, setSelectedConversation] = useState(null);
    const [pageError, setPageError] = useState("");
    const [pageMessage, setPageMessage] = useState("");
    const [isLoadingConversations, setIsLoadingConversations] = useState(false);
    const [isLoadingMessages, setIsLoadingMessages] = useState(false);
    const [isSendingMessage, setIsSendingMessage] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);

    const platformMeta = useMemo(() => getPlatformMeta(activePlatform), [activePlatform]);

    async function loadConversations(platform = activePlatform) {
        setIsLoadingConversations(true);
        setPageError("");
        setPageMessage("");

        try {
            const nextConversations = await getConversations(platform, 20);
            setConversations(nextConversations);
            setSelectedConversation(nextConversations[0] || null);

            if (nextConversations.length === 0) {
                setMessages([]);
                setPageMessage("Для выбранной платформы пока нет диалогов.");
            }
        } catch (error) {
            setConversations([]);
            setMessages([]);
            setSelectedConversation(null);
            setPageError(
                getMessengerErrorMessage(
                    error,
                    "Не удалось загрузить диалоги. Проверьте подключение платформы.",
                ),
            );
        } finally {
            setIsLoadingConversations(false);
        }
    }

    async function loadMessages(conversation, platform = activePlatform) {
        if (!conversation?.conversationId) {
            setMessages([]);
            return;
        }

        setIsLoadingMessages(true);
        setPageError("");

        try {
            const nextMessages = await getMessages({
                platform,
                conversationId: conversation.conversationId,
                count: 50,
            });
            setMessages(nextMessages);
        } catch (error) {
            setMessages([mapConversationToMessage(conversation)]);
            setPageError(
                getMessengerErrorMessage(
                    error,
                    "Не удалось загрузить историю беседы. Показано последнее сообщение из списка диалогов.",
                ),
            );
        } finally {
            setIsLoadingMessages(false);
        }
    }

    useEffect(() => {
        loadConversations(activePlatform);
    }, [activePlatform]);

    useEffect(() => {
        if (selectedConversation) {
            loadMessages(selectedConversation, activePlatform);
        }
    }, [selectedConversation?.conversationId, activePlatform]);

    function handlePlatformChange(platformId) {
        setActivePlatform(platformId);
        setConnectionForm({
            platformUserId: "",
            accessToken: "",
        });
        setConnectionError("");
        setConnectionMessage("");
        setPageError("");
        setPageMessage("");
    }

    function handleConnectionChange(event) {
        const { name, value } = event.target;
        setConnectionForm((current) => ({
            ...current,
            [name]: value,
        }));
        setConnectionError("");
        setConnectionMessage("");
    }

    async function handleAddConnection(event) {
        event.preventDefault();

        if (!connectionForm.platformUserId.trim() || !connectionForm.accessToken.trim()) {
            setConnectionError("Заполните ID аккаунта и токен доступа.");
            return;
        }

        setIsConnecting(true);
        setConnectionError("");
        setConnectionMessage("");

        try {
            await addConnection({
                platform: activePlatform,
                platformUserId: connectionForm.platformUserId.trim(),
                accessToken: connectionForm.accessToken.trim(),
            });

            setConnectionMessage("Платформа подключена. Загружаем диалоги.");
            await loadConversations(activePlatform);
        } catch (error) {
            setConnectionError(
                getMessengerErrorMessage(
                    error,
                    "Не удалось подключить платформу. Проверьте ID аккаунта и токен доступа.",
                ),
            );
        } finally {
            setIsConnecting(false);
        }
    }

    async function handleSelectConversation(conversation) {
        setSelectedConversation(conversation);
    }

    async function handleSendMessage(text) {
        if (!selectedConversation) {
            return;
        }

        setIsSendingMessage(true);
        setPageError("");
        setPageMessage("");

        const optimisticMessage = {
            id: `local-${Date.now()}`,
            author: "me",
            senderName: user?.name || "Вы",
            text,
            timestamp: new Date().toISOString(),
            status: "Отправляется",
        };

        setMessages((current) => [...current, optimisticMessage]);

        try {
            const response = await sendMessage({
                platform: activePlatform,
                recipientId: selectedConversation.conversationId || selectedConversation.senderId,
                text,
            });

            setMessages((current) =>
                current.map((message) =>
                    message.id === optimisticMessage.id
                        ? {
                            ...message,
                            id: response?.messageId || optimisticMessage.id,
                            platformMessageId: response?.messageId || optimisticMessage.platformMessageId,
                            status: "Отправлено",
                        }
                        : message,
                ),
            );
            setPageMessage("Сообщение отправлено.");
            await loadConversations(activePlatform);
        } catch (error) {
            setMessages((current) =>
                current.map((message) =>
                    message.id === optimisticMessage.id
                        ? {
                            ...message,
                            status: "Не отправлено",
                        }
                        : message,
                ),
            );
            setPageError(
                getMessengerErrorMessage(
                    error,
                    "Не удалось отправить сообщение. Проверьте подключение платформы и recipient ID.",
                ),
            );
        } finally {
            setIsSendingMessage(false);
        }
    }

    async function handleLogout() {
        setIsLoggingOut(true);

        try {
            await logout();
            navigate("/login", {
                replace: true,
                state: {
                    sessionMessage: "Вы вышли из системы.",
                },
            });
        } finally {
            setIsLoggingOut(false);
        }
    }

    return (
        <AppLayout
            title="Центр сообщений"
            subtitle="Единое рабочее окно для подключенных мессенджеров, истории диалогов и отправки сообщений."
            user={user}
            role={role}
            onLogout={handleLogout}
            isLoggingOut={isLoggingOut}
        >
            <div className="messenger-workspace">
                <aside className="messenger-sidebar">
                    <section className="platform-panel">
                        <div className="panel-heading">
                            <span className="section-eyebrow">Платформа</span>
                            <h2>Подключение</h2>
                        </div>

                        <div className="platform-tabs" role="tablist" aria-label="Выбор платформы">
                            {SUPPORTED_PLATFORMS.map((platform) => (
                                <button
                                    key={platform.id}
                                    type="button"
                                    className={`platform-tab ${platform.id === activePlatform ? "platform-tab--active" : ""}`}
                                    onClick={() => handlePlatformChange(platform.id)}
                                >
                                    <span>{platform.label}</span>
                                    <small>{platform.mode === "production" ? "live" : "demo"}</small>
                                </button>
                            ))}
                        </div>

                        <p className="platform-panel__description">{platformMeta.description}</p>

                        {connectionMessage ? <div className="auth-alert auth-alert--success">{connectionMessage}</div> : null}
                        {connectionError ? <div className="auth-alert auth-alert--error">{connectionError}</div> : null}

                        <form className="connection-form" onSubmit={handleAddConnection}>
                            <Input
                                label="ID аккаунта в мессенджере"
                                name="platformUserId"
                                placeholder={platformMeta.userIdHint}
                                value={connectionForm.platformUserId}
                                onChange={handleConnectionChange}
                            />

                            <Input
                                label="Токен доступа"
                                name="accessToken"
                                placeholder={platformMeta.tokenHint}
                                value={connectionForm.accessToken}
                                onChange={handleConnectionChange}
                            />

                            <Button type="submit" block isLoading={isConnecting}>
                                Подключить {platformMeta.label}
                            </Button>
                        </form>
                    </section>

                    <ChatList
                        conversations={conversations}
                        selectedConversationId={selectedConversation?.conversationId}
                        platform={activePlatform}
                        isLoading={isLoadingConversations}
                        onSelectConversation={handleSelectConversation}
                    />
                </aside>

                <section className="messenger-main">
                    <div className="messenger-status-row">
                        {pageMessage ? <div className="auth-alert auth-alert--success">{pageMessage}</div> : null}
                        {pageError ? <div className="auth-alert auth-alert--error">{pageError}</div> : null}
                    </div>

                    <ChatWindow
                        conversation={selectedConversation}
                        messages={messages}
                        platformLabel={platformMeta.label}
                        isLoading={isLoadingMessages}
                    />
                    <MessageInput
                        onSend={handleSendMessage}
                        disabled={!selectedConversation}
                        isSending={isSendingMessage}
                    />
                </section>
            </div>
        </AppLayout>
    );
}
