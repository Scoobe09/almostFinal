package com.peredereevin.messengerservice.controller;

import com.peredereevin.messengerservice.domain.Platform;
import com.peredereevin.messengerservice.dto.MessageDto;
import com.peredereevin.messengerservice.dto.SendAttachmentRequest;
import com.peredereevin.messengerservice.service.AttachmentException;
import com.peredereevin.messengerservice.service.MessageService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequiredArgsConstructor
public class MessageController {

    private final MessageService messageService;

    /**
     * Получение списка бесед для указанной платформы.
     * Требует предварительного добавления подключения через POST /api/connections.
     */
    @GetMapping("/conversations")
    public List<MessageDto> getConversations(@AuthenticationPrincipal Jwt jwt,
                                             @RequestParam Platform platform,
                                             @RequestParam(defaultValue = "20") int count) {
        String userId = jwt.getSubject();
        return messageService.getConversations(userId, platform, count);
    }

    /**
     * Получение истории сообщений конкретной беседы.
     */
    @GetMapping("/conversations/{conversationId}/messages")
    public List<MessageDto> getMessages(@AuthenticationPrincipal Jwt jwt,
                                        @PathVariable String conversationId,
                                        @RequestParam Platform platform,
                                        @RequestParam(defaultValue = "20") int count) {
        String userId = jwt.getSubject();
        return messageService.getMessages(userId, platform, conversationId, count);
    }

    /**
     * Добавление подключения к мессенджеру.
     * Пока токен не используется (берётся из конфига), но сохраняется для будущего использования.
     */
    @PostMapping("/connections")
    public ResponseEntity<?> addConnection(@AuthenticationPrincipal Jwt jwt,
                                           @RequestBody Map<String, String> body) {
        String userId = jwt.getSubject();
        Platform platform = Platform.valueOf(body.get("platform").toUpperCase());
        String platformUserId = body.get("platformUserId");
        String accessToken = body.get("accessToken");

        messageService.addConnection(userId, platform, platformUserId, accessToken);
        return ResponseEntity.ok(Map.of("message", "Подключение успешно добавлено"));
    }

    @DeleteMapping("/connections/{platform}")
    public ResponseEntity<?> removeConnection(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable Platform platform
    ) {
        try {
            messageService.removeConnection(jwt.getSubject(), platform);
            return ResponseEntity.ok(Map.of("message", "Подключение удалено"));
        } catch (IllegalArgumentException error) {
            return ResponseEntity.badRequest().body(Map.of("error", error.getMessage()));
        }
    }

    @PostMapping("/send")
    public ResponseEntity<?> sendMessage(@AuthenticationPrincipal Jwt jwt,
                                         @RequestBody Map<String, String> body) {
        String userId = jwt.getSubject();
        Platform platform = Platform.valueOf(body.get("platform").toUpperCase());
        String recipientId = body.get("recipientId");
        String text = body.get("text");

        if (text == null || text.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Текст сообщения не может быть пустым"));
        }



        try {
            String result = messageService.sendMessage(userId, platform, recipientId, text);
            return ResponseEntity.ok(Map.of("messageId", result));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", "Internal error"));
        }
    }

    @PostMapping("/send-attachment")
    public ResponseEntity<?> sendAttachment(
            @AuthenticationPrincipal Jwt jwt,
            @RequestBody SendAttachmentRequest request
    ) {
        if (request.platform() == null || request.recipientId() == null || request.fileUrl() == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Не заполнены параметры вложения"));
        }

        try {
            String messageId = messageService.sendAttachment(
                    jwt.getSubject(),
                    request.platform(),
                    request.recipientId(),
                    request.fileUrl()
            );
            return ResponseEntity.ok(Map.of(
                    "messageId", messageId,
                    "fileName", request.fileName() == null ? "" : request.fileName()
            ));
        } catch (AttachmentException error) {
            return ResponseEntity.status(error.getStatus()).body(Map.of("error", error.getMessage()));
        } catch (IllegalArgumentException error) {
            return ResponseEntity.badRequest().body(Map.of("error", error.getMessage()));
        } catch (Exception error) {
            return ResponseEntity.status(502).body(Map.of("error", "VK не удалось отправить вложение"));
        }
    }
}
