import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import { extractApiErrorMessage } from "@/features/auth/authApi";
import { useAuth } from "@/features/auth/AuthContext";
import AttachmentInput from "@/features/messenger/components/AttachmentInput";
import ChatList from "@/features/messenger/components/ChatList";
import ChatWindow from "@/features/messenger/components/ChatWindow";
import MessageInput from "@/features/messenger/components/MessageInput";
import { useMessengerRealtime } from "@/features/messenger/useMessengerRealtime";
import { useNotifications } from "@/features/notifications/NotificationsContext";
import {
    SUPPORTED_PLATFORMS,
    addConnection,
    getConversations,
    getMessengerErrorMessage,
    getMessages,
    getPlatformMeta,
    isPlatformNotConnectedError,
    removeConnection,
    sendAttachment,
    sendMessage,
    uploadAndSendAttachment,
} from "@/features/messenger/messengerApi";

const DEFAULT_PLATFORM = "VK";
const CONVERSATION_POLL_INTERVAL = 15_000;

function mapConversationToMessage(conversation) {
    return {
        id: conversation.platformMessageId || `${conversation.conversationId}-${conversation.timestamp}`,
        platformMessageId: conversation.platformMessageId,
        conversationId: conversation.conversationId,
        senderId: conversation.senderId,
        senderName: conversation.senderName,
        text: conversation.text,
        timestamp: conversation.timestamp,
        outgoing: conversation.outgoing,
        author: conversation.outgoing ? "me" : "contact",
        attachments: conversation.attachments || [],
    };
}

function getRecipientId(conversation) {
    return conversation?.conversationId || conversation?.senderId || "";
}

function getRealtimeStatusLabel(status) {
    switch (status) {
        case "connected":
            return "В сети";
        case "connecting":
            return "Подключение...";
        case "reconnecting":
            return "Переподключение...";
        case "error":
            return "Нет соединения";
        default:
            return "Автообновление";
    }
}

function getVerificationErrorMessage(error) {
    return extractApiErrorMessage(error, "Не удалось выполнить подтверждение. Повторите попытку позже.", {
        400: "Проверьте код из письма. Он должен состоять из 6 цифр.",
        401: "Сессия истекла. Войдите в систему заново и повторите отправку кода.",
        429: "Код уже запрашивали недавно. Подождите минуту и повторите попытку.",
        500: "Сервис отправки писем временно недоступен. Повторите попытку позже.",
    });
}

export default function MessengerPage() {
    const navigate = useNavigate();
    const { pushNotification } = useNotifications();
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
    const [isDisconnecting, setIsDisconnecting] = useState(false);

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
    const [isSendingAttachment, setIsSendingAttachment] = useState(false);
    const [lastSyncAt, setLastSyncAt] = useState(null);
    const [isLoggingOut, setIsLoggingOut] = useState(false);

    const platformMeta = useMemo(() => getPlatformMeta(activePlatform), [activePlatform]);
    const isActivePlatformConnected = Boolean(connectedPlatforms[activePlatform]);
    const isAccountVerified = user?.isAccountVerified === true;

    async function loadConversations(platform = activePlatform, { silent = false } = {}) {
        if (!silent) {
            setIsLoadingConversations(true);
            setPageError("");
            setPageMessage("");
        }

        try {
            const nextConversations = await getConversations(platform, 20);
            setConversations(nextConversations);
            setSelectedConversation((currentConversation) => {
                const currentId = currentConversation?.conversationId;
                const stillExists = nextConversations.some((item) => item.conversationId === currentId);
                return stillExists ? currentConversation : nextConversations[0] || null;
            });
            setConnectedPlatforms((current) => ({
                ...current,
                [platform]: true,
            }));
            setLastSyncAt(new Date());

            if (nextConversations.length > 0) {
                return;
            }

            setMessages([]);
            if (!silent) {
                setPageMessage("Для выбранной платформы пока нет диалогов.");
            }
        } catch (error) {
            if (silent) {
                return;
            }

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
            if (!silent) {
                setIsLoadingConversations(false);
            }
        }
    }

    async function loadMessages(conversation, { silent = false } = {}) {
        if (!conversation) {
            setMessages([]);
            return;
        }

        if (!silent) {
            setIsLoadingMessages(true);
            setPageError("");
        }

        try {
            const nextMessages = await getMessages({
                platform: activePlatform,
                conversationId: conversation.conversationId,
                count: 50,
            });

            setMessages(nextMessages.length ? nextMessages : [mapConversationToMessage(conversation)]);
        } catch (error) {
            if (silent) {
                return;
            }

            setMessages([mapConversationToMessage(conversation)]);
            setPageError(
                getMessengerErrorMessage(
                    error,
                    "Не удалось загрузить историю. Последнее сообщение показано из списка диалогов.",
                ),
            );
        } finally {
            if (!silent) {
                setIsLoadingMessages(false);
            }
        }
    }

    const { status: realtimeStatus, lastEventAt: lastRealtimeEventAt } = useMessengerRealtime({
        enabled: isActivePlatformConnected,
        onNewMessage: (event) => {
            pushNotification({
                title: `Новое сообщение · ${event.platform || platformMeta.label}`,
                message: event.preview,
                tone: "info",
            });

            if (event.platform && event.platform !== activePlatform) {
                return;
            }

            loadConversations(activePlatform, { silent: true });
            if (selectedConversation?.conversationId === event.conversationId) {
                loadMessages(selectedConversation, { silent: true });
            }
        },
        onInvalidEvent: (error) => {
            console.warn("Не удалось обработать событие мессенджера", error);
        },
    });

    useEffect(() => {
        if (realtimeStatus !== "connected") {
            return;
        }

        loadConversations(activePlatform, { silent: true });
        if (selectedConversation) {
            loadMessages(selectedConversation, { silent: true });
        }
    }, [realtimeStatus]);

    useEffect(() => {
        loadConversations(activePlatform);
    }, [activePlatform]);

    useEffect(() => {
        loadMessages(selectedConversation);
    }, [selectedConversation]);

    useEffect(() => {
        if (!isActivePlatformConnected) {
            return undefined;
        }

        const intervalId = window.setInterval(() => {
            loadConversations(activePlatform, { silent: true });
        }, CONVERSATION_POLL_INTERVAL);

        return () => window.clearInterval(intervalId);
    }, [activePlatform, isActivePlatformConnected]);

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
            setVerificationMessage(`Код отправлен на ${user?.email || "почту аккаунта"}.`);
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
            pushNotification({
                title: `${platformMeta.label} подключен`,
                message: "Диалоги будут обновляться автоматически.",
                tone: "success",
            });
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

    async function handleRemoveConnection() {
        setIsDisconnecting(true);
        setConnectionError("");
        setConnectionMessage("");

        try {
            await removeConnection(activePlatform);
            setConnectedPlatforms((current) => ({
                ...current,
                [activePlatform]: false,
            }));
            setConversations([]);
            setMessages([]);
            setSelectedConversation(null);
            setLastSyncAt(null);
            setConnectionMessage(`${platformMeta.label} отключен.`);
            pushNotification({
                title: `${platformMeta.label} отключен`,
                tone: "success",
            });
        } catch (error) {
            setConnectionError(
                getMessengerErrorMessage(error, `Не удалось отключить ${platformMeta.label}. Повторите попытку позже.`),
            );
        } finally {
            setIsDisconnecting(false);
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

    async function handleSendAttachment({ file, fileUrl, fileName, onProgress }) {
        if (!selectedConversation) {
            return;
        }

        if (activePlatform !== "VK") {
            setPageError("Отправка фото и файлов доступна только для VK.");
            return;
        }

        const recipientId = getRecipientId(selectedConversation);
        if (!recipientId) {
            setPageError("Не удалось определить получателя для выбранного диалога.");
            return;
        }

        setIsSendingAttachment(true);
        setPageError("");
        setPageMessage("");

        try {
            const sentFileName = file?.name || fileName;
            let result;

            if (file) {
                result = await uploadAndSendAttachment({
                    platform: activePlatform,
                    recipientId,
                    file,
                    onProgress,
                });
            } else {
                result = await sendAttachment({
                    platform: activePlatform,
                    recipientId,
                    fileUrl,
                    fileName,
                });
            }

            const attachmentUrl = result?.fileUrl || fileUrl || "";
            const contentType = result?.contentType || file?.type || "application/octet-stream";
            const isImage = contentType.startsWith("image/");
            const extension = sentFileName?.includes(".") ? sentFileName.split(".").pop() : "";
            setMessages((currentMessages) => [
                ...currentMessages,
                {
                    id: `local-attachment-${Date.now()}`,
                    platformMessageId: result?.messageId,
                    conversationId: selectedConversation.conversationId,
                    senderName: user?.name || "Вы",
                    author: "me",
                    outgoing: true,
                    text: "",
                    timestamp: new Date().toISOString(),
                    status: "Отправлено",
                    attachments: [
                        {
                            id: result?.messageId || `file-${Date.now()}`,
                            type: isImage ? "photo" : "doc",
                            title: sentFileName,
                            url: attachmentUrl,
                            previewUrl: isImage ? attachmentUrl : "",
                            contentType,
                            extension,
                            size: result?.size || file?.size,
                        },
                    ],
                },
            ]);

            setPageMessage(`Файл «${sentFileName}» отправлен.`);
            pushNotification({
                title: "Файл отправлен",
                message: sentFileName,
                tone: "success",
            });
            await loadConversations(activePlatform, { silent: true });
        } catch (error) {
            const message = getMessengerErrorMessage(
                error,
                "Не удалось отправить файл. Проверьте его и повторите попытку.",
            );
            setPageError(message);
            pushNotification({
                title: "Ошибка отправки файла",
                message,
                tone: "error",
            });
            throw error;
        } finally {
            setIsSendingAttachment(false);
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
            title="Connect"
            subtitle="Диалоги из подключенных каналов"
            user={user}
            role={role}
            onLogout={handleLogout}
            isLoggingOut={isLoggingOut}
        >
            {isAccountVerified ? (
                <section className="verification-panel verification-panel--confirmed" aria-label="Почта подтверждена">
                    <div className="verification-panel__content">
                        <span className="section-eyebrow">Безопасность аккаунта</span>
                        <h2>Почта подтверждена</h2>
                    </div>

                    <div className="verification-panel__status">
                        <span className="verification-badge verification-badge--verified">Подтверждена</span>
                        <span className="verification-panel__email">{user?.email || "email не указан"}</span>
                    </div>
                </section>
            ) : (
                <section className="verification-panel verification-panel--compact">
                    <div className="verification-panel__halo" aria-hidden="true" />

                    <div className="verification-panel__content">
                        <span className="section-eyebrow">Безопасность аккаунта</span>
                        <h2>Подтвердите почту</h2>
                        <p>Введите код из письма, чтобы открыть все функции рабочего пространства.</p>
                    </div>

                    <div className="verification-panel__status">
                        <span className="verification-badge">Не подтверждена</span>
                        <span className="verification-panel__email">{user?.email || "email не указан"}</span>
                    </div>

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
                </section>
            )}

            <div className="messenger-workspace">
                <aside className="messenger-sidebar">
                    <section className="platform-panel">
                        <div className="panel-heading">
                            <span className="section-eyebrow">Подключения</span>
                            <h2>Каналы</h2>
                            <p className="platform-panel__description">
                                Выберите источник сообщений.
                            </p>
                        </div>

                        <div className="platform-tabs">
                            {SUPPORTED_PLATFORMS.map((platform) => {
                                const isConnected = Boolean(connectedPlatforms[platform.id]);

                                return (
                                    <button
                                        key={platform.id}
                                        type="button"
                                        data-platform={platform.id.toLowerCase()}
                                        className={`platform-tab ${
                                            activePlatform === platform.id ? "platform-tab--active" : ""
                                        } ${isConnected ? "platform-tab--connected" : ""}`}
                                        onClick={() => handlePlatformChange(platform.id)}
                                    >
                                        <span className="platform-tab__icon" aria-hidden="true">
                                            {platform.id === "VK" ? "VK" : platform.label.slice(0, 1).toUpperCase()}
                                        </span>
                                        <span className="platform-tab__label">{platform.label}</span>
                                        <small>{isConnected ? "подключено" : platform.badge}</small>
                                    </button>
                                );
                            })}
                        </div>

                        <details className="connection-settings">
                            <summary>
                                <span>
                                    <strong>{platformMeta.label}</strong>
                                    <small>{isActivePlatformConnected ? "Канал подключён" : "Требуется настройка"}</small>
                                </span>
                                <span>{isActivePlatformConnected ? "Настроить" : "Подключить"}</span>
                            </summary>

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
                                hint="Токен передаётся напрямую сервису подключения."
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

                                {isActivePlatformConnected ? (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        block
                                        onClick={handleRemoveConnection}
                                        isLoading={isDisconnecting}
                                    >
                                        Отключить {platformMeta.label}
                                    </Button>
                                ) : null}
                            </div>
                        </form>
                        </details>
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
                        {isActivePlatformConnected ? (
                            <div className="messenger-sync">
                                <span className={`status-dot status-dot--${realtimeStatus}`} aria-hidden="true" />
                                <span>{getRealtimeStatusLabel(realtimeStatus)}</span>
                                {lastRealtimeEventAt ? (
                                    <small>Последнее событие: {lastRealtimeEventAt.toLocaleTimeString("ru-RU")}</small>
                                ) : lastSyncAt ? (
                                    <small>Последняя синхронизация: {lastSyncAt.toLocaleTimeString("ru-RU")}</small>
                                ) : null}
                            </div>
                        ) : null}
                        {selectedConversation && pageMessage ? (
                            <div className="auth-alert auth-alert--success">{pageMessage}</div>
                        ) : null}
                        {selectedConversation && pageError ? (
                            <div className="auth-alert auth-alert--error">{pageError}</div>
                        ) : null}
                    </div>

                    <ChatWindow
                        conversation={selectedConversation}
                        messages={messages}
                        platformLabel={platformMeta.label}
                        isLoading={isLoadingMessages}
                        notice={pageError || pageMessage}
                        noticeTone={pageError ? "error" : "info"}
                    />

                    <div className="messenger-composer">
                        <AttachmentInput
                            onSend={handleSendAttachment}
                            disabled={!selectedConversation || activePlatform !== "VK"}
                            isSending={isSendingAttachment}
                            unavailableReason={
                                activePlatform !== "VK"
                                    ? "Фото и файлы доступны только для VK"
                                    : "Выберите диалог для отправки файла"
                            }
                        />

                        <MessageInput
                            onSend={handleSendMessage}
                            disabled={!selectedConversation}
                            isSending={isSendingMessage}
                        />
                    </div>
                </section>
            </div>
        </AppLayout>
    );
}
