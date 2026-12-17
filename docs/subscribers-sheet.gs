// Google Apps Script for the subscribers spreadsheet (writes to its first tab).
// Setup: create a Google Sheet, open Extensions > Apps Script, paste this file,
// change SECRET, then Deploy > New deployment > Web app
// (Execute as: Me, Who has access: Anyone). Put the web app URL in
// SHEET_WEBHOOK_URL and the same SECRET in SHEET_WEBHOOK_SECRET on Vercel.

const SECRET = "CHANGE_ME";
const HEADERS = [
  "Signed Up At (UTC)", "First Name", "Last Name", "Email",
  "Language", "Consent", "Consent Text", "Consent Version", "Source",
];

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.secret !== SECRET) return out({ ok: false, error: "unauthorized" });

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = ss.getSheets()[0];
    if (sh.getLastRow() === 0) sh.appendRow(HEADERS);

    const email = String(d.email).toLowerCase();
    const emails = sh.getLastRow() > 1
      ? sh.getRange(2, 4, sh.getLastRow() - 1, 1).getValues().flat().map(String)
      : [];
    if (emails.map(function (x) { return x.toLowerCase(); }).indexOf(email) === -1) {
      sh.appendRow([
        d.signedUpAt, d.firstName, d.lastName, d.email,
        d.language, d.consent, d.consentText, d.consentVersion, d.source,
      ]);
    }
    return out({ ok: true });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
