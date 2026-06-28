package com.peredereevin.messengerservice.dto;

public record AttachmentData(
        String fileName,
        String contentType,
        long size,
        byte[] content
) {
}
