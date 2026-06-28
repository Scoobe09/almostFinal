package com.peredereevin.messengerservice.repository;

import com.peredereevin.messengerservice.domain.StoredAttachment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface StoredAttachmentRepository extends JpaRepository<StoredAttachment, UUID> {
    Optional<StoredAttachment> findByIdAndUserId(UUID id, String userId);
}
