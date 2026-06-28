package com.peredereevin.messengerservice.service;

import com.peredereevin.messengerservice.dto.AttachmentData;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestTemplate;
import tools.jackson.databind.ObjectMapper;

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
