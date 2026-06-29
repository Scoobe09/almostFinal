package com.peredereevin.messengerservice.service;

import com.peredereevin.messengerservice.dto.AttachmentData;
import com.peredereevin.messengerservice.dto.MessageDto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestTemplate;
import tools.jackson.databind.ObjectMapper;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class VkApiClientImplTest {
    private RestTemplate restTemplate;
    private MockRestServiceServer server;
    private VkApiClientImpl client;

    @BeforeEach
    void setUp() {
        restTemplate = new RestTemplate();
        server = MockRestServiceServer.bindTo(restTemplate).build();
        client = new VkApiClientImpl(
                "https://api.vk.test/method",
                "",
                "5.131",
                restTemplate,
                new ObjectMapper()
        );
    }

    @Test
    void uploadsAndSendsMessagePhoto() {
        expectGet("photos.getMessagesUploadServer", "peer_id=2000000001",
                "{\"response\":{\"upload_url\":\"https://upload.vk.test/photo\"}}");
        expectMultipart("https://upload.vk.test/photo", "{\"server\":1,\"photo\":\"photo-json\",\"hash\":\"hash-value\"}");
        expectGet("photos.saveMessagesPhoto", "photo=photo-json",
                "{\"response\":[{\"owner_id\":10,\"id\":20,\"access_key\":\"photo-key\"}]}");
        expectGet("messages.send", "attachment=photo10_20_photo-key", "{\"response\":987}");

        String messageId = client.sendAttachment(
                "platform-user",
                "2000000001",
                new AttachmentData("photo.png", "image/png", 3, new byte[]{1, 2, 3}),
                "vk-token"
        );

        assertThat(messageId).isEqualTo("987");
        server.verify();
    }

    @Test
    void uploadsAndSendsDocument() {
        expectGet("docs.getMessagesUploadServer", "peer_id=123456789",
                "{\"response\":{\"upload_url\":\"https://upload.vk.test/document\"}}");
        expectMultipart("https://upload.vk.test/document", "{\"file\":\"document-token\"}");
        expectGet("docs.save", "file=document-token",
                "{\"response\":{\"type\":\"doc\",\"doc\":{\"owner_id\":30,\"id\":40,\"access_key\":\"doc-key\"}}}");
        expectGet("messages.send", "attachment=doc30_40_doc-key", "{\"response\":654}");

        String messageId = client.sendAttachment(
                "platform-user",
                "123456789",
                new AttachmentData("report.pdf", "application/pdf", 3, new byte[]{4, 5, 6}),
                "vk-token"
        );

        assertThat(messageId).isEqualTo("654");
        server.verify();
    }

    @Test
    void mapsPhotosAndDocumentsFromMessageHistory() {
        expectGet(
                "messages.getHistory",
                "peer_id=123456789",
                """
                {"response":{"items":[{
                  "id":101,
                  "from_id":42,
                  "peer_id":123456789,
                  "out":1,
                  "date":1710000000,
                  "text":"Файлы для проверки",
                  "attachments":[
                    {"type":"photo","photo":{"owner_id":42,"id":7,"sizes":[
                      {"url":"https://cdn.vk.test/small.jpg","width":100,"height":80},
                      {"url":"https://cdn.vk.test/large.jpg","width":1200,"height":900}
                    ]}},
                    {"type":"doc","doc":{"owner_id":42,"id":8,"title":"Отчёт.pdf","size":2048,"ext":"pdf","url":"https://cdn.vk.test/report.pdf"}}
                  ]
                }]}}
                """
        );
        expectGet(
                "users.get",
                "user_ids=42",
                "{\"response\":[{\"first_name\":\"Иван\",\"last_name\":\"Петров\"}]}"
        );

        List<MessageDto> messages = client.getMessages("platform-user", "123456789", 50, "vk-token");

        assertThat(messages).hasSize(1);
        MessageDto message = messages.getFirst();
        assertThat(message.isOutgoing()).isTrue();
        assertThat(message.getAttachments()).hasSize(2);
        assertThat(message.getAttachments().get(0).getType()).isEqualTo("photo");
        assertThat(message.getAttachments().get(0).getPreviewUrl()).isEqualTo("https://cdn.vk.test/large.jpg");
        assertThat(message.getAttachments().get(1).getTitle()).isEqualTo("Отчёт.pdf");
        assertThat(message.getAttachments().get(1).getContentType()).isEqualTo("application/pdf");
        assertThat(message.getAttachments().get(1).getSize()).isEqualTo(2048L);
        server.verify();
    }

    private void expectGet(String methodName, String expectedQuery, String responseBody) {
        server.expect(request -> {
                    String uri = request.getURI().toString();
                    assertThat(uri).contains("/" + methodName + "?");
                    assertThat(uri).contains(expectedQuery);
                    assertThat(uri).contains("access_token=vk-token");
                })
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess(responseBody, MediaType.APPLICATION_JSON));
    }

    private void expectMultipart(String uploadUrl, String responseBody) {
        server.expect(request -> {
                    assertThat(request.getURI().toString()).isEqualTo(uploadUrl);
                    assertThat(request.getHeaders().getContentType()).isNotNull();
                    assertThat(request.getHeaders().getContentType().isCompatibleWith(MediaType.MULTIPART_FORM_DATA)).isTrue();
                })
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess(responseBody, MediaType.APPLICATION_JSON));
    }
}
