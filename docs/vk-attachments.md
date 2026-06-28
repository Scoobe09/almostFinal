# VK photo and file attachments

## Flow

1. The frontend uploads one file to `POST /api/attachments` as multipart field `file`.
2. Messenger-service validates size, extension and MIME type.
3. The binary is stored in the `attachments_data` Docker volume and ownership metadata is stored in PostgreSQL.
4. The frontend sends the returned `fileUrl` to `POST /api/send-attachment`.
5. For JPEG/PNG, messenger-service uses the VK messages photo upload flow.
6. Other allowed formats use the VK messages document upload flow.
7. The saved VK attachment identifier is sent through `messages.send`.

## Supported files

- Images: JPG, JPEG, PNG and WEBP. WEBP is sent as a VK document.
- Documents: PDF, DOC, DOCX, XLS, XLSX, TXT and CSV.
- Archives: ZIP.
- Maximum size: 20 MB.

## API

~~~http
POST /api/attachments
Authorization: Bearer <accessToken>
Content-Type: multipart/form-data
~~~

Successful response:

~~~json
{
  "attachmentId": "db2562f2-4174-432f-bfba-2cdb812458d9",
  "fileUrl": "/attachments/db2562f2-4174-432f-bfba-2cdb812458d9",
  "fileName": "report.pdf",
  "size": 482193,
  "contentType": "application/pdf"
}
~~~

Send to VK:

~~~http
POST /api/send-attachment
Authorization: Bearer <accessToken>
Content-Type: application/json
~~~

~~~json
{
  "platform": "VK",
  "recipientId": "2000000001",
  "fileUrl": "/attachments/db2562f2-4174-432f-bfba-2cdb812458d9",
  "fileName": "report.pdf"
}
~~~

The user must first connect VK through `POST /api/connections` with a token that has permission to work with messages and documents.

## Docker

The primary compose file builds messenger-service from the local source:

~~~powershell
docker compose -f docker-compose.kafka.yml up -d --build
~~~

Uploaded files persist in the `attachments_data` volume.
