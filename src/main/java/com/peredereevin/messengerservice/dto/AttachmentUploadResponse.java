package com.peredereevin.messengerservice.dto;

public record AttachmentUploadResponse(
        String attachmentId,
        String fileUrl,
        String fileName,
        long size,
        String contentType
) {
}
