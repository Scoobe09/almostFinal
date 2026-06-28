package com.peredereevin.messengerservice.controller;

import com.peredereevin.messengerservice.domain.StoredAttachment;
import com.peredereevin.messengerservice.dto.AttachmentUploadResponse;
import com.peredereevin.messengerservice.service.AttachmentStorageService;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

@RestController
@RequestMapping("/attachments")
@RequiredArgsConstructor
public class AttachmentController {
    private final AttachmentStorageService attachmentStorageService;

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<AttachmentUploadResponse> upload(
            @AuthenticationPrincipal Jwt jwt,
            @RequestPart("file") MultipartFile file
    ) {
        StoredAttachment attachment = attachmentStorageService.store(jwt.getSubject(), file);
        return ResponseEntity.status(201).body(new AttachmentUploadResponse(
                attachment.getId().toString(),
                "/attachments/" + attachment.getId(),
                attachment.getOriginalFileName(),
                attachment.getSize(),
                attachment.getContentType()
        ));
    }

    @GetMapping("/{attachmentId}")
    public ResponseEntity<Resource> download(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID attachmentId
    ) {
        StoredAttachment attachment = attachmentStorageService.getOwnedAttachment(jwt.getSubject(), attachmentId);
        Resource resource = attachmentStorageService.loadResource(attachment);
        ContentDisposition disposition = ContentDisposition.attachment()
                .filename(attachment.getOriginalFileName(), StandardCharsets.UTF_8)
                .build();

        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(attachment.getContentType()))
                .contentLength(attachment.getSize())
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .body(resource);
    }
}
