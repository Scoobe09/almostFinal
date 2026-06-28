package com.peredereevin.messengerservice.service;

import com.peredereevin.messengerservice.domain.InboundMessage;
import com.peredereevin.messengerservice.domain.Platform;
import com.peredereevin.messengerservice.domain.StoredAttachment;
import com.peredereevin.messengerservice.domain.UserMessengerConnection;
import com.peredereevin.messengerservice.dto.AttachmentData;
import com.peredereevin.messengerservice.dto.MessageDto;
import com.peredereevin.messengerservice.repository.InboundMessageRepository;
import com.peredereevin.messengerservice.repository.UserMessengerConnectionRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@Slf4j
public class MessageService {
    private final Map<String, IMessengerClient> clients;
    private final InboundMessageRepository messageRepository;
    private final UserMessengerConnectionRepository connectionRepository;
    private final EncryptionService encryptionService;
    private final AttachmentStorageService attachmentStorageService;

    public MessageService(Map<String, IMessengerClient> clients,
                          InboundMessageRepository messageRepository,
                          UserMessengerConnectionRepository connectionRepository,
                          EncryptionService encryptionService,
                          AttachmentStorageService attachmentStorageService) {
        this.clients = clients;
        this.messageRepository = messageRepository;
        this.connectionRepository = connectionRepository;
        this.encryptionService = encryptionService;
        this.attachmentStorageService = attachmentStorageService;
    }

    @Transactional
    public List<MessageDto> getConversations(String userId, Platform platform, int count) {
        IMessengerClient client = getClient(platform);
        UserMessengerConnection conn = connectionRepository
                .findByUserIdAndPlatform(userId, platform)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Пользователь не подключил платформу " + platform));

        String accessToken = encryptionService.decrypt(conn.getAccessToken());   // расшифровываем

        List<MessageDto> dtos = client.getConversations(conn.getPlatformUserId(), count, accessToken);

        List<InboundMessage> entities = dtos.stream()
                .map(dto -> InboundMessage.builder()
                        .platformMessageId(dto.getPlatformMessageId())
                        .platform(platform)
                        .userId(userId)
                        .senderId(dto.getSenderId())
                        .senderName(dto.getSenderName())
                        .text(dto.getText())
                        .timestamp(dto.getTimestamp())
                        .fetchedAt(Instant.now())
                        .build())
                .collect(Collectors.toList());
        messageRepository.saveAll(entities);
        return dtos;
    }

    @Transactional
    public List<MessageDto> getMessages(String userId, Platform platform, String conversationId, int count) {
        IMessengerClient client = getClient(platform);
        UserMessengerConnection conn = connectionRepository
                .findByUserIdAndPlatform(userId, platform)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Пользователь не подключил платформу " + platform));

        String accessToken = encryptionService.decrypt(conn.getAccessToken());   // расшифровываем

        return client.getMessages(conn.getPlatformUserId(), conversationId, count, accessToken);
    }

    public void addConnection(String userId, Platform platform, String platformUserId, String accessToken) {
        String encryptedToken = encryptionService.encrypt(accessToken);   // шифруем перед сохранением
        UserMessengerConnection conn = UserMessengerConnection.builder()
                .userId(userId)
                .platform(platform)
                .platformUserId(platformUserId)
                .accessToken(encryptedToken)
                .build();
        connectionRepository.save(conn);
    }

    @Transactional
    public void removeConnection(String userId, Platform platform) {
        if (!connectionRepository.existsByUserIdAndPlatform(userId, platform)) {
            throw new IllegalArgumentException("Подключение " + platform + " не найдено");
        }
        connectionRepository.deleteByUserIdAndPlatform(userId, platform);
    }

    public String sendMessage(String userId, Platform platform, String recipientId, String text) {
        IMessengerClient client = getClient(platform);
        UserMessengerConnection conn = connectionRepository
                .findByUserIdAndPlatform(userId, platform)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Пользователь не подключил платформу " + platform));

        String accessToken = encryptionService.decrypt(conn.getAccessToken());   // расшифровываем

        return client.sendMessage(conn.getPlatformUserId(), recipientId, text, accessToken);
    }

    public String sendAttachment(String userId, Platform platform, String recipientId, String fileUrl) {
        if (platform != Platform.VK) {
            throw new IllegalArgumentException("Отправка фото и файлов доступна только для VK");
        }
        if (recipientId == null || recipientId.isBlank()) {
            throw new IllegalArgumentException("Не указан получатель вложения");
        }

        StoredAttachment storedAttachment = attachmentStorageService.getOwnedAttachment(userId, fileUrl);
        AttachmentData attachment = attachmentStorageService.read(storedAttachment);
        IMessengerClient client = getClient(platform);
        UserMessengerConnection connection = connectionRepository
                .findByUserIdAndPlatform(userId, platform)
                .orElseThrow(() -> new IllegalArgumentException("Пользователь не подключил платформу " + platform));
        String accessToken = encryptionService.decrypt(connection.getAccessToken());

        return client.sendAttachment(
                connection.getPlatformUserId(),
                recipientId,
                attachment,
                accessToken
        );
    }

    private IMessengerClient getClient(Platform platform) {
        String beanName = platform.name().toLowerCase();
        IMessengerClient client = clients.get(beanName);
        if (client == null) {
            throw new IllegalArgumentException("Нет клиента для платформы: " + platform);
        }
        return client;
    }
}
