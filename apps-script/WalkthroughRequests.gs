/**
 * Walkthrough requests · Village Woodworking
 * Receives the form on villagewoodwork.com/Ads/b2b, logs each request to a
 * Google Sheet and emails the studio.
 *
 * SETUP (about 5 minutes)
 * 1. Create a Google Sheet named "Walkthrough Requests".
 * 2. Extensions > Apps Script. Replace the starter code with this file. Save.
 * 3. Deploy > New deployment > type "Web app".
 *      Execute as: Me    Who has access: Anyone
 *    Approve the permissions (Sheets + send email as you).
 * 4. Copy the Web app URL (ends in /exec) and paste it into REQUEST_ENDPOINT
 *    in /Ads/b2b/index.html. Re-upload that file.
 * 5. Test: submit the form once yourself and check the sheet and your inbox.
 */

var STUDIO_EMAIL = 'village.woodwrking@gmail.com';
var SHEET_NAME = 'Requests';
var HEADERS = ['Received', 'Name', 'Business', 'Email', 'Phone', 'Space', 'Stage', 'Notes', 'Source', 'Status'];

function doPost(e) {
  try {
    var d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (d.website) return json_({ ok: true });                       // spam trap filled: drop quietly
    var clean = function (v, max) { return String(v || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max || 200); };
    var r = {
      name: clean(d.name, 120), business: clean(d.business, 160), email: clean(d.email, 160), phone: clean(d.phone, 40),
      space: clean(d.space, 60), stage: clean(d.stage, 60), notes: clean(String(d.notes || '').replace(/\r?\n/g, ' / '), 2000), source: clean(d.source, 120)
    };
    if (!r.name || !r.business || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(r.email)) return json_({ ok: false, error: 'Please fill in your name, business and a valid email.' });

    var lock = LockService.getScriptLock(); lock.waitLock(10000);
    try {
      var sheet = sheet_();
      // Leading apostrophe stops a value like "=..." from running as a formula.
      var safe = function (v) { return /^[=+\-@]/.test(v) ? "'" + v : v; };
      sheet.appendRow([new Date(), safe(r.name), safe(r.business), safe(r.email), safe(r.phone), r.space, r.stage, safe(r.notes), r.source, 'New']);
    } finally { lock.releaseLock(); }

    MailApp.sendEmail({
      to: STUDIO_EMAIL,
      replyTo: r.email,
      subject: 'Walkthrough request: ' + r.business,
      body: [
        'New walkthrough request from the Midlands Business Journal ad page.', '',
        'Name: ' + r.name, 'Business: ' + r.business, 'Email: ' + r.email, 'Phone: ' + (r.phone || '-'),
        'Space: ' + r.space, 'Stage: ' + r.stage, '', 'Notes: ' + (r.notes || '-'), '',
        'Reply to this email to answer them directly. Logged in the "Walkthrough Requests" sheet.'
      ].join('\n')
    });
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: 'The request could not be saved. Please call 402.401.0509.' });
  }
}

function doGet() { return json_({ ok: true, service: 'walkthrough-requests' }); }

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) { sh.appendRow(HEADERS); sh.setFrozenRows(1); }
  return sh;
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
