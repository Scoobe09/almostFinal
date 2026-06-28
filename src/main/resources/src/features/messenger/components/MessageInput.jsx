import { useState } from "react";
import Button from "@/components/ui/Button";

export default function MessageInput({ onSend, disabled = false, isSending = false }) {
    const [message, setMessage] = useState("");

    async function handleSubmit(event) {
        event.preventDefault();

        const trimmedMessage = message.trim();
        if (!trimmedMessage || disabled || isSending) {
            return;
        }

        await onSend(trimmedMessage);
        setMessage("");
    }

    function handleKeyDown(event) {
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            handleSubmit(event);
        }
    }

    return (
        <form className="message-input" onSubmit={handleSubmit}>
            <label className="message-input__field">
                <span className="visually-hidden">Введите сообщение</span>
                <textarea
                    rows={1}
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={disabled ? "Выберите диалог, чтобы отправить сообщение" : "Напишите сообщение..."}
                    disabled={disabled || isSending}
                />
            </label>

            <Button
                type="submit"
                disabled={disabled || !message.trim()}
                isLoading={isSending}
                aria-label="Отправить сообщение"
                title="Отправить"
            >
                <svg className="messenger-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M3.7 11.1 19 4.5c.8-.3 1.5.4 1.2 1.2l-5.1 14.1c-.3.8-1.4.9-1.8.2l-2.8-4.4-4.3 2.2c-.8.4-1.7-.2-1.5-1.1l.9-4.1-2.2-.5c-.9-.2-1-1.4-.2-1.8l.5-.2Zm3.7 1.9-.5 2.3 3.1-1.6 6.2-5.5L7.4 13Zm4.5 1.4 2.1 3.2 3.3-9.1-5.4 5.9Z" />
                </svg>
            </Button>
        </form>
    );
}
