package com.peredereevin.messengerservice.service;

import com.peredereevin.messengerservice.dto.AttachmentData;
import com.peredereevin.messengerservice.dto.MessageAttachmentDto;
import com.peredereevin.messengerservice.dto.MessageDto;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import javax.net.ssl.*;
import java.io.IOException;
import java.net.Proxy;
import java.net.ProxySelector;
import java.net.SocketAddress;
import java.net.URI;
import java.security.cert.X509Certificate;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Service("vk")
public class VkApiClientImpl implements IMessengerClient {

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;
    private final String defaultAccessToken;
    private final String version;
    private final String baseUrl;

    private final Map<Long, String> nameCache = new ConcurrentHashMap<>();

    static {
        disableSslVerification();
        disableSystemProxies();
    }

    private static void disableSslVerification() {
        try {
            TrustManager[] trustAllCerts = new TrustManager[]{
                    new X509TrustManager() {
                        public X509Certificate[] getAcceptedIssuers() { return new X509Certificate[0]; }
                        public void checkClientTrusted(X509Certificate[] certs, String authType) { }
                        public void checkServerTrusted(X509Certificate[] certs, String authType) { }
                    }
            };
            SSLContext sc = SSLContext.getInstance("TLS");
            sc.init(null, trustAllCerts, new java.security.SecureRandom());
            HttpsURLConnection.setDefaultSSLSocketFactory(sc.getSocketFactory());
            HttpsURLConnection.setDefaultHostnameVerifier((hostname, session) -> true);
        } catch (Exception e) {
            log.error("Failed to disable SSL verification", e);
        }
    }

    private static void disableSystemProxies() {
        // Принудительно отключаем использование системных прокси
        System.setProperty("java.net.useSystemProxies", "false");

        // Удаляем системные свойства прокси, если они заданы
        System.clearProperty("http.proxyHost");
        System.clearProperty("http.proxyPort");
        System.clearProperty("https.proxyHost");
        System.clearProperty("https.proxyPort");
        System.clearProperty("http.nonProxyHosts");
        System.clearProperty("socksProxyHost");
        System.clearProperty("socksProxyPort");

        // Устанавливаем дефолтный ProxySelector, который всегда возвращает NO_PROXY
        ProxySelector.setDefault(new ProxySelector() {
            @Override
            public List<Proxy> select(URI uri) {
                return Collections.singletonList(Proxy.NO_PROXY);
            }

            @Override
            public void connectFailed(URI uri, SocketAddress sa, IOException ioe) {
                // ignore
            }
        });
    }

    @Autowired
    public VkApiClientImpl(@Value("${vk.api.base-url}") String baseUrl,
                           @Value("${vk.api.access-token}") String defaultAccessToken,
                           @Value("${vk.api.version}") String version) {
        this(baseUrl, defaultAccessToken, version, createRestTemplate(), new ObjectMapper());
    }

    VkApiClientImpl(
            String baseUrl,
            String defaultAccessToken,
            String version,
            RestTemplate restTemplate,
            ObjectMapper objectMapper
    ) {
        this.restTemplate = restTemplate;
        this.objectMapper = objectMapper;
        this.baseUrl = baseUrl;
        this.defaultAccessToken = defaultAccessToken;
        this.version = version;
    }

    private static RestTemplate createRestTemplate() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setProxy(java.net.Proxy.NO_PROXY);
        factory.setConnectTimeout(java.time.Duration.ofSeconds(5));
        factory.setReadTimeout(java.time.Duration.ofSeconds(10));
        return new RestTemplate(factory);
    }

    @Override
    public List<MessageDto> getConversations(String platformUserId, int count, String accessToken) {
        String token = resolveToken(accessToken);
        String url = String.format(
                "%s/messages.getConversations?access_token=%s&v=%s&count=%d",
                baseUrl, token, version, count);
        log.info("Requesting VK conversations: {}", url);
        return executeConversationsRequest(url, token);
    }

    @Override
    public List<MessageDto> getMessages(String platformUserId, String conversationId, int count, String accessToken) {
        String token = resolveToken(accessToken);
        String url = String.format(
                "%s/messages.getHistory?access_token=%s&v=%s&peer_id=%s&count=%d",
                baseUrl, token, version, conversationId, count);
        log.info("Requesting VK messages: {}", url);
        return executeMessagesRequest(url, conversationId, token);
    }

    @Override
    public String sendMessage(String platformUserId, String recipientId, String text, String accessToken) {
        String token = resolveToken(accessToken);
        // Проверяем, что recipientId передан
        if (recipientId == null || recipientId.isBlank()) {
            log.error("recipientId is null or empty");
            return "Error: recipientId is required";
        }
        try {
            String url = baseUrl + "/messages.send";
            UriComponentsBuilder builder = UriComponentsBuilder.fromUriString(url)
                    .queryParam("access_token", token)
                    .queryParam("v", version)
                    .queryParam("message", text)
                    .queryParam("random_id", System.currentTimeMillis());

            // Определяем, какой параметр использовать: user_id или peer_id
            // Если ID начинается с минуса или содержит более 9 цифр — это peer_id
            if (recipientId.startsWith("-") || recipientId.length() > 9) {
                builder.queryParam("peer_id", recipientId);
            } else {
                builder.queryParam("user_id", recipientId);
            }

            URI uri = builder.build().encode().toUri();
            log.info("Sending VK message: {}", uri);

            ResponseEntity<String> response = restTemplate.getForEntity(uri, String.class);
            JsonNode root = objectMapper.readTree(response.getBody());
            if (root.has("error")) {
                JsonNode error = root.get("error");
                log.error("VK send error: {}", error);
                return "Error: " + error.get("error_msg").asText();
            }
            return root.path("response").asText(); // ID сообщения
        } catch (Exception e) {
            log.error("Failed to send VK message", e);
            return "Error: " + e.getMessage();
        }
    }

    @Override
    public String sendAttachment(
            String platformUserId,
            String recipientId,
            AttachmentData attachment,
            String accessToken
    ) {
        if (recipientId == null || recipientId.isBlank()) {
            throw new IllegalArgumentException("Не указан получатель VK");
        }

        String token = resolveToken(accessToken);
        String vkAttachmentId = isMessagePhoto(attachment.contentType())
                ? uploadMessagePhoto(recipientId, attachment, token)
                : uploadMessageDocument(recipientId, attachment, token);

        MultiValueMap<String, String> parameters = new LinkedMultiValueMap<>();
        parameters.add("peer_id", recipientId);
        parameters.add("random_id", String.valueOf(System.currentTimeMillis()));
        parameters.add("attachment", vkAttachmentId);

        JsonNode response = callVkMethod("messages.send", parameters, token);
        if (response.has("message_id")) {
            return response.path("message_id").asText();
        }
        if (response.has("conversation_message_id")) {
            return response.path("conversation_message_id").asText();
        }
        String messageId = response.asText();
        return messageId.isBlank() ? response.toString() : messageId;
    }

    private String uploadMessagePhoto(String recipientId, AttachmentData attachment, String accessToken) {
        MultiValueMap<String, String> uploadServerParameters = new LinkedMultiValueMap<>();
        uploadServerParameters.add("peer_id", recipientId);
        JsonNode uploadServer = callVkMethod("photos.getMessagesUploadServer", uploadServerParameters, accessToken);
        String uploadUrl = requireText(uploadServer, "upload_url", "VK не вернул адрес загрузки фото");

        JsonNode uploadResult = uploadBinary(uploadUrl, "photo", attachment);
        MultiValueMap<String, String> saveParameters = new LinkedMultiValueMap<>();
        saveParameters.add("server", requireText(uploadResult, "server", "VK не принял фото"));
        saveParameters.add("photo", requireText(uploadResult, "photo", "VK не вернул данные фото"));
        saveParameters.add("hash", requireText(uploadResult, "hash", "VK не вернул hash фото"));

        JsonNode savedPhotos = callVkMethod("photos.saveMessagesPhoto", saveParameters, accessToken);
        JsonNode photo = savedPhotos.isArray() ? savedPhotos.get(0) : savedPhotos;
        return buildVkAttachmentId("photo", photo);
    }

    private String uploadMessageDocument(String recipientId, AttachmentData attachment, String accessToken) {
        MultiValueMap<String, String> uploadServerParameters = new LinkedMultiValueMap<>();
        uploadServerParameters.add("peer_id", recipientId);
        uploadServerParameters.add("type", "doc");
        JsonNode uploadServer = callVkMethod("docs.getMessagesUploadServer", uploadServerParameters, accessToken);
        String uploadUrl = requireText(uploadServer, "upload_url", "VK не вернул адрес загрузки документа");

        JsonNode uploadResult = uploadBinary(uploadUrl, "file", attachment);
        MultiValueMap<String, String> saveParameters = new LinkedMultiValueMap<>();
        saveParameters.add("file", requireText(uploadResult, "file", "VK не принял документ"));
        saveParameters.add("title", attachment.fileName());

        JsonNode savedDocument = callVkMethod("docs.save", saveParameters, accessToken);
        JsonNode document = savedDocument.has("doc") ? savedDocument.path("doc") : savedDocument;
        if (document.isArray()) {
            document = document.get(0);
        }
        return buildVkAttachmentId("doc", document);
    }

    private JsonNode uploadBinary(String uploadUrl, String fieldName, AttachmentData attachment) {
        ByteArrayResource resource = new ByteArrayResource(attachment.content()) {
            @Override
            public String getFilename() {
                return attachment.fileName();
            }
        };

        HttpHeaders fileHeaders = new HttpHeaders();
        fileHeaders.setContentType(MediaType.parseMediaType(attachment.contentType()));
        fileHeaders.setContentDispositionFormData(fieldName, attachment.fileName());

        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        body.add(fieldName, new HttpEntity<>(resource, fileHeaders));

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.MULTIPART_FORM_DATA);

        ResponseEntity<String> response = restTemplate.postForEntity(
                URI.create(uploadUrl),
                new HttpEntity<>(body, headers),
                String.class
        );
        if (!response.getStatusCode().is2xxSuccessful()) {
            throw new IllegalStateException("VK upload server вернул " + response.getStatusCode());
        }
        return parseVkRoot(response.getBody());
    }

    private JsonNode callVkMethod(
            String method,
            MultiValueMap<String, String> parameters,
            String accessToken
    ) {
        UriComponentsBuilder builder = UriComponentsBuilder.fromUriString(baseUrl + "/" + method)
                .queryParam("access_token", accessToken)
                .queryParam("v", version);
        parameters.forEach((name, values) -> values.forEach(value -> builder.queryParam(name, value)));

        ResponseEntity<String> response = restTemplate.getForEntity(builder.build().encode().toUri(), String.class);
        if (!response.getStatusCode().is2xxSuccessful()) {
            throw new IllegalStateException("VK API вернул " + response.getStatusCode());
        }
        return parseVkRoot(response.getBody()).path("response");
    }

    private JsonNode parseVkRoot(String responseBody) {
        JsonNode root = objectMapper.readTree(responseBody);
        if (root.has("error")) {
            JsonNode error = root.path("error");
            throw new IllegalStateException(
                    "VK API: " + error.path("error_msg").asText("неизвестная ошибка")
            );
        }
        return root;
    }

    private String buildVkAttachmentId(String type, JsonNode attachment) {
        if (attachment == null || attachment.isMissingNode()) {
            throw new IllegalStateException("VK не вернул данные сохранённого вложения");
        }
        String ownerId = attachment.path("owner_id").asText();
        String id = attachment.path("id").asText();
        if (ownerId.isBlank() || id.isBlank()) {
            throw new IllegalStateException("VK не вернул идентификатор вложения");
        }
        String accessKey = attachment.path("access_key").asText();
        return type + ownerId + "_" + id + (accessKey.isBlank() ? "" : "_" + accessKey);
    }

    private String requireText(JsonNode node, String field, String message) {
        String value = node.path(field).asText();
        if (value.isBlank()) {
            throw new IllegalStateException(message);
        }
        return value;
    }

    private boolean isMessagePhoto(String contentType) {
        return "image/jpeg".equals(contentType) || "image/png".equals(contentType);
    }

    private String resolveToken(String providedToken) {
        return (providedToken != null && !providedToken.isBlank()) ? providedToken : defaultAccessToken;
    }

    private List<MessageDto> executeConversationsRequest(String url, String accessToken) {
        try {
            ResponseEntity<String> response = restTemplate.getForEntity(url, String.class);
            if (!response.getStatusCode().is2xxSuccessful()) {log.error("VK API returned status: {}", response.getStatusCode());
                return Collections.emptyList();
            }

            JsonNode root = objectMapper.readTree(response.getBody());
            if (root.has("error")) {
                JsonNode error = root.get("error");
                log.error("VK API error: code={}, message={}",
                        error.get("error_code").asText(),
                        error.get("error_msg").asText());
                return Collections.emptyList();
            }

            List<MessageDto> messages = new ArrayList<>();
            JsonNode items = root.path("response").path("items");
            for (JsonNode item : items) {
                JsonNode lastMessage = item.path("last_message");
                if (!lastMessage.isMissingNode()) {
                    MessageDto msg = parseMessage(lastMessage, accessToken);
                    messages.add(msg);
                }
            }
            return messages;
        } catch (HttpClientErrorException e) {
            log.error("VK API client error: {} {}", e.getStatusCode(), e.getResponseBodyAsString());
            return Collections.emptyList();
        } catch (Exception e) {
            log.error("Unexpected error when calling VK API", e);
            return Collections.emptyList();
        }
    }

    private List<MessageDto> executeMessagesRequest(String url, String conversationId, String accessToken) {
        try {
            ResponseEntity<String> response = restTemplate.getForEntity(url, String.class);
            if (!response.getStatusCode().is2xxSuccessful()) {
                log.error("VK API returned status: {}", response.getStatusCode());
                return Collections.emptyList();
            }

            JsonNode root = objectMapper.readTree(response.getBody());
            if (root.has("error")) {
                JsonNode error = root.get("error");
                log.error("VK API error: code={}, message={}",
                        error.get("error_code").asText(),
                        error.get("error_msg").asText());
                return Collections.emptyList();
            }

            List<MessageDto> messages = new ArrayList<>();
            JsonNode items = root.path("response").path("items");
            for (JsonNode item : items) {
                MessageDto msg = parseMessage(item, accessToken);
                msg.setConversationId(conversationId);
                messages.add(msg);
            }
            return messages;
        } catch (HttpClientErrorException e) {
            log.error("VK API client error: {} {}", e.getStatusCode(), e.getResponseBodyAsString());
            return Collections.emptyList();
        } catch (Exception e) {
            log.error("Unexpected error when calling VK API", e);
            return Collections.emptyList();
        }
    }

    private MessageDto parseMessage(JsonNode messageNode, String accessToken) {
        // Безопасное извлечение id
        JsonNode idNode = messageNode.get("id");
        String messageId = idNode != null ? String.valueOf(idNode.asLong()) : "0";

        // Безопасное извлечение from_id
        JsonNode fromIdNode = messageNode.get("from_id");
        long fromId = fromIdNode != null ? fromIdNode.asLong() : 0L;

        // Безопасное извлечение peer_id
        JsonNode peerNode = messageNode.get("peer_id");
        String conversationId = peerNode != null ? String.valueOf(peerNode.asLong()) : "0";

        // Текст может отсутствовать
        String text = messageNode.has("text") ? messageNode.get("text").asText("") : "";
        boolean outgoing = messageNode.path("out").asInt() == 1;
        List<MessageAttachmentDto> attachments = parseAttachments(messageNode);

        // Дата
        long timestamp = messageNode.has("date") ? messageNode.get("date").asLong() : Instant.now().getEpochSecond();

        // Имя отправителя
        String senderName = getSenderName(fromId, accessToken);

        return MessageDto.builder()
                .platformMessageId(messageId)
                .conversationId(conversationId).senderId(String.valueOf(fromId))
                .senderName(senderName)
                .text(text)
                .timestamp(Instant.ofEpochSecond(timestamp))
                .outgoing(outgoing)
                .attachments(attachments)
                .build();
    }

    private List<MessageAttachmentDto> parseAttachments(JsonNode messageNode) {
        JsonNode attachmentNodes = messageNode.path("attachments");
        if (!attachmentNodes.isArray()) {
            return List.of();
        }

        List<MessageAttachmentDto> attachments = new ArrayList<>();
        for (JsonNode attachmentNode : attachmentNodes) {
            String type = attachmentNode.path("type").asText("other");
            attachments.add(parseAttachment(type, attachmentNode.path(type)));
        }
        return attachments;
    }

    private MessageAttachmentDto parseAttachment(String type, JsonNode payload) {
        JsonNode image = switch (type) {
            case "photo" -> largestImage(payload.path("sizes"));
            case "video" -> largestImage(payload.path("image"));
            case "sticker" -> largestImage(payload.path("images"));
            case "doc" -> largestImage(payload.path("preview").path("photo").path("sizes"));
            case "link" -> largestImage(payload.path("photo").path("sizes"));
            default -> null;
        };

        String extension = textOrNull(payload, "ext");
        String url = "audio_message".equals(type)
                ? firstText(payload, "link_mp3", "link_ogg")
                : textOrNull(payload, "url");
        String previewUrl = image == null ? null : textOrNull(image, "url");
        if ("photo".equals(type) && url == null) {
            url = previewUrl;
        }

        return MessageAttachmentDto.builder()
                .id(buildAttachmentHistoryId(type, payload))
                .type(type)
                .title(resolveAttachmentTitle(type, payload))
                .url(url)
                .previewUrl(previewUrl)
                .extension(extension)
                .contentType(resolveAttachmentContentType(type, extension))
                .size(payload.has("size") ? payload.path("size").asLong() : null)
                .width(image != null && image.has("width") ? image.path("width").asInt() : null)
                .height(image != null && image.has("height") ? image.path("height").asInt() : null)
                .duration(payload.has("duration") ? payload.path("duration").asInt() : null)
                .build();
    }

    private JsonNode largestImage(JsonNode images) {
        if (!images.isArray()) {
            return null;
        }

        JsonNode largest = null;
        long largestArea = -1;
        for (JsonNode image : images) {
            long area = (long) image.path("width").asInt() * image.path("height").asInt();
            if (largest == null || area > largestArea) {
                largest = image;
                largestArea = area;
            }
        }
        return largest;
    }

    private String buildAttachmentHistoryId(String type, JsonNode payload) {
        String ownerId = payload.path("owner_id").asText();
        String id = payload.path("id").asText();
        if (!ownerId.isBlank() && !id.isBlank()) {
            return type + ownerId + "_" + id;
        }
        return type + "-" + Integer.toUnsignedString(payload.toString().hashCode());
    }

    private String resolveAttachmentTitle(String type, JsonNode payload) {
        String title = switch (type) {
            case "audio" -> {
                String artist = payload.path("artist").asText();
                String track = payload.path("title").asText();
                yield (artist + (artist.isBlank() || track.isBlank() ? "" : " — ") + track).trim();
            }
            case "link", "doc", "video" -> payload.path("title").asText();
            default -> "";
        };
        if (!title.isBlank()) {
            return title;
        }
        return switch (type) {
            case "photo" -> "Фотография";
            case "doc" -> "Документ";
            case "video" -> "Видео";
            case "audio" -> "Аудиозапись";
            case "audio_message" -> "Голосовое сообщение";
            case "link" -> "Ссылка";
            case "sticker" -> "Стикер";
            default -> "Вложение";
        };
    }

    private String resolveAttachmentContentType(String type, String extension) {
        if ("photo".equals(type) || "sticker".equals(type)) {
            return "image/jpeg";
        }
        if ("audio".equals(type) || "audio_message".equals(type)) {
            return "audio/mpeg";
        }
        if (extension == null) {
            return null;
        }
        return switch (extension.toLowerCase()) {
            case "pdf" -> "application/pdf";
            case "txt" -> "text/plain";
            case "doc" -> "application/msword";
            case "docx" -> "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
            case "xls" -> "application/vnd.ms-excel";
            case "xlsx" -> "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
            case "zip" -> "application/zip";
            default -> "application/octet-stream";
        };
    }

    private String firstText(JsonNode node, String... fields) {
        for (String field : fields) {
            String value = textOrNull(node, field);
            if (value != null) {
                return value;
            }
        }
        return null;
    }

    private String textOrNull(JsonNode node, String field) {
        String value = node.path(field).asText();
        return value.isBlank() ? null : value;
    }

    private String getSenderName(long senderId, String accessToken) {
        if (senderId > 0) {
            return getUserName(senderId, accessToken);
        } else if (senderId < 0) {
            return getGroupName(-senderId, accessToken);
        }
        return "Unknown";
    }

    private String getUserName(long userId, String accessToken) {
        if (userId == 0) return "Unknown User";
        return nameCache.computeIfAbsent(userId, id -> {
            String url = String.format(
                    "%s/users.get?user_ids=%d&access_token=%s&v=%s",
                    baseUrl, id, accessToken, version);
            try {
                ResponseEntity<String> response = restTemplate.getForEntity(url, String.class);
                JsonNode root = objectMapper.readTree(response.getBody());
                JsonNode userNode = root.path("response").get(0);
                if (userNode != null && !userNode.isMissingNode()) {
                    String firstName = userNode.path("first_name").asText("");
                    String lastName = userNode.path("last_name").asText("");
                    return (firstName + " " + lastName).trim();
                }
            } catch (Exception e) {
                log.error("Error fetching user name for id={}", id, e);
            }
            return "Unknown User";
        });
    }

    private String getGroupName(long groupId, String accessToken) {
        if (groupId == 0) return "Unknown Group";
        return nameCache.computeIfAbsent(-groupId, id -> {
            String url = String.format(
                    "%s/groups.getById?group_id=%d&access_token=%s&v=%s",
                    baseUrl, -id, accessToken, version);
            try {
                ResponseEntity<String> response = restTemplate.getForEntity(url, String.class);
                JsonNode root = objectMapper.readTree(response.getBody());
                JsonNode groupNode = root.path("response").get(0);
                if (groupNode != null && !groupNode.isMissingNode()) {
                    return groupNode.path("name").asText("Unknown Group");
                }
            } catch (Exception e) {
                log.error("Error fetching group name for id={}", -id, e);
            }
            return "Unknown Group";
        });
    }
}
