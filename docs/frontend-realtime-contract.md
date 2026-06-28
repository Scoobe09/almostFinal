# Frontend contract: attachments, webhooks and realtime notifications

## Event flow

~~~
VK/Dion webhook -> messenger-service -> database -> Kafka -> WebSocket -> frontend
~~~

The frontend must not receive provider-specific webhooks directly. Messenger-service verifies the webhook, deduplicates it, persists the message and publishes a normalized user event.

## WebSocket endpoint

Proposed endpoint: GET /ws.

Recommended authentication:

1. HttpOnly authentication cookie during the WebSocket handshake; or
2. a short-lived single-use WebSocket ticket obtained over authenticated HTTP.

Passing a long-lived access token in the URL is acceptable only for local development because URLs can appear in proxy logs.

Temporary frontend flags:

~~~env
VITE_MESSENGER_REALTIME_ENABLED=false
VITE_MESSENGER_WS_URL=/ws
VITE_MESSENGER_WS_AUTH_MODE=cookie
VITE_MESSENGER_WS_TOKEN_QUERY_PARAM=access_token
~~~

## Normalized event

~~~json
{
  "id": "8cd25949-7937-4bda-9f49-cd6a42187bfa",
  "version": 1,
  "type": "new_message",
  "userId": "user@example.com",
  "platform": "VK",
  "conversationId": "2000000001",
  "preview": "Привет!",
  "occurredAt": "2026-06-27T10:00:00Z",
  "message": {
    "platformMessageId": "12345",
    "senderId": "361379795",
    "senderName": "Иван Петров",
    "text": "Привет!",
    "timestamp": "2026-06-27T10:00:00Z"
  }
}
~~~

Required fields:

- id — stable event identifier used for deduplication.
- type — event type, currently new_message.
- platform — VK, DION, WHATSAPP or MAX.
- conversationId — conversation to refresh.
- occurredAt — event creation timestamp.

Messenger-service must deliver an event only to its owner. The client must never be allowed to subscribe to another user's events.

## Delivery expectations

- Delivery mode may be at-least-once; the frontend deduplicates events by id.
- Event order should be preserved inside one conversation where possible.
- On reconnect, the frontend refreshes conversations through REST.
- Polling every 15 seconds remains active as a fallback until WebSocket is stable.
- Unknown event types are ignored without breaking the connection.

## Webhook backend requirements

- Verify provider signature or secret.
- Return a provider acknowledgement quickly.
- Deduplicate by provider event/message identifier.
- Do not call slow external APIs in the webhook request thread.
- Persist the incoming message before publishing the user event.
- Publish only normalized events to Kafka.
- Never publish provider access tokens or webhook secrets.

## Multipart upload contract (implemented for VK)

Upload endpoint:

~~~http
POST /api/attachments
Authorization: Bearer <accessToken>
Content-Type: multipart/form-data
~~~

Multipart field: file.

Successful response:

~~~json
{
  "attachmentId": "4f60bb18-5af1-46c5-a0fe-ec37f97c9890",
  "fileUrl": "/attachments/4f60bb18-5af1-46c5-a0fe-ec37f97c9890",
  "fileName": "report.pdf",
  "size": 482193,
  "contentType": "application/pdf"
}
~~~

After uploading, the frontend calls POST /api/send-attachment:

~~~json
{
  "platform": "VK",
  "recipientId": "361379795",
  "fileUrl": "/attachments/4f60bb18-5af1-46c5-a0fe-ec37f97c9890",
  "fileName": "report.pdf"
}
~~~

Implemented constraints:

- Maximum file size: 20 MB.
- Allow-list extensions and MIME types.
- Generate a server-side storage name; do not trust the client file name.
- Prevent path traversal.
- Return 413 when the file is too large and 415 for an unsupported type.

Frontend flags:

~~~env
VITE_ATTACHMENT_UPLOAD_ENABLED=true
VITE_ATTACHMENT_UPLOAD_PATH=/attachments
VITE_ATTACHMENT_UPLOAD_FIELD=file
VITE_ATTACHMENT_MAX_SIZE_MB=20
~~~

Files are stored in the `attachments_data` Docker volume. Metadata and ownership are stored in PostgreSQL.
The endpoint accepts only authenticated requests, and a user cannot read or send another user's attachment.
Actual platform delivery is intentionally limited to VK.

## Acceptance checklist

- A webhook creates one stored message even after provider retries.
- Kafka contains no access tokens or secrets.
- Only the correct authenticated user receives the WebSocket event.
- Duplicate WebSocket events create only one notification.
- Reconnect uses exponential backoff.
- REST polling continues to work when WebSocket is unavailable.
- Upload progress is visible.
- Invalid size and type produce user-readable errors.
- A successfully uploaded file can be sent through /send-attachment.
