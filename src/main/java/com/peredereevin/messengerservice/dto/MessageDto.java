package com.peredereevin.messengerservice.dto;

import lombok.Builder;
import lombok.Data;
import java.time.Instant;
import java.util.List;

@Data
@Builder
public class MessageDto {
    private String platformMessageId;
    private String conversationId;      // ID беседы (для getMessages)
    private String senderId;
    private String senderName;
    private String text;
    private Instant timestamp;
    private boolean outgoing;
    private List<MessageAttachmentDto> attachments;
}
