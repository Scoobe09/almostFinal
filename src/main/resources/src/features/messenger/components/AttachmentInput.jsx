import { useState } from "react";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import { getAttachmentUploadConfig } from "@/features/messenger/messengerApi";

const ACCEPTED_FILE_TYPES = ".pdf,.doc,.docx,.xls,.xlsx,.txt,.csv,.png,.jpg,.jpeg,.webp,.zip";
const ACCEPTED_EXTENSIONS = new Set(ACCEPTED_FILE_TYPES.split(","));

function getFileName(fileUrl) {
    return fileUrl.split(/[\\/]/).filter(Boolean).pop() || "";
}

function formatFileSize(size) {
    if (size < 1024) {
        return `${size} Б`;
    }
    if (size < 1024 * 1024) {
        return `${Math.round(size / 1024)} КБ`;
    }
    return `${(size / (1024 * 1024)).toFixed(1)} МБ`;
}

export default function AttachmentInput({ onSend, disabled = false, isSending = false, unavailableReason = "" }) {
    const uploadConfig = getAttachmentUploadConfig();
    const [isOpen, setIsOpen] = useState(false);
    const [selectedFile, setSelectedFile] = useState(null);
    const [fileUrl, setFileUrl] = useState("");
    const [fileName, setFileName] = useState("");
    const [validationError, setValidationError] = useState("");
    const [uploadProgress, setUploadProgress] = useState(0);

    function handleFileChange(event) {
        const file = event.target.files?.[0] || null;
        setValidationError("");
        setUploadProgress(0);

        if (!file) {
            setSelectedFile(null);
            return;
        }

        const maxSizeBytes = uploadConfig.maxSizeMb * 1024 * 1024;
        if (file.size > maxSizeBytes) {
            setSelectedFile(null);
            setValidationError(`Размер файла не должен превышать ${uploadConfig.maxSizeMb} МБ.`);
            return;
        }

        const extension = file.name.includes(".") ? `.${file.name.split(".").pop().toLowerCase()}` : "";
        if (!ACCEPTED_EXTENSIONS.has(extension)) {
            setSelectedFile(null);
            setValidationError("Этот формат файла не поддерживается.");
            return;
        }

        setSelectedFile(file);
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setValidationError("");

        if (disabled || isSending) {
            return;
        }

        if (uploadConfig.enabled) {
            if (!selectedFile) {
                setValidationError("Выберите файл для отправки.");
                return;
            }

            try {
                await onSend({ file: selectedFile, onProgress: setUploadProgress });
                setSelectedFile(null);
                setUploadProgress(0);
                setIsOpen(false);
            } catch {
                setUploadProgress(0);
            }
            return;
        }

        const normalizedUrl = fileUrl.trim();
        const normalizedName = fileName.trim() || getFileName(normalizedUrl);
        if (!normalizedUrl || !normalizedName) {
            setValidationError("Укажите путь и название файла.");
            return;
        }

        try {
            await onSend({ fileUrl: normalizedUrl, fileName: normalizedName });
            setFileUrl("");
            setFileName("");
            setIsOpen(false);
        } catch {
            // The parent renders the API error and the form remains filled for retry.
        }
    }

    return (
        <section className="attachment-input">
            <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled}
                onClick={() => setIsOpen((current) => !current)}
                aria-label={isOpen ? "Закрыть вложения" : "Добавить вложение"}
                title={disabled && unavailableReason ? unavailableReason : isOpen ? "Закрыть" : "Добавить фото или файл"}
            >
                {isOpen ? (
                    <svg className="messenger-icon" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="m6.7 5.3 12 12-1.4 1.4-12-12 1.4-1.4Zm10.6 0 1.4 1.4-12 12-1.4-1.4 12-12Z" />
                    </svg>
                ) : (
                    <svg className="messenger-icon" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M8.6 18.7a5 5 0 0 1 0-7.1l6.1-6.1a3.5 3.5 0 0 1 5 5l-7.4 7.4a2 2 0 1 1-2.8-2.8l6.7-6.7 1.4 1.4-6.7 6.7 0 .1 0 .1h.1l7.3-7.4a1.5 1.5 0 0 0-2.1-2.1l-6.1 6.1a3 3 0 0 0 4.2 4.2l5.4-5.4 1.4 1.4-5.4 5.4a5 5 0 0 1-7.1-.2Z" />
                    </svg>
                )}
            </Button>

            {isOpen ? (
                <form className="attachment-input__form" onSubmit={handleSubmit}>
                    <div className="attachment-input__heading">
                        <strong>Отправка фото или файла</strong>
                        <span>
                            {uploadConfig.enabled
                                ? `Выберите файл размером до ${uploadConfig.maxSizeMb} МБ.`
                                : "Backend пока принимает только путь к файлу, который уже находится на сервере."}
                        </span>
                    </div>

                    {uploadConfig.enabled ? (
                        <label className="attachment-dropzone">
                            <input
                                type="file"
                                accept={ACCEPTED_FILE_TYPES}
                                onChange={handleFileChange}
                                disabled={isSending}
                            />
                            <span className="attachment-dropzone__icon" aria-hidden="true">+</span>
                            <span>
                                <strong>{selectedFile ? selectedFile.name : "Выбрать файл"}</strong>
                                <small>
                                    {selectedFile
                                        ? formatFileSize(selectedFile.size)
                                        : "PDF, Office, изображения, текстовые файлы или ZIP"}
                                </small>
                            </span>
                        </label>
                    ) : (
                        <div className="attachment-input__fields">
                            <Input
                                label="Путь к файлу на сервере"
                                value={fileUrl}
                                onChange={(event) => {
                                    const nextUrl = event.target.value;
                                    setFileUrl(nextUrl);
                                    if (!fileName) {
                                        setFileName(getFileName(nextUrl));
                                    }
                                }}
                                placeholder="/uploads/report.pdf"
                                disabled={isSending}
                            />
                            <Input
                                label="Название файла"
                                value={fileName}
                                onChange={(event) => setFileName(event.target.value)}
                                placeholder="report.pdf"
                                disabled={isSending}
                            />
                        </div>
                    )}

                    {validationError ? <div className="auth-alert auth-alert--error">{validationError}</div> : null}

                    {isSending && uploadConfig.enabled ? (
                        <div className="attachment-progress" aria-label={`Загрузка: ${uploadProgress}%`}>
                            <span style={{ width: `${uploadProgress}%` }} />
                        </div>
                    ) : null}

                    <Button
                        type="submit"
                        isLoading={isSending}
                        disabled={uploadConfig.enabled ? !selectedFile : !fileUrl.trim()}
                    >
                        Отправить файл
                    </Button>
                </form>
            ) : null}
        </section>
    );
}
