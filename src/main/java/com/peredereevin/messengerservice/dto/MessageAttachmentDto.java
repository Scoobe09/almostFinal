package com.peredereevin.messengerservice.dto;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class MessageAttachmentDto {
    private String id;
    private String type;
    private String title;
    private String url;
    private String previewUrl;
    private String extension;
    private String contentType;
    private Long size;
    private Integer width;
    private Integer height;
    private Integer duration;
}
