import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import { extractApiErrorMessage } from "@/features/auth/authApi";
import { useAuth } from "@/features/auth/AuthContext";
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
    isPlatformNotConnectedError,
    sendMessage,
} from "@/features/messenger/messengerApi";

const DEFAULT_PLATFORM = "VK";
const LOCAL_MAILBOX_URL = "http://localhost:8025";

function mapConversationToMessage(conversation) {
    return {
        id: conversation.platformMessageId || `${conversation.conversationId}-${conversation.timestamp}`,
        platformMessageId: conversation.platformMessageId,
        conversationId: conversation.conversationId,
        senderId: conversation.senderId,
        senderName: conversation.senderName,
        text: conversation.text,
        timestamp: conversation.timestamp,
    };
}

function getRecipientId(conversation) {
    return conversation?.conversationId || conversation?.senderId || "";
}

function getVerificationErrorMessage(error) {
    return extractApiErrorMessage(error, "Не удалось выполнить подтверждение. Повторите попытку позже.", {
        400: "Проверьте код из письма. Он должен состоять из 6 цифр.",
        401: "Сессия истекла. Войдите в систему заново и повторите отправку кода.",
        429: "Код уже запрашивали недавно. Подождите минуту и повторите попытку.",
        500: "Не удалось отправить письмо с кодом. Проверьте SMTP-настройки или Mailpit в Docker.",
    });
}

export default function MessengerPage() {
    const navigate = useNavigate();
    const {
        user,
        role,
        logout,
        refreshProfile,
        sendVerificationOtp,
        verifyEmailOtp,
    } = useAuth();

    const [activePlatform, setActivePlatform] = useState(DEFAULT_PLATFORM);
    const [connectedPlatforms, setConnectedPlatforms] = useState({});
    const [connectionForm, setConnectionForm] = useState({
        platformUserId: "",
        accessToken: "",
    });
    const [connectionMessage, setConnectionMessage] = useState("");
    const [connectionError, setConnectionError] = useState("");
    const [isConnecting, setIsConnecting] = useState(false);

    const [verificationOtp, setVerificationOtp] = useState("");
    const [verificationMessage, setVerificationMessage] = useState("");
    const [verificationError, setVerificationError] = useState("");
    const [isSendingOtp, setIsSendingOtp] = useState(false);
    const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);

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
    const isActivePlatformConnected = Boolean(connectedPlatforms[activePlatform]);
    const isAccountVerified = user?.isAccountVerified === true;

    async function loadConversations(platform = activePlatform) {
        setIsLoadingConversations(true);
        setPageError("");
        setPageMessage("");

        try {
            const nextConversations = await getConversations(platform, 20);
            setConversations(nextConversations);
            setSelectedConversation(nextConversations[0] || null);

            if (nextConversations.length > 0) {
                setConnectedPlatforms((current) => ({
                    ...current,
                    [platform]: true,
                }));
                return;
            }

            setMessages([]);
            setPageMessage("Для выбранной платформы пока нет диалогов.");
        } catch (error) {
            setConversations([]);
            setMessages([]);
            setSelectedConversation(null);

            const message = getMessengerErrorMessage(
                error,
                "Не удалось загрузить диалоги. Проверьте подключение платформы.",
            );

            if (isPlatformNotConnectedError(error)) {
                setConnectedPlatforms((current) => ({
                    ...current,
                    [platform]: false,
                }));
                setPageMessage(message);
            } else {
                setPageError(message);
            }
        } finally {
            setIsLoadingConversations(false);
        }
    }

    async function loadMessages(conversation) {
        if (!conversation) {
            setMessages([]);
            return;
        }

        setIsLoadingMessages(true);
        setPageError("");

        try {
            const nextMessages = await getMessages({
                platform: activePlatform,
                conversationId: conversation.conversationId,
                count: 50,
            });

            setMessages(nextMessages.length ? nextMessages : [mapConversationToMessage(conversation)]);
        } catch (error) {
            setMessages([mapConversationToMessage(conversation)]);
            setPageError(
                getMessengerErrorMessage(
                    error,
                    "Не удалось загрузить историю. Последнее сообщение показано из списка диалогов.",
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
        loadMessages(selectedConversation);
    }, [selectedConversation]);

    function handlePlatformChange(platform) {
        setActivePlatform(platform);
        setConnectionForm({
            platformUserId: "",
            accessToken: "",
        });
        setConnectionError("");
        setConnectionMessage("");
        setPageError("");
        setPageMessage("");
    }

    function handleConnectionFieldChange(event) {
        const { name, value } = event.target;

        setConnectionForm((currentForm) => ({
            ...currentForm,
            [name]: value,
        }));
        setConnectionError("");
        setConnectionMessage("");
    }

    async function handleSendVerificationOtp() {
        setIsSendingOtp(true);
        setVerificationError("");
        setVerificationMessage("");

        try {
            await sendVerificationOtp();
            setVerificationMessage(
                `Код отправлен на ${user?.email || "почту аккаунта"}. В Docker-режиме письмо можно открыть в Mailpit.`,
            );
        } catch (error) {
            setVerificationError(getVerificationErrorMessage(error));
        } finally {
            setIsSendingOtp(false);
        }
    }

    async function handleVerifyEmail(event) {
        event.preventDefault();

        const otp = verificationOtp.trim();
        if (!/^\d{6}$/.test(otp)) {
            setVerificationError("Введите 6 цифр из письма.");
            return;
        }

        setIsVerifyingOtp(true);
        setVerificationError("");
        setVerificationMessage("");

        try {
            await verifyEmailOtp(otp);
            await refreshProfile();
            setVerificationOtp("");
            setVerificationMessage("Email подтвержден. Аккаунт готов к работе.");
        } catch (error) {
            setVerificationError(getVerificationErrorMessage(error));
        } finally {
            setIsVerifyingOtp(false);
        }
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

            setConnectedPlatforms((current) => ({
                ...current,
                [activePlatform]: true,
            }));
            setConnectionMessage(`${platformMeta.label} подключен. Обновляем список диалогов.`);
            setConnectionForm({
                platformUserId: "",
                accessToken: "",
            });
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

    async function handleSendMessage(text) {
        if (!selectedConversation) {
            return;
        }

        const recipientId = getRecipientId(selectedConversation);
        if (!recipientId) {
            setPageError("Не удалось определить получателя для выбранного диалога.");
            return;
        }

        setIsSendingMessage(true);
        setPageError("");
        setPageMessage("");

        const optimisticMessage = {
            id: `local-${Date.now()}`,
            platformMessageId: `local-${Date.now()}`,
            conversationId: selectedConversation.conversationId,
            senderName: user?.name || "Вы",
            author: "me",
            text,
            timestamp: new Date().toISOString(),
            status: "Отправляется",
        };

        setMessages((currentMessages) => [...currentMessages, optimisticMessage]);

        try {
            const response = await sendMessage({
                platform: activePlatform,
                recipientId,
                text,
            });

            setMessages((currentMessages) =>
                currentMessages.map((message) =>
                    message.id === optimisticMessage.id
                        ? {
                              ...message,
                              platformMessageId: response?.messageId || optimisticMessage.platformMessageId,
                              status: "Отправлено",
                          }
                        : message,
                ),
            );
        } catch (error) {
            setMessages((currentMessages) =>
                currentMessages.map((message) =>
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
                    "Не удалось отправить сообщение. Проверьте подключение платформы.",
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
            navigate("/login", { replace: true });
        } finally {
            setIsLoggingOut(false);
        }
    }

    return (
        <AppLayout
            title="Корпоративный мессенджер"
            subtitle="Единая панель для рабочих диалогов, подключенных платформ и защищенной отправки сообщений."
            user={user}
            role={role}
            onLogout={handleLogout}
            isLoggingOut={isLoggingOut}
        >
            <section className={`verification-panel ${isAccountVerified ? "verification-panel--verified" : ""}`}>
                <div className="verification-panel__halo" aria-hidden="true" />

                <div className="verification-panel__content">
                    <span className="section-eyebrow">Профиль доступа</span>
                    <h2>{isAccountVerified ? "Email подтвержден" : "Подтвердите email"}</h2>
                    <p>
                        {isAccountVerified
                            ? "Аккаунт прошел проверку, рабочие разделы доступны без дополнительных действий."
                            : "Запросите одноразовый код и введите его здесь. В Docker-режиме письмо приходит в Mailpit."}
                    </p>

                    {!isAccountVerified ? (
                        <a className="verification-panel__mailpit" href={LOCAL_MAILBOX_URL} target="_blank" rel="noreferrer">
                            Открыть локальную почту Docker
                        </a>
                    ) : null}
                </div>

                <div className="verification-panel__status">
                    <span className={`verification-badge ${isAccountVerified ? "verification-badge--ok" : ""}`}>
                        {isAccountVerified ? "Подтвержден" : "Требуется код"}
                    </span>
                    <span className="verification-panel__email">{user?.email || "email не указан"}</span>
                </div>

                {!isAccountVerified ? (
                    <form className="verification-form" onSubmit={handleVerifyEmail}>
                        {verificationMessage ? (
                            <div className="auth-alert auth-alert--success">{verificationMessage}</div>
                        ) : null}
                        {verificationError ? (
                            <div className="auth-alert auth-alert--error">{verificationError}</div>
                        ) : null}

                        <div className="verification-form__row">
                            <Input
                                label="Код из письма"
                                value={verificationOtp}
                                onChange={(event) => {
                                    setVerificationOtp(event.target.value.replace(/\D/g, "").slice(0, 6));
                                    setVerificationError("");
                                }}
                                placeholder="123456"
                                inputMode="numeric"
                                maxLength={6}
                            />

                            <div className="verification-form__actions">
                                <Button type="button" variant="ghost" onClick={handleSendVerificationOtp} isLoading={isSendingOtp}>
                                    Отправить код
                                </Button>
                                <Button type="submit" isLoading={isVerifyingOtp}>
                                    Подтвердить
                                </Button>
                            </div>
                        </div>
                    </form>
                ) : null}
            </section>

            <div className="messenger-workspace">
                <aside className="messenger-sidebar">
                    <section className="platform-panel">
                        <div className="panel-heading">
                            <span className="section-eyebrow">Каналы</span>
                            <h2>Подключение платформы</h2>
                            <p className="platform-panel__description">
                                Выберите источник сообщений. VK работает как реальная интеграция, остальные каналы
                                помогают проверить интерфейс и backend без внешних аккаунтов.
                            </p>
                        </div>

                        <div className="platform-tabs">
                            {SUPPORTED_PLATFORMS.map((platform) => {
                                const isConnected = Boolean(connectedPlatforms[platform.id]);

                                return (
                                    <button
                                        key={platform.id}
                                        type="button"
                                        className={`platform-tab ${
                                            activePlatform === platform.id ? "platform-tab--active" : ""
                                        } ${isConnected ? "platform-tab--connected" : ""}`}
                                        onClick={() => handlePlatformChange(platform.id)}
                                    >
                                        <span>{platform.label}</span>
                                        <small>{isConnected ? "подключено" : platform.badge}</small>
                                    </button>
                                );
                            })}
                        </div>

                        <div className={`connection-card connection-card--${platformMeta.tone}`}>
                            <div>
                                <span className="connection-card__eyebrow">Текущий канал</span>
                                <h3>{platformMeta.label}</h3>
                                <p>{platformMeta.description}</p>
                            </div>

                            <span
                                className={`connection-status ${
                                    isActivePlatformConnected ? "connection-status--online" : ""
                                }`}
                            >
                                {isActivePlatformConnected ? "Подключено" : "Нужно подключение"}
                            </span>
                        </div>

                        <div className="connection-checklist">
                            {platformMeta.requirements.map((requirement) => (
                                <span key={requirement}>{requirement}</span>
                            ))}
                        </div>

                        {connectionMessage ? <div className="auth-alert auth-alert--success">{connectionMessage}</div> : null}
                        {connectionError ? <div className="auth-alert auth-alert--error">{connectionError}</div> : null}

                        <form className="connection-form" onSubmit={handleAddConnection}>
                            <Input
                                label="ID аккаунта"
                                name="platformUserId"
                                value={connectionForm.platformUserId}
                                onChange={handleConnectionFieldChange}
                                placeholder={platformMeta.userIdHint}
                                autoComplete="off"
                            />

                            <Input
                                label="Токен доступа"
                                name="accessToken"
                                type="password"
                                value={connectionForm.accessToken}
                                onChange={handleConnectionFieldChange}
                                placeholder={platformMeta.tokenHint}
                                autoComplete="off"
                                hint="Токен отправляется только на backend и не сохраняется в браузере."
                            />

                            <div className="connection-actions">
                                <Button type="submit" block isLoading={isConnecting}>
                                    {isActivePlatformConnected ? `Обновить ${platformMeta.label}` : `Подключить ${platformMeta.label}`}
                                </Button>

                                <Button
                                    type="button"
                                    variant="ghost"
                                    block
                                    onClick={() => loadConversations(activePlatform)}
                                    isLoading={isLoadingConversations}
                                >
                                    Обновить диалоги
                                </Button>
                            </div>
                        </form>
                    </section>

                    <ChatList
                        conversations={conversations}
                        selectedConversationId={selectedConversation?.conversationId}
                        platform={activePlatform}
                        isLoading={isLoadingConversations}
                        onSelectConversation={setSelectedConversation}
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
