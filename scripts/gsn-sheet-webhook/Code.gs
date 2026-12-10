/**
 * Standalone Google Apps Script Web App
 * Auto-sync MT5 license rows for GoldScalperNinja_EA (Editor-safe, non-destructive).
 *
 * Actions supported via HTTP POST JSON:
 *   - check:      inspect row state for a numeric MT5 accountNumber
 *   - upsert:     append new row (DEMO or REAL) at the bottom of the sheet, or update existing row in-place
 *   - revoke:     set STATUS (Column B) to FALSE and append timestamped reason to NOTE (Column E)
 *   - delete:     safely delete the exact matching account row (never headers/dividers)
 *   - batch_sync: apply an array of upsert/revoke/delete items under one ScriptLock
 */

const SPREADSHEET_ID = "1w2goVO7K8V5IfUSkqdtmXRobcNrMxkmjD5JXJmeyI54";
const SHEET_NAME = "GoldScalperNinja_EA";
const REAL_DIVIDER_TEXT = "REAL ACCOUNT";
const DEMO_SUBHEADER_TEXT = "DEMO ACC GSN";
const TZ = "Asia/Ho_Chi_Minh";
const DEFAULT_START_DAY = "2026-12-01";

function doGet() {
  return jsonResponse({
    ok: true,
    service: "GSN_EA_Sheet_License_Webhook",
    sheetName: SHEET_NAME,
    timestamp: new Date().toISOString()
  });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (err) {
    return jsonResponse({ ok: false, code: "LOCK_TIMEOUT", message: "Busy, please retry." });
  }

  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ ok: false, code: "EMPTY_BODY", message: "Missing JSON body." });
    }

    let payload;
    try {
      payload = JSON.parse(e.postData.contents);
    } catch (parseErr) {
      return jsonResponse({ ok: false, code: "INVALID_JSON", message: "Body must be valid JSON." });
    }

    const expectedSecret = PropertiesService.getScriptProperties().getProperty("WEBHOOK_SECRET");
    if (!expectedSecret || payload.secret !== expectedSecret) {
      return jsonResponse({ ok: false, code: "UNAUTHORIZED", message: "Invalid webhook secret." });
    }

    const action = String(payload.action || "").trim().toLowerCase();
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) {
      return jsonResponse({ ok: false, code: "SHEET_NOT_FOUND", message: "Tab not found: " + SHEET_NAME });
    }

    if (action === "batch_sync") {
      return jsonResponse(handleBatchSync(sheet, payload.items));
    }

    const accountNumber = normalizeAccountNumber(payload.accountNumber);
    if (!accountNumber) {
      return jsonResponse({
        ok: false,
        code: "INVALID_ACCOUNT",
        message: "accountNumber is required and must contain digits only."
      });
    }

    if (action === "check") {
      return jsonResponse(handleCheck(sheet, accountNumber));
    }
    if (action === "upsert") {
      return jsonResponse(handleUpsert(sheet, accountNumber, payload));
    }
    if (action === "revoke") {
      return jsonResponse(handleRevoke(sheet, accountNumber, payload));
    }
    if (action === "delete") {
      return jsonResponse(handleDelete(sheet, accountNumber, payload));
    }

    return jsonResponse({
      ok: false,
      code: "UNSUPPORTED_ACTION",
      message: "Supported actions: upsert, revoke, delete, check, batch_sync"
    });
  } catch (err) {
    return jsonResponse({
      ok: false,
      code: "INTERNAL_ERROR",
      message: err && err.message ? err.message : String(err)
    });
  } finally {
    lock.releaseLock();
  }
}

function handleBatchSync(sheet, items) {
  if (!Array.isArray(items)) {
    return { ok: false, code: "INVALID_ITEMS", message: "items must be an array." };
  }

  let inserted = 0;
  let updated = 0;
  let revoked = 0;
  let deleted = 0;
  let notFound = 0;
  let skipped = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item || typeof item !== "object") {
      skipped++;
      continue;
    }

    const itemAction = String(item.action || "").trim().toLowerCase();
    const accountNumber = normalizeAccountNumber(item.accountNumber);
    if (!accountNumber) {
      skipped++;
      continue;
    }

    if (itemAction === "upsert") {
      const res = handleUpsert(sheet, accountNumber, item);
      if (res.ok) {
        if (res.mode === "inserted") inserted++;
        else updated++;
      } else {
        skipped++;
      }
    } else if (itemAction === "revoke") {
      const res = handleRevoke(sheet, accountNumber, item);
      if (res.ok && res.found) revoked++;
      else if (res.ok) notFound++;
      else skipped++;
    } else if (itemAction === "delete") {
      const res = handleDelete(sheet, accountNumber, item);
      if (res.ok && res.deleted) deleted++;
      else if (res.ok) notFound++;
      else skipped++;
    } else {
      skipped++;
    }
  }

  return {
    ok: true,
    action: "batch_sync",
    inserted: inserted,
    updated: updated,
    revoked: revoked,
    deleted: deleted,
    notFound: notFound,
    skipped: skipped
  };
}

function handleCheck(sheet, accountNumber) {
  const dividerRow = findRealDividerRow(sheet);
  const row = findAccountRow(sheet, accountNumber);
  if (row === -1) {
    return { ok: true, action: "check", found: false, accountNumber: accountNumber };
  }

  const values = sheet.getRange(row, 1, 1, 8).getValues()[0];
  return {
    ok: true,
    action: "check",
    found: true,
    row: row,
    section: dividerRow !== -1 && row < dividerRow ? "DEMO" : "REAL",
    accountNumber: String(values[0]).trim(),
    status: normalizeBoolean(values[1]),
    startDay: formatCellDateValue(values[2]),
    expiryDate: formatCellDateValue(values[3]),
    note: String(values[4] || ""),
    name: String(values[5] || ""),
    broker: String(values[6] || ""),
    accountType: String(values[7] || "").trim()
  };
}

function handleUpsert(sheet, accountNumber, payload) {
  const dividerRow = findRealDividerRow(sheet);
  const accountType = String(payload.accountType || "REAL").trim().toUpperCase();
  if (accountType !== "DEMO" && accountType !== "REAL") {
    return { ok: false, code: "INVALID_ACCOUNT_TYPE", message: "accountType must be DEMO or REAL." };
  }

  const status = payload.status === undefined ? true : normalizeBoolean(payload.status);
  const startDay = payload.startDay !== undefined
    ? formatDateYmd(payload.startDay, false)
    : DEFAULT_START_DAY;
  const hasExpiry = payload.expiryDate !== undefined;
  const expiryDate = hasExpiry ? formatDateYmd(payload.expiryDate, true) : "";
  const sanitizeFormulaText = function (raw) {
    const cleaned = String(raw || "").trim();
    if (!cleaned) return "";
    return /^[=+\-@|\t\r]/.test(cleaned) ? "'" + cleaned : cleaned;
  };
  const sanitizeNameCell = function (raw) {
    const cleaned = String(raw || "").trim();
    if (!cleaned) return "";
    // Telegram handles (`@username`) are written into a Plain Text ("@") column, so display them cleanly without a leading apostrophe
    const normalizedHandle = cleaned.replace(/^'+/, "");
    if (/^@[A-Za-z0-9_.-]+$/.test(normalizedHandle)) {
      return normalizedHandle;
    }
    return sanitizeFormulaText(cleaned);
  };
  const note = payload.note !== undefined ? sanitizeFormulaText(payload.note) : "";
  const name = payload.name !== undefined ? sanitizeNameCell(payload.name) : "";
  const broker = payload.broker !== undefined ? sanitizeFormulaText(payload.broker) : "";

  const existingRow = findAccountRow(sheet, accountNumber);

  // Case 1: Update existing row in-place
  if (existingRow !== -1) {
    const currentSection =
      dividerRow !== -1 && existingRow < dividerRow ? "DEMO" : "REAL";
    const rowValues = sheet.getRange(existingRow, 1, 1, 8).getValues()[0];

    sheet.getRange(existingRow, 1, 1, 8).setBackground("#ffffff");
    clearTrailingColumnsBackground(sheet, existingRow);

    sheet.getRange(existingRow, 2).setValue(status);
    if (payload.startDay !== undefined && startDay) {
      sheet.getRange(existingRow, 3).setNumberFormat("@").setValue(startDay);
    }
    if (hasExpiry) {
      sheet.getRange(existingRow, 4).setNumberFormat("@").setValue(expiryDate);
    }
    if (payload.note !== undefined) {
      sheet.getRange(existingRow, 5)
        .setNumberFormat("@")
        .setHorizontalAlignment("center")
        .setFontWeight("bold")
        .setValue(note);
    }
    if (payload.name !== undefined) {
      sheet.getRange(existingRow, 6).setNumberFormat("@").setValue(name);
    }
    if (payload.broker !== undefined) {
      sheet.getRange(existingRow, 7).setNumberFormat("@").setValue(broker);
    }
    sheet.getRange(existingRow, 8)
      .setNumberFormat("@")
      .setHorizontalAlignment("center")
      .setFontWeight("bold")
      .setValue(accountType);

    return {
      ok: true,
      action: "upsert",
      mode: "updated",
      row: existingRow,
      section: currentSection,
      accountType: accountType,
      accountNumber: accountNumber,
      status: status,
      startDay: payload.startDay !== undefined ? startDay : formatCellDateValue(rowValues[2]),
      expiryDate: hasExpiry ? expiryDate : formatCellDateValue(rowValues[3])
    };
  }

  // Case 2: Append new row cleanly at the bottom (matching GitHub accounts.csv)
  const lastDataRow = findLastDataRow(sheet);
  const targetRow = lastDataRow + 1;
  if (targetRow > sheet.getMaxRows()) {
    sheet.insertRowAfter(lastDataRow);
  }
  const styleSourceRow = findNormalTemplateRow(sheet, 2, targetRow - 1);

  if (styleSourceRow !== -1) {
    copyRowStyleAndValidation(sheet, styleSourceRow, targetRow);
  } else {
    sheet.getRange(targetRow, 1, 1, 8).setBackground("#ffffff");
    clearTrailingColumnsBackground(sheet, targetRow);
  }

  // Force plain text format on Date columns & integer format on Account Number so Sheets never mangles them
  sheet.getRange(targetRow, 1).setNumberFormat("0").setValue(Number(accountNumber));
  sheet.getRange(targetRow, 2).setValue(status);
  sheet.getRange(targetRow, 3).setNumberFormat("@").setValue(startDay);
  sheet.getRange(targetRow, 4).setNumberFormat("@").setValue(expiryDate);
  sheet.getRange(targetRow, 5)
    .setNumberFormat("@")
    .setHorizontalAlignment("center")
    .setFontWeight("bold")
    .setValue(note);
  sheet.getRange(targetRow, 6).setNumberFormat("@").setValue(name);
  sheet.getRange(targetRow, 7).setNumberFormat("@").setValue(broker);
  sheet.getRange(targetRow, 8)
    .setNumberFormat("@")
    .setHorizontalAlignment("center")
    .setFontWeight("bold")
    .setValue(accountType);

  return {
    ok: true,
    action: "upsert",
    mode: "inserted",
    row: targetRow,
    section: accountType,
    accountType: accountType,
    accountNumber: accountNumber,
    status: status,
    startDay: startDay,
    expiryDate: expiryDate
  };
}

function handleRevoke(sheet, accountNumber, payload) {
  const dividerRow = findRealDividerRow(sheet);
  const existingRow = findAccountRow(sheet, accountNumber);

  if (existingRow === -1) {
    return {
      ok: true,
      action: "revoke",
      found: false,
      accountNumber: accountNumber
    };
  }

  const wasActive = normalizeBoolean(sheet.getRange(existingRow, 2).getValue());
  sheet.getRange(existingRow, 2).setValue(false);

  const prevNote = String(sheet.getRange(existingRow, 5).getValue() || "").trim();
  const rawReason = payload.note ? String(payload.note).trim() : "Revoked via Web";
  const customReason = /^[=+\-@|\t\r]/.test(rawReason) ? "'" + rawReason : rawReason;
  let nextNote = prevNote;

  // Avoid appending duplicate revoke stamps during batch sync if already revoked with the reason
  if (wasActive || !prevNote.includes(customReason)) {
    const stamp = Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd HH:mm");
    const revokeTag = "[" + stamp + "] " + customReason;
    nextNote = prevNote ? (prevNote + " | " + revokeTag) : revokeTag;
    if (/^[=+\-@|\t\r]/.test(nextNote)) {
      nextNote = "'" + nextNote;
    }
    sheet.getRange(existingRow, 5)
      .setNumberFormat("@")
      .setHorizontalAlignment("center")
      .setFontWeight("bold")
      .setValue(nextNote);
  }

  return {
    ok: true,
    action: "revoke",
    found: true,
    row: existingRow,
    section: dividerRow !== -1 && existingRow < dividerRow ? "DEMO" : "REAL",
    accountNumber: accountNumber,
    status: false,
    note: nextNote
  };
}

function handleDelete(sheet, accountNumber, payload) {
  const dividerRow = findRealDividerRow(sheet);
  const existingRow = findAccountRow(sheet, accountNumber);

  if (existingRow === -1) {
    return {
      ok: true,
      action: "delete",
      found: false,
      deleted: false,
      accountNumber: accountNumber
    };
  }

  if (existingRow < 2 || (dividerRow !== -1 && existingRow === dividerRow)) {
    return {
      ok: false,
      code: "UNSAFE_DELETE_TARGET",
      message: "Refused to delete protected row " + existingRow + ".",
      accountNumber: accountNumber
    };
  }

  const rowValues = sheet.getRange(existingRow, 1, 1, 5).getValues()[0];
  const verifiedAccount = normalizeAccountNumber(rowValues[0]);
  const noteText = String(rowValues[4] || "").trim().toUpperCase();
  if (
    verifiedAccount !== accountNumber ||
    noteText === REAL_DIVIDER_TEXT ||
    noteText === DEMO_SUBHEADER_TEXT
  ) {
    return {
      ok: false,
      code: "UNSAFE_DELETE_TARGET",
      message: "Refused to delete row " + existingRow + ": account or section guard failed.",
      accountNumber: accountNumber
    };
  }

  const section = dividerRow !== -1 && existingRow < dividerRow ? "DEMO" : "REAL";
  sheet.deleteRow(existingRow);

  return {
    ok: true,
    action: "delete",
    found: true,
    deleted: true,
    row: existingRow,
    section: section,
    accountNumber: accountNumber
  };
}

/**
 * Optionally locate the legacy yellow "REAL ACCOUNT" divider row via Column E.
 * Returns -1 when absent so append-only syncing never breaks.
 */
function findRealDividerRow(sheet) {
  const lastRow = Math.max(sheet.getLastRow(), 2);
  const notes = sheet.getRange(1, 5, lastRow, 1).getValues();
  for (let i = 1; i < notes.length; i++) {
    const text = String(notes[i][0] || "").trim().toUpperCase();
    if (text === REAL_DIVIDER_TEXT) {
      return i + 1; // 1-indexed row
    }
  }
  return -1;
}

function findLastDataRow(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return 1;

  const colA = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = colA.length - 1; i >= 0; i--) {
    if (String(colA[i][0] || "").trim() !== "") {
      return i + 2;
    }
  }
  return 1;
}

function findAccountRow(sheet, accountNumber) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return -1;

  const data = sheet.getRange(2, 1, lastRow - 1, 5).getValues();
  for (let i = 0; i < data.length; i++) {
    const noteText = String(data[i][4] || "").trim().toUpperCase();
    if (noteText === REAL_DIVIDER_TEXT || noteText === DEMO_SUBHEADER_TEXT) {
      continue;
    }
    const cellAcc = normalizeAccountNumber(data[i][0]);
    if (cellAcc && cellAcc === accountNumber) {
      return i + 2;
    }
  }
  return -1;
}

/**
 * Pick a normal (non-divider) data row inside [startRow..endRow] to copy dropdown & font styles cleanly.
 */
function findNormalTemplateRow(sheet, startRow, endRow) {
  if (endRow < startRow) return -1;
  const notes = sheet.getRange(startRow, 5, endRow - startRow + 1, 1).getValues();
  const accs = sheet.getRange(startRow, 1, endRow - startRow + 1, 1).getValues();
  for (let i = notes.length - 1; i >= 0; i--) {
    const noteText = String(notes[i][0] || "").trim().toUpperCase();
    const accText = String(accs[i][0] || "").trim();
    if (accText !== "" && noteText !== REAL_DIVIDER_TEXT && noteText !== DEMO_SUBHEADER_TEXT) {
      return startRow + i;
    }
  }
  return -1;
}

function clearTrailingColumnsBackground(sheet, row) {
  const maxCols = sheet.getMaxColumns();
  if (maxCols > 8) {
    sheet.getRange(row, 9, 1, maxCols - 8).setBackground(null);
  }
}

function copyRowStyleAndValidation(sheet, sourceRow, targetRow) {
  const srcRange = sheet.getRange(sourceRow, 1, 1, 8);
  const dstRange = sheet.getRange(targetRow, 1, 1, 8);
  srcRange.copyTo(dstRange, SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  srcRange.copyTo(dstRange, SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION, false);
  dstRange.setBackground("#ffffff");
  clearTrailingColumnsBackground(sheet, targetRow);
}

function normalizeAccountNumber(raw) {
  if (raw === null || raw === undefined) return "";
  const s = String(raw).trim();
  if (!/^\d{4,20}$/.test(s)) return "";
  return s;
}

function normalizeBoolean(val) {
  if (typeof val === "boolean") return val;
  const s = String(val || "").trim().toUpperCase();
  return s === "TRUE" || s === "1" || s === "YES" || s === "ACTIVE";
}

function formatDateYmd(val, allowEmpty) {
  const s = String(val === null || val === undefined ? "" : val).trim();
  if (!s) {
    if (allowEmpty) return "";
    return DEFAULT_START_DAY;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    throw new Error("Invalid date format (expected YYYY-MM-DD): " + s);
  }
  return s;
}

function formatCellDateValue(val) {
  if (!val) return "";
  if (Object.prototype.toString.call(val) === "[object Date]") {
    return Utilities.formatDate(val, TZ, "yyyy-MM-dd");
  }
  return String(val).trim();
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Run this once inside the Apps Script editor to grant OAuth permissions before deploying.
 */
function testSetupAuthorization() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_NAME);
  const dividerRow = findRealDividerRow(sheet);
  Logger.log("Connected OK! Sheet=%s | REAL divider row=%s", sheet.getName(), dividerRow);
}
