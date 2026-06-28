package com.peredereevin.messengerservice.dto;

import com.peredereevin.messengerservice.domain.Platform;

public record SendAttachmentRequest(
        Platform platform,
        String recipientId,
        String fileUrl,
        String fileName
) {
}
