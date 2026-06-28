import { useEffect, useRef, useState } from "react";
import { getStoredAccessToken } from "@/features/auth/authApi";
import { getMessengerRealtimeConfig, handleMessengerEvent } from "./realtimeEvents";

const INITIAL_RECONNECT_DELAY = 1_000;
const MAX_RECONNECT_DELAY = 30_000;
const MAX_DEDUPLICATION_KEYS = 200;

function resolveWebSocketUrl(rawUrl, config) {
    const url = new URL(rawUrl, window.location.href);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";

    if (config.authMode === "query") {
        const token = getStoredAccessToken();
        if (token) {
            url.searchParams.set(config.tokenQueryParam, token);
        }
    }

    return url.toString();
}

export function useMessengerRealtime({ enabled = true, onNewMessage, onUnknownEvent, onInvalidEvent } = {}) {
    const [status, setStatus] = useState("disabled");
    const [lastEventAt, setLastEventAt] = useState(null);
    const [reconnectKey, setReconnectKey] = useState(0);
    const handlersRef = useRef({ onNewMessage, onUnknownEvent, onInvalidEvent });

    useEffect(() => {
        handlersRef.current = { onNewMessage, onUnknownEvent, onInvalidEvent };
    }, [onNewMessage, onUnknownEvent, onInvalidEvent]);

    useEffect(() => {
        const config = getMessengerRealtimeConfig();
        if (!enabled || !config.enabled) {
            setStatus("disabled");
            return undefined;
        }

        let socket = null;
        let reconnectTimer = null;
        let reconnectAttempt = 0;
        let isDisposed = false;
        const processedEvents = new Set();

        function scheduleReconnect() {
            if (isDisposed || reconnectTimer) {
                return;
            }

            const delay = Math.min(INITIAL_RECONNECT_DELAY * 2 ** reconnectAttempt, MAX_RECONNECT_DELAY);
            reconnectAttempt += 1;
            setStatus("reconnecting");
            reconnectTimer = window.setTimeout(() => {
                reconnectTimer = null;
                connect();
            }, delay);
        }

        function connect() {
            if (isDisposed || socket?.readyState === WebSocket.OPEN || socket?.readyState === WebSocket.CONNECTING) {
                return;
            }

            setStatus(reconnectAttempt > 0 ? "reconnecting" : "connecting");
            socket = new WebSocket(resolveWebSocketUrl(config.url, config));

            socket.addEventListener("open", () => {
                reconnectAttempt = 0;
                setStatus("connected");
            });

            socket.addEventListener("message", (messageEvent) => {
                try {
                    handleMessengerEvent(messageEvent.data, {
                        onNewMessage: (event) => {
                            if (processedEvents.has(event.id)) {
                                return;
                            }

                            processedEvents.add(event.id);
                            if (processedEvents.size > MAX_DEDUPLICATION_KEYS) {
                                processedEvents.delete(processedEvents.values().next().value);
                            }

                            setLastEventAt(new Date());
                            handlersRef.current.onNewMessage?.(event);
                        },
                        onUnknownEvent: (event) => handlersRef.current.onUnknownEvent?.(event),
                    });
                } catch (error) {
                    handlersRef.current.onInvalidEvent?.(error, messageEvent.data);
                }
            });

            socket.addEventListener("error", () => setStatus("error"));
            socket.addEventListener("close", scheduleReconnect);
        }

        function handleOnline() {
            if (socket?.readyState !== WebSocket.OPEN) {
                scheduleReconnect();
            }
        }

        connect();
        window.addEventListener("online", handleOnline);

        return () => {
            isDisposed = true;
            window.removeEventListener("online", handleOnline);
            if (reconnectTimer) {
                window.clearTimeout(reconnectTimer);
            }
            socket?.close(1000, "Client cleanup");
        };
    }, [enabled, reconnectKey]);

    return {
        status,
        lastEventAt,
        reconnect: () => setReconnectKey((current) => current + 1),
    };
}
