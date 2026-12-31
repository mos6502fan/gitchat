# GitChat Apps Script backend

Backend using the same general pattern as 9chan: Google Apps Script + Google Sheets.

## Setup
1. Create a Google Spreadsheet.
2. Open Extensions -> Apps Script from that spreadsheet.
3. Paste apps-script/Code.gs into the editor and save.
4. Run setup_ once from the editor and approve spreadsheet permissions.
5. Deploy -> New deployment -> Web app; execute as your account, access: Anyone.
6. Copy the /exec URL into VITE_GITCHAT_API_URL.

## Sheets
Users, Sessions, Chats, ChatMembers, Messages, Attachments. No application-level account cap; Google quotas still apply.

## API actions
POST: register, login, heartbeat, createChat, sendMessage, uploadAttachment.
GET: me, chats, messages. Include token; messages also needs chatId and optionally after (ISO timestamp).

## Limits and status
Apps Script Web Apps do not provide WebSockets: the client must poll. The initial Base64 upload endpoint caps files at 35 KB; larger files should use Drive or a later chunked-storage implementation. This starter is not yet OAuth, E2E encrypted, or a full calling/signaling implementation. Add rate limiting, recovery, moderation, and security review before public production use.
