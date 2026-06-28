import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";

const NotificationsContext = createContext(null);
const DEFAULT_DURATION = 5_000;
const MAX_VISIBLE_NOTIFICATIONS = 5;

function createNotificationId() {
    return globalThis.crypto?.randomUUID?.() || `notification-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function NotificationsProvider({ children }) {
    const [notifications, setNotifications] = useState([]);
    const timersRef = useRef(new Map());

    function removeNotification(id) {
        const timerId = timersRef.current.get(id);
        if (timerId) {
            window.clearTimeout(timerId);
            timersRef.current.delete(id);
        }

        setNotifications((current) => current.filter((notification) => notification.id !== id));
    }

    function pushNotification({ title, message = "", tone = "info", duration = DEFAULT_DURATION }) {
        const id = createNotificationId();
        const notification = { id, title, message, tone };

        setNotifications((current) => [...current.slice(-(MAX_VISIBLE_NOTIFICATIONS - 1)), notification]);

        if (duration > 0) {
            const timerId = window.setTimeout(() => removeNotification(id), duration);
            timersRef.current.set(id, timerId);
        }

        return id;
    }

    function clearNotifications() {
        timersRef.current.forEach((timerId) => window.clearTimeout(timerId));
        timersRef.current.clear();
        setNotifications([]);
    }

    useEffect(
        () => () => {
            timersRef.current.forEach((timerId) => window.clearTimeout(timerId));
        },
        [],
    );

    const value = useMemo(
        () => ({ notifications, pushNotification, removeNotification, clearNotifications }),
        [notifications],
    );

    return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications() {
    const context = useContext(NotificationsContext);

    if (!context) {
        throw new Error("useNotifications должен использоваться внутри NotificationsProvider");
    }

    return context;
}
