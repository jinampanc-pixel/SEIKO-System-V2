# Optional Google Sheets exports

Seiko saves garment entries directly to its database. Billing, production, labels and search use saved records.

From the order menu, choose **Generate Google Sheet** or **Update Google Sheet (New Copy)** to create a snapshot. Earlier files remain unchanged. Use **Compare Original Google Sheet** on older linked orders to review differences. Enter required changes in Seiko. Spreadsheet edits do not sync back automatically.

## One-time owner/server setup

1. In the owning Google Cloud project enable Google Drive API and Google Sheets API. Configure an OAuth web client and consent screen. For a testing app, add the owner's Google account as a test user; testing authorization may require periodic reconnection.
2. Register this exact authorized redirect URI:
   `https://seiko-system-v2-app.jinampanc.workers.dev/api/erp/order-sheets/callback`
3. Set Worker secrets `GOOGLE_SHEETS_CLIENT_ID`, `GOOGLE_SHEETS_CLIENT_SECRET`, and a random `JINAM_CONNECTOR_ENCRYPTION_KEY` of at least 32 characters. Existing `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` are fallbacks only if their web client supports this redirect. Never put secrets in browser settings or Git.
4. Open an order workspace as owner, select Connect Google Sheets, and consent with the business's Google account. Access is limited to files this OAuth app creates or opens (`drive.file`). Share each created spreadsheet in Google Drive with the people who will edit it.

The app stores its refresh token encrypted in shared storage. Keep the encryption key and OAuth client in the owner's secret recovery system. Portable business backups retain public spreadsheet links with orders; they do not export connector credentials. After a restore, reconnect the same Google account with the same OAuth client before exporting or comparing files.

Google setup references: https://developers.google.com/identity/protocols/oauth2/web-server and https://developers.google.com/workspace/sheets/api/scopes
