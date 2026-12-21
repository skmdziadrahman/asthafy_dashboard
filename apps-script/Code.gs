// Asthafy team dashboard -> this Google Sheet.
// 1) Change SECRET below to a long random text (same text goes in Vercel as SHEET_SECRET).
// 2) Deploy > New deployment > Web app > Execute as: Me, Who has access: Anyone > Deploy.
const SECRET = "CHANGE-ME-TO-A-LONG-RANDOM-TEXT";

const NOTES = "Updates";
const DAYS = "Daily numbers";
const NOTE_HEAD = ["ID", "Team", "From", "Posted by", "Status", "Status set by", "Note", "Posted at", "Last change", "Edited", "Replies", "Reply thread"];
const DAY_HEAD = ["Date", "Orders", "Sales (৳)", "Ad spend (৳)", "Ad cost per order (৳)", "Sales vs ৳50,000 target", "Entered by", "Entered at"];
const TEAL = "#123b3f";

function doPost(e) {
  let p;
  try { p = JSON.parse(e.postData.contents); } catch (err) { return out({ ok: false, error: "bad json" }); }
  if (p.secret !== SECRET) return out({ ok: false, error: "wrong secret" });
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const notes = sheet(ss, NOTES, NOTE_HEAD, [110, 150, 70, 110, 100, 110, 420, 130, 130, 60, 60, 420]);
    const days = sheet(ss, DAYS, DAY_HEAD, [110, 80, 110, 110, 130, 150, 110, 130]);
    if (p.type === "update") upsertNote(notes, p.row);
    else if (p.type === "delete") deleteNote(notes, p.id);
    else if (p.type === "metric") upsertDay(days, p.row);
    else if (p.type === "bulk") { bulkNotes(notes, p.updates || []); bulkDays(days, p.metrics || []); }
    SpreadsheetApp.flush();
    return out({ ok: true });
  } finally { lock.releaseLock(); }
}
function doGet() { return out({ ok: true, hello: "Asthafy dashboard sheet is connected" }); }
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function sheet(ss, name, head, widths) {
  let sh = ss.getSheetByName(name);
  if (!sh) {
    const first = ss.getSheets()[0];
    if (ss.getSheets().length === 1 && first.getLastRow() === 0 && /^(Sheet1|Untitled|Sheet 1)$/i.test(first.getName())) { sh = first; sh.setName(name); }
    else sh = ss.insertSheet(name);
  }
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, head.length).setValues([head]).setBackground(TEAL).setFontColor("#ffffff").setFontWeight("bold").setVerticalAlignment("middle").setWrap(true);
    sh.setFrozenRows(1); sh.setRowHeight(1, 34);
    widths.forEach((w, i) => sh.setColumnWidth(i + 1, w));
    sh.getRange(1, 1, 1, head.length).createFilter();
  }
  return sh;
}
function findRow(sh, key) {
  const n = sh.getLastRow() - 1; if (n < 1) return -1;
  const vals = sh.getRange(2, 1, n, 1).getValues();
  for (let i = 0; i < n; i++) if (String(vals[i][0]) === String(key)) return i + 2;
  return -1;
}
function upsertNote(sh, r) {
  const vals = [[r.id, r.team, r.from, r.by, r.status, r.statusBy, r.note, r.posted, r.lastChange, r.edited, r.replyCount, r.replies]];
  let row = findRow(sh, r.id);
  if (row < 0) row = sh.getLastRow() + 1;
  const rg = sh.getRange(row, 1, 1, vals[0].length);
  rg.setValues(vals).setVerticalAlignment("top").setFontFamily("Arial").setFontSize(10);
  sh.getRange(row, 7).setWrap(true); sh.getRange(row, 12).setWrap(true);
  const col = { "Blocked": "#f4cccc", "At risk": "#fce5cd", "Done": "#d9ead3", "Completed": "#d9ead3", "Weekly Done": "#d9ead3", "Running": "#d9ead3", "In progress": "#e6eefb" }[r.status] || null;
  sh.getRange(row, 5).setBackground(col);
}
function deleteNote(sh, id) { const row = findRow(sh, id); if (row > 0) sh.deleteRow(row); }
function upsertDay(sh, r) {
  let row = findRow(sh, r.date);
  if (row < 0) row = sh.getLastRow() + 1;
  sh.getRange(row, 1, 1, 4).setValues([[r.date, r.orders, r.sales, r.ads]]);
  // calculated columns are formulas, so editing any number here updates them
  sh.getRange(row, 5).setFormula('=IF(B' + row + '>0,D' + row + '/B' + row + ',"")');
  sh.getRange(row, 6).setFormula('=C' + row + '/50000');
  sh.getRange(row, 7, 1, 2).setValues([[r.by, r.entered]]);
  sh.getRange(row, 1, 1, 8).setFontFamily("Arial").setFontSize(10);
  sh.getRange(row, 3, 1, 3).setNumberFormat("#,##0");
  sh.getRange(row, 6).setNumberFormat("0%");
}

// Fast path used by "Send all to Sheet": reads once, writes once, so it stays well inside the time limit.
const STATUS_COLOR = { "Blocked": "#f4cccc", "At risk": "#fce5cd", "Done": "#d9ead3", "Completed": "#d9ead3", "Weekly Done": "#d9ead3", "Running": "#d9ead3", "In progress": "#e6eefb" };
function noteVals(r) { return [r.id, r.team, r.from, r.by, r.status, r.statusBy, r.note, r.posted, r.lastChange, r.edited, r.replyCount, r.replies]; }
function bulkNotes(sh, rows) {
  if (!rows.length) return;
  const n = sh.getLastRow() - 1;
  const all = n > 0 ? sh.getRange(2, 1, n, NOTE_HEAD.length).getValues() : [];
  const idx = {}; all.forEach((v, i) => { idx[String(v[0])] = i; });
  rows.forEach(r => { const v = noteVals(r); const i = idx[String(r.id)]; if (i === undefined) { idx[String(r.id)] = all.length; all.push(v); } else all[i] = v; });
  const rg = sh.getRange(2, 1, all.length, NOTE_HEAD.length);
  rg.setValues(all).setVerticalAlignment("top").setFontFamily("Arial").setFontSize(10).setWrap(true);
  sh.getRange(2, 5, all.length, 1).setBackgrounds(all.map(v => [STATUS_COLOR[v[4]] || null]));
}
function bulkDays(sh, rows) {
  if (!rows.length) return;
  const n = sh.getLastRow() - 1;
  const all = n > 0 ? sh.getRange(2, 1, n, 8).getValues() : [];
  const idx = {}; all.forEach((v, i) => { idx[String(v[0])] = i; });
  rows.forEach(r => {
    const v = [r.date, r.orders, r.sales, r.ads, "", "", r.by, r.entered];
    const i = idx[String(r.date)]; if (i === undefined) { idx[String(r.date)] = all.length; all.push(v); } else all[i] = v;
  });
  all.sort((a, b) => String(a[0]) < String(b[0]) ? -1 : 1);
  const m = all.length;
  const rg = sh.getRange(2, 1, m, 8);
  // calculated columns are formulas, so editing any number here updates them
  const f = all.map((v, i) => [ '=IF(B' + (i + 2) + '>0,D' + (i + 2) + '/B' + (i + 2) + ',"")', '=C' + (i + 2) + '/50000' ]);
  rg.setValues(all);
  sh.getRange(2, 5, m, 2).setFormulas(f);
  rg.setFontFamily("Arial").setFontSize(10);
  sh.getRange(2, 3, m, 3).setNumberFormat("#,##0");
  sh.getRange(2, 6, m, 1).setNumberFormat("0%");
}
