package com.peredereevin.messengerservice.service;

import com.peredereevin.messengerservice.domain.StoredAttachment;
import com.peredereevin.messengerservice.repository.StoredAttachmentRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AttachmentStorageServiceTest {
    @TempDir
    Path storageDirectory;

    @Mock
    StoredAttachmentRepository repository;

    AttachmentStorageService service;

    @BeforeEach
    void setUp() {
        service = new AttachmentStorageService(repository, storageDirectory.toString(), 1024);
        service.initializeStorage();
    }

    @Test
    void storesAllowedFileUnderServerGeneratedName() {
        when(repository.save(any(StoredAttachment.class))).thenAnswer(invocation -> invocation.getArgument(0));
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "photo.png",
                "image/png",
                new byte[]{1, 2, 3, 4}
        );

        StoredAttachment attachment = service.store("user@example.com", file);

        assertThat(attachment.getOriginalFileName()).isEqualTo("photo.png");
        assertThat(attachment.getStorageFileName()).startsWith(attachment.getId().toString());
        assertThat(Files.exists(storageDirectory.resolve(attachment.getStorageFileName()))).isTrue();
    }

    @Test
    void rejectsUnsupportedFileType() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "script.exe",
                "application/octet-stream",
                new byte[]{1}
        );

        assertThatThrownBy(() -> service.store("user@example.com", file))
                .isInstanceOfSatisfying(AttachmentException.class, error ->
                        assertThat(error.getStatus()).isEqualTo(HttpStatus.UNSUPPORTED_MEDIA_TYPE)
                );
    }

    @Test
    void rejectsFileAboveConfiguredLimit() {
        byte[] content = new byte[1025];
        MockMultipartFile file = new MockMultipartFile("file", "report.pdf", "application/pdf", content);

        assertThatThrownBy(() -> service.store("user@example.com", file))
                .isInstanceOfSatisfying(AttachmentException.class, error ->
                        assertThat(error.getStatus()).isEqualTo(HttpStatus.PAYLOAD_TOO_LARGE)
                );
    }
}
