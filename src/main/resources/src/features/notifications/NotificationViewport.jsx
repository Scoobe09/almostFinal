import { useNotifications } from "./NotificationsContext";

export default function NotificationViewport() {
    const { notifications, removeNotification } = useNotifications();

    return (
        <aside className="notification-viewport" aria-live="polite" aria-label="Уведомления">
            {notifications.map((notification) => (
                <article
                    key={notification.id}
                    className={`notification-toast notification-toast--${notification.tone}`}
                    role={notification.tone === "error" ? "alert" : "status"}
                >
                    <div className="notification-toast__marker" aria-hidden="true" />
                    <div className="notification-toast__content">
                        <strong>{notification.title}</strong>
                        {notification.message ? <p>{notification.message}</p> : null}
                    </div>
                    <button
                        type="button"
                        className="notification-toast__close"
                        aria-label="Закрыть уведомление"
                        onClick={() => removeNotification(notification.id)}
                    >
                        ×
                    </button>
                </article>
            ))}
        </aside>
    );
}
