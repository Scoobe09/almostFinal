package com.peredereevin.messengerservice.service;

import com.peredereevin.messengerservice.domain.StoredAttachment;
import com.peredereevin.messengerservice.dto.AttachmentData;
import com.peredereevin.messengerservice.repository.StoredAttachmentRepository;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Service
public class AttachmentStorageService {
    private static final String OCTET_STREAM = "application/octet-stream";
    private static final Map<String, Set<String>> ALLOWED_TYPES = Map.ofEntries(
            Map.entry(".jpg", Set.of("image/jpeg", OCTET_STREAM)),
            Map.entry(".jpeg", Set.of("image/jpeg", OCTET_STREAM)),
            Map.entry(".png", Set.of("image/png", OCTET_STREAM)),
            Map.entry(".webp", Set.of("image/webp", OCTET_STREAM)),
            Map.entry(".pdf", Set.of("application/pdf", OCTET_STREAM)),
            Map.entry(".doc", Set.of("application/msword", OCTET_STREAM)),
            Map.entry(".docx", Set.of("application/vnd.openxmlformats-officedocument.wordprocessingml.document", OCTET_STREAM)),
            Map.entry(".xls", Set.of("application/vnd.ms-excel", OCTET_STREAM)),
            Map.entry(".xlsx", Set.of("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", OCTET_STREAM)),
            Map.entry(".txt", Set.of("text/plain", OCTET_STREAM)),
            Map.entry(".csv", Set.of("text/csv", "application/vnd.ms-excel", OCTET_STREAM)),
            Map.entry(".zip", Set.of("application/zip", "application/x-zip-compressed", OCTET_STREAM))
    );

    private final StoredAttachmentRepository repository;
    private final Path storageRoot;
    private final long maxSizeBytes;

    public AttachmentStorageService(
            StoredAttachmentRepository repository,
            @Value("${attachments.storage-dir:./data/uploads}") String storageDirectory,
            @Value("${attachments.max-size-bytes:20971520}") long maxSizeBytes
    ) {
        this.repository = repository;
        this.storageRoot = Path.of(storageDirectory).toAbsolutePath().normalize();
        this.maxSizeBytes = maxSizeBytes;
    }

    @PostConstruct
    void initializeStorage() {
        try {
            Files.createDirectories(storageRoot);
        } catch (IOException error) {
            throw new IllegalStateException("Не удалось подготовить хранилище вложений", error);
        }
    }

    public StoredAttachment store(String userId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new AttachmentException(HttpStatus.BAD_REQUEST, "Выберите непустой файл");
        }
        if (file.getSize() > maxSizeBytes) {
            throw new AttachmentException(HttpStatus.PAYLOAD_TOO_LARGE, "Размер файла превышает 20 МБ");
        }

        String originalFileName = normalizeFileName(file.getOriginalFilename());
        String extension = extractExtension(originalFileName);
        String contentType = Optional.ofNullable(file.getContentType())
                .filter(value -> !value.isBlank())
                .orElse(OCTET_STREAM)
                .toLowerCase(Locale.ROOT);

        Set<String> allowedContentTypes = ALLOWED_TYPES.get(extension);
        if (allowedContentTypes == null || !allowedContentTypes.contains(contentType)) {
            throw new AttachmentException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Этот формат файла не поддерживается");
        }

        UUID attachmentId = UUID.randomUUID();
        String storageFileName = attachmentId + extension;
        Path target = resolveStoragePath(storageFileName);

        try {
            Files.copy(file.getInputStream(), target, StandardCopyOption.REPLACE_EXISTING);
            StoredAttachment attachment = StoredAttachment.builder()
                    .id(attachmentId)
                    .userId(userId)
                    .originalFileName(originalFileName)
                    .storageFileName(storageFileName)
                    .contentType(contentType)
                    .size(file.getSize())
                    .build();
            return repository.save(attachment);
        } catch (IOException error) {
            throw new AttachmentException(HttpStatus.INTERNAL_SERVER_ERROR, "Не удалось сохранить файл", error);
        } catch (RuntimeException error) {
            try {
                Files.deleteIfExists(target);
            } catch (IOException ignored) {
                // The database error is more useful to the caller.
            }
            throw error;
        }
    }

    public StoredAttachment getOwnedAttachment(String userId, String fileUrl) {
        UUID attachmentId = parseAttachmentId(fileUrl);
        return repository.findByIdAndUserId(attachmentId, userId)
                .orElseThrow(() -> new AttachmentException(HttpStatus.NOT_FOUND, "Вложение не найдено"));
    }

    public StoredAttachment getOwnedAttachment(String userId, UUID attachmentId) {
        return repository.findByIdAndUserId(attachmentId, userId)
                .orElseThrow(() -> new AttachmentException(HttpStatus.NOT_FOUND, "Вложение не найдено"));
    }

    public AttachmentData read(StoredAttachment attachment) {
        Path path = resolveStoragePath(attachment.getStorageFileName());
        try {
            return new AttachmentData(
                    attachment.getOriginalFileName(),
                    attachment.getContentType(),
                    attachment.getSize(),
                    Files.readAllBytes(path)
            );
        } catch (IOException error) {
            throw new AttachmentException(HttpStatus.NOT_FOUND, "Файл вложения недоступен", error);
        }
    }

    public Resource loadResource(StoredAttachment attachment) {
        Path path = resolveStoragePath(attachment.getStorageFileName());
        if (!Files.isRegularFile(path)) {
            throw new AttachmentException(HttpStatus.NOT_FOUND, "Файл вложения недоступен");
        }
        return new FileSystemResource(path);
    }

    private String normalizeFileName(String originalFileName) {
        String candidate = Optional.ofNullable(originalFileName).orElse("").trim().replace('\\', '/');
        if (candidate.isBlank() || candidate.contains("..")) {
            throw new AttachmentException(HttpStatus.BAD_REQUEST, "Некорректное имя файла");
        }
        String fileName = candidate.substring(candidate.lastIndexOf('/') + 1);
        if (fileName.isBlank() || fileName.length() > 255) {
            throw new AttachmentException(HttpStatus.BAD_REQUEST, "Некорректное имя файла");
        }
        return fileName;
    }

    private String extractExtension(String fileName) {
        int dotIndex = fileName.lastIndexOf('.');
        if (dotIndex < 1 || dotIndex == fileName.length() - 1) {
            throw new AttachmentException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "У файла отсутствует поддерживаемое расширение");
        }
        return fileName.substring(dotIndex).toLowerCase(Locale.ROOT);
    }

    private UUID parseAttachmentId(String fileUrl) {
        if (fileUrl == null || fileUrl.isBlank()) {
            throw new AttachmentException(HttpStatus.BAD_REQUEST, "Не указан идентификатор вложения");
        }
        String normalized = fileUrl.trim();
        int slashIndex = normalized.lastIndexOf('/');
        String rawId = slashIndex >= 0 ? normalized.substring(slashIndex + 1) : normalized;
        try {
            return UUID.fromString(rawId);
        } catch (IllegalArgumentException error) {
            throw new AttachmentException(HttpStatus.BAD_REQUEST, "Некорректный идентификатор вложения");
        }
    }

    private Path resolveStoragePath(String storageFileName) {
        Path resolved = storageRoot.resolve(storageFileName).normalize();
        if (!resolved.startsWith(storageRoot)) {
            throw new AttachmentException(HttpStatus.BAD_REQUEST, "Некорректный путь вложения");
        }
        return resolved;
    }
}
