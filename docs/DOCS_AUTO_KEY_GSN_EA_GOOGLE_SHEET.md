# Đặc Tả Kỹ Thuật: Tự Động Cấp Quyền & Thu Hồi License Cho EA `GoldScalperNinja_EA` Qua Google Sheet

> **Đối tượng nhận tài liệu:** AI / Developer phụ trách Backend Website (`thenexttrade.app`)  
> **Phạm vi EA:** `GoldScalperNinja_EA` (`productSlug: "goldscalperninja-ea"`) — bản `.ex5` đóng gói sẵn, **không có source `.mq5`**.  
> **Mục tiêu:** Tự động hóa 100% việc ghi mới, cập nhật, gia hạn và khóa tài khoản MT5 lên Google Sheet `GoldScalperNinja_EA` ngay khi có thao tác kích hoạt/gia hạn/thu hồi trên Website, thay thế hoàn toàn thao tác nhập tay.

---

## 1. Kiến trúc tổng thể & Phân tách trách nhiệm

```text
┌────────────────────────────────────────────────────────────────────┐
│  WEBSITE BACKEND (thenexttrade.app)                                │
│  - Kích hoạt Key cho tài khoản MT5 (productSlug=goldscalperninja-ea)│
│  - Gia hạn / Đổi số tài khoản MT5 / Thu hồi / Hết hạn               │
└───────────────────────────────┬────────────────────────────────────┘
                                │ HTTPS POST (JSON + secret)
                                ▼
┌────────────────────────────────────────────────────────────────────┐
│  STANDALONE GOOGLE APPS SCRIPT WEB APP                             │
│  - Tạo trên script.google.com bằng chính Gmail có quyền Editor     │
│  - Không đụng file Apps Script của Owner, không cần Service Account│
│  - Dùng LockService chống xung đột ghi đồng thời                   │
└───────────────────────────────┬────────────────────────────────────┘
                                │ SpreadsheetApp.openById(...)
                                ▼
┌────────────────────────────────────────────────────────────────────┐
│  GOOGLE SHEET: GoldScalperNinja_EA                                 │
│  - Demo: Chèn ngay trên dòng phân cách vàng "REAL ACCOUNT"         │
│  - Real: Chèn xuống cuối danh sách bên dưới dòng "REAL ACCOUNT"    │
└───────────────────────────────┬────────────────────────────────────┘
                                │
                                ▼
┌────────────────────────────────────────────────────────────────────┐
│  FILE .EX5 ĐÓNG GÓI SẴN (GoldScalperNinja_EA.ex5)                  │
│  - Tự đọc danh sách xác thực như cũ, KHÔNG cần sửa code MQL5       │
└────────────────────────────────────────────────────────────────────┘
```

### Vì sao chọn Standalone Google Apps Script (GAS)?
1. Anh đang là **Editor (được invite)** chứ không phải **Owner** của file Sheet, nên không cần xin Owner chia sẻ thêm email Service Account hay làm rối file gốc.
2. Script nằm độc lập trên `script.google.com` của chính tài khoản Google có quyền Editor và chạy dưới danh nghĩa `Execute as: Me` -> có đầy đủ quyền đọc/ghi như khi thao tác tay.
3. Không gặp lỗi hết hạn Refresh Token sau 7 ngày như Google Cloud OAuth chế độ Testing.

---

## 2. Cấu trúc Google Sheet thực tế

- **Spreadsheet URL:** `https://docs.google.com/spreadsheets/d/1w2goVO7K8V5IfUSkqdtmXRobcNrMxkmjD5JXJmeyI54/edit?pli=1&gid=0#gid=0`
- **Spreadsheet ID:** `1w2goVO7K8V5IfUSkqdtmXRobcNrMxkmjD5JXJmeyI54`
- **Tên Tab (`gid=0`):** `GoldScalperNinja_EA`
- **Hàng tiêu đề:** Row `1` (`A1:G1`)

| Cột | Tiêu đề | Kiểu dữ liệu & Định dạng | Vai trò & Quy tắc |
| :--- | :--- | :--- | :--- |
| **A** | `ACCOUNT NUMBER` | Chuỗi chữ số (VD: `253151099`) | **Khóa chính đối chiếu** — số tài khoản MT5 (chỉ gồm chữ số, **KHÔNG** phải chuỗi API Key `TNT-...`). |
| **B** | `STATUS` | Dropdown Chip Boolean (`TRUE` / `FALSE`) | Trạng thái cấp quyền (`TRUE` = cho phép chạy, `FALSE` = khóa). |
| **C** | `START DAY` | Text `YYYY-MM-DD` (VD: `2025-11-05`) | Ngày bắt đầu cấp quyền. Mặc định là `2025-11-05` (`DEFAULT_START_DAY`) nếu caller không truyền `startDay`. |
| **D** | `EXPIRY DATE` | Text `YYYY-MM-DD` hoặc để trống `""` | Ngày hết hạn (VD: `2029-12-12`). Mặc định để trống `""` (cấp vĩnh viễn / không giới hạn trừ khi Admin nhập hạn). |
| **E** | `NOTE` | Text tự do | Ghi chú nguồn cấp (VD: `Auto via TheNextTrade`, `Revoked ...`). **Đặc biệt:** Chứa nhãn phân vùng `DEMO ACC GSN` (màu xanh ngọc) và `REAL ACCOUNT` (màu vàng). |
| **F** | `NAME` | Text | Tên khách hàng hoặc Telegram handle (VD: `@username`). |
| **G** | `BROKER` | Text | Tên sàn MT5 (VD: `Exness`, `Vantage`, `VTMarket`, `UltimaMarkets`, `PUPrime`). |

### Quy tắc phân vùng DEMO / REAL (Bắt buộc)
- **Vùng DEMO:** Từ Row `2` đến **ngay phía trên** dòng màu vàng có chữ `REAL ACCOUNT` ở cột `E` (tuyệt đối không hardcode số dòng vì số dòng sẽ tăng lên mỗi khi thêm tài khoản Demo).
- **Vùng REAL:** Từ **bên dưới** dòng màu vàng `REAL ACCOUNT` trở xuống hết bảng.
- Khi có thêm khách **DEMO** -> Chèn 1 dòng mới **ngay sau dòng DEMO trắng cuối cùng** (`insertRowAfter(Math.max(1, dividerRow - 1))`) và gọi `clearTrailingColumnsBackground(...)` để Google Sheets không kéo nền vàng từ dòng `REAL ACCOUNT` sang các cột `A..Z`.
- Khi có thêm khách **REAL** -> Ghi nối tiếp vào **cuối danh sách bên dưới** dòng `REAL ACCOUNT`.

---

## 3. Lưu ý kiểm tra bắt buộc trước khi Go-Live (`Menu "GoldScalperNinja License"`)

Trên thanh menu của Google Sheet hiện có một menu tùy chỉnh tên **`GoldScalperNinja License`** (nằm bên phải menu `Trợ giúp`). Trước khi chạy thật, cần mở menu này kiểm tra trong 10 giây xem cơ chế đồng bộ của Owner đang hoạt động theo kịch bản nào:

- **Kịch bản A (Đọc trực tiếp Sheet):** File `.ex5` đọc trực tiếp dữ liệu từ Google Sheet (qua CSV export / GViz / Web App của Owner) -> Ngay khi Webhook ghi vào Sheet là EA có hiệu lực **tức thì**.
- **Kịch bản B (Cần bước Publish/Sync ra GitHub hoặc JSON):** Nếu menu `GoldScalperNinja License` có nút bấm kiểu *"Publish / Sync to GitHub / Export"* và Owner có cài Trigger chạy định kỳ theo phút/giờ thì dữ liệu sẽ tự đẩy ra sau chu kỳ trigger. Ngược lại, nếu Owner chỉ chạy tay khi `onEdit` (Google Apps Script **không** tự kích hoạt `onEdit` khi dữ liệu được ghi từ Web App/API bên ngoài), thì anh cần báo Owner bật thêm trigger định kỳ (time-driven) hoặc nhờ kiểm tra luồng đọc thực tế của `.ex5`.

---

## 4. Phần 1 — Standalone Google Apps Script (`Code.gs`)

### 4.1. Mã nguồn đầy đủ (`Code.gs` — đồng bộ với `scripts/gsn-sheet-webhook/Code.gs`)

```javascript
/**
 * Standalone Google Apps Script Web App
 * Auto-sync MT5 license rows for GoldScalperNinja_EA (Editor-safe, non-destructive).
 *
 * Actions supported via HTTP POST JSON:
 *   - check:      inspect row state for a numeric MT5 accountNumber
 *   - upsert:     insert DEMO above "REAL ACCOUNT" or REAL at bottom, or update in-place
 *   - revoke:     set STATUS (Column B) to FALSE and append timestamped reason to NOTE (Column E)
 *   - batch_sync: apply an array of upsert/revoke items under one ScriptLock
 */

const SPREADSHEET_ID = "1w2goVO7K8V5IfUSkqdtmXRobcNrMxkmjD5JXJmeyI54";
const SHEET_NAME = "GoldScalperNinja_EA";
const REAL_DIVIDER_TEXT = "REAL ACCOUNT";
const DEMO_SUBHEADER_TEXT = "DEMO ACC GSN";
const TZ = "Asia/Ho_Chi_Minh";
const DEFAULT_START_DAY = "2025-11-05";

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

    return jsonResponse({
      ok: false,
      code: "UNSUPPORTED_ACTION",
      message: "Supported actions: upsert, revoke, check, batch_sync"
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

  const values = sheet.getRange(row, 1, 1, 7).getValues()[0];
  return {
    ok: true,
    action: "check",
    found: true,
    row: row,
    section: row < dividerRow ? "DEMO" : "REAL",
    accountNumber: String(values[0]).trim(),
    status: normalizeBoolean(values[1]),
    startDay: formatCellDateValue(values[2]),
    expiryDate: formatCellDateValue(values[3]),
    note: String(values[4] || ""),
    name: String(values[5] || ""),
    broker: String(values[6] || "")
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
  const note = payload.note !== undefined ? String(payload.note).trim() : "";
  const name = payload.name !== undefined ? String(payload.name).trim() : "";
  const broker = payload.broker !== undefined ? String(payload.broker).trim() : "";

  const existingRow = findAccountRow(sheet, accountNumber);

  // Case 1: Update existing row in-place
  if (existingRow !== -1) {
    const currentSection = existingRow < dividerRow ? "DEMO" : "REAL";
    const rowValues = sheet.getRange(existingRow, 1, 1, 7).getValues()[0];

    sheet.getRange(existingRow, 1, 1, 7).setBackground("#ffffff");
    clearTrailingColumnsBackground(sheet, existingRow);

    sheet.getRange(existingRow, 2).setValue(status);
    if (payload.startDay !== undefined && startDay) {
      sheet.getRange(existingRow, 3).setNumberFormat("@").setValue(startDay);
    }
    if (hasExpiry) {
      sheet.getRange(existingRow, 4).setNumberFormat("@").setValue(expiryDate);
    }
    if (payload.note !== undefined) {
      sheet.getRange(existingRow, 5).setValue(note);
    }
    if (payload.name !== undefined) {
      sheet.getRange(existingRow, 6).setValue(name);
    }
    if (payload.broker !== undefined) {
      sheet.getRange(existingRow, 7).setValue(broker);
    }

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

  // Case 2: Insert new row into the right section
  let targetRow;
  let styleSourceRow;

  if (accountType === "DEMO") {
    // Insert after the last white DEMO row so Google Sheets never inherits yellow fill from the REAL divider row
    sheet.insertRowAfter(Math.max(1, dividerRow - 1));
    targetRow = dividerRow;
    styleSourceRow = findNormalTemplateRow(sheet, 2, targetRow - 1);
  } else {
    const lastRealRow = findLastRealDataRow(sheet, dividerRow);
    targetRow = lastRealRow + 1;
    if (targetRow > sheet.getMaxRows()) {
      sheet.insertRowAfter(lastRealRow);
    }
    styleSourceRow = findNormalTemplateRow(sheet, dividerRow + 1, targetRow - 1);
    if (styleSourceRow === -1) {
      styleSourceRow = findNormalTemplateRow(sheet, 2, dividerRow - 1);
    }
  }

  if (styleSourceRow !== -1) {
    copyRowStyleAndValidation(sheet, styleSourceRow, targetRow);
  } else {
    sheet.getRange(targetRow, 1, 1, 7).setBackground("#ffffff");
    clearTrailingColumnsBackground(sheet, targetRow);
  }

  // Force plain text format on Date columns & integer format on Account Number so Sheets never mangles them
  sheet.getRange(targetRow, 1).setNumberFormat("0").setValue(Number(accountNumber));
  sheet.getRange(targetRow, 2).setValue(status);
  sheet.getRange(targetRow, 3).setNumberFormat("@").setValue(startDay);
  sheet.getRange(targetRow, 4).setNumberFormat("@").setValue(expiryDate);
  sheet.getRange(targetRow, 5).setValue(note);
  sheet.getRange(targetRow, 6).setValue(name);
  sheet.getRange(targetRow, 7).setValue(broker);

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
  const customReason = payload.note ? String(payload.note).trim() : "Revoked via Web";
  let nextNote = prevNote;

  // Avoid appending duplicate revoke stamps during batch sync if already revoked with the reason
  if (wasActive || !prevNote.includes(customReason)) {
    const stamp = Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd HH:mm");
    const revokeTag = "[" + stamp + "] " + customReason;
    nextNote = prevNote ? (prevNote + " | " + revokeTag) : revokeTag;
    sheet.getRange(existingRow, 5).setValue(nextNote);
  }

  return {
    ok: true,
    action: "revoke",
    found: true,
    row: existingRow,
    section: existingRow < dividerRow ? "DEMO" : "REAL",
    accountNumber: accountNumber,
    status: false,
    note: nextNote
  };
}

/**
 * Dynamically locate the yellow "REAL ACCOUNT" divider row via Column E.
 * Throws if missing so we never corrupt the wrong section.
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
  throw new Error('Cannot find divider row "' + REAL_DIVIDER_TEXT + '" in Column E.');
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

function findLastRealDataRow(sheet, dividerRow) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= dividerRow) return dividerRow;

  const colA = sheet.getRange(dividerRow + 1, 1, lastRow - dividerRow, 1).getValues();
  for (let i = colA.length - 1; i >= 0; i--) {
    if (String(colA[i][0] || "").trim() !== "") {
      return dividerRow + 1 + i;
    }
  }
  return dividerRow;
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
  if (maxCols > 7) {
    sheet.getRange(row, 8, 1, maxCols - 7).setBackground(null);
  }
}

function copyRowStyleAndValidation(sheet, sourceRow, targetRow) {
  const srcRange = sheet.getRange(sourceRow, 1, 1, 7);
  const dstRange = sheet.getRange(targetRow, 1, 1, 7);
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
```

### 4.2. Thông tin Deployment Production hiện tại (`GSN_EA_Sheet_Webhook`)
- **Apps Script Project:** `GSN_EA_Sheet_Webhook` (Script ID: `1Y9f4IrC3RnxfydyJ6PJssW89RjNzJxQE6b0ThjnCU8FJjPIzb5qyDaZ1`)
- **Deployment ID (Version 2):** `AKfycbxs5Nk0pz8EA_wkkKlBuzzMDQdw4_MITtxDWWrlnfIocKPBu7E1jpDfPQvxHiq-qA1W`
- **Web App URL:** `https://script.google.com/macros/s/AKfycbxs5Nk0pz8EA_wkkKlBuzzMDQdw4_MITtxDWWrlnfIocKPBu7E1jpDfPQvxHiq-qA1W/exec`
- **Execute as:** `Me` (Gmail có quyền Editor trên Sheet `GoldScalperNinja_EA`) · **Who has access:** `Anyone`
- **Script Property:** `WEBHOOK_SECRET` lưu trực tiếp trong Apps Script Project Settings và vault local (`PRODUCTION-SECRETS.local.md`) + Coolify (`docs/DEPLOYMENT.md`).

> **Lưu ý khi chỉnh sửa `scripts/gsn-sheet-webhook/Code.gs` về sau:** Mỗi lần sửa code trong GAS phải bấm **Deploy -> Manage deployments -> Edit (hình bút) -> Version: New version -> Deploy** thì URL `/exec` mới chạy code mới (không đổi URL deployment).

---

## 5. Phần 2 — Đặc tả Tích hợp Backend Website (`thenexttrade.app`)

### 5.1. Biến môi trường (Coolify Production & `.env.local`)

> ⚠️ **Repo GitHub công khai:** Giá trị `GSN_SHEET_WEBHOOK_SECRET` **KHÔNG** ghi vào tài liệu/git công khai; lấy từ `PRODUCTION-SECRETS.local.md` hoặc Coolify → `thenexttrade` → Environment Variables (xem thêm `docs/DEPLOYMENT.md` §4.2).

```env
GSN_SHEET_AUTO_SYNC_ENABLED=true
GSN_SHEET_WEBHOOK_URL=https://script.google.com/macros/s/AKfycbxs5Nk0pz8EA_wkkKlBuzzMDQdw4_MITtxDWWrlnfIocKPBu7E1jpDfPQvxHiq-qA1W/exec
GSN_SHEET_WEBHOOK_SECRET=<stored in Coolify & PRODUCTION-SECRETS.local.md>
```

### 5.2. Hợp đồng API Webhook (`POST GSN_SHEET_WEBHOOK_URL`)

#### A. Action `upsert` (Thêm mới hoặc Cập nhật)
```json
{
  "secret": "<GSN_SHEET_WEBHOOK_SECRET>",
  "action": "upsert",
  "accountNumber": "253151099",
  "accountType": "REAL",
  "status": true,
  "startDay": "2026-11-30",
  "expiryDate": "2027-11-30",
  "note": "Auto via TheNextTrade | Order #TNT-1024",
  "name": "@telegram_or_user_name",
  "broker": "Exness"
}
```
- `accountNumber` (**bắt buộc**): Chuỗi 4–20 chữ số của tài khoản MT5.
- `accountType` (**bắt buộc khi tạo mới**): `"DEMO"` hoặc `"REAL"`.
- `expiryDate` (tùy chọn): `"YYYY-MM-DD"` hoặc `""` (vĩnh viễn). Nếu không truyền khi update sẽ giữ nguyên giá trị cũ trên Sheet.

**Response mẫu:**
```json
{
  "ok": true,
  "action": "upsert",
  "mode": "inserted",
  "row": 156,
  "section": "REAL",
  "accountType": "REAL",
  "accountNumber": "253151099",
  "status": true,
  "startDay": "2026-11-30",
  "expiryDate": "2027-11-30"
}
```

#### B. Action `revoke` (Khóa tài khoản — đổi `STATUS` sang `FALSE`)
```json
{
  "secret": "<GSN_SHEET_WEBHOOK_SECRET>",
  "action": "revoke",
  "accountNumber": "253151099",
  "note": "License expired / Revoked by admin"
}
```

#### C. Action `check` (Kiểm tra trạng thái hiện tại trên Sheet)
```json
{
  "secret": "<GSN_SHEET_WEBHOOK_SECRET>",
  "action": "check",
  "accountNumber": "253151099"
}
```

---

### 5.3. Service mẫu Backend (TypeScript / Next.js / Node.js 18+)

> **Lưu ý kỹ thuật quan trọng với Google Apps Script:**  
> Khi gửi `POST` tới `script.google.com/macros/s/.../exec`, GAS xử lý xong sẽ trả về mã **HTTP 302 Redirect** sang `script.googleusercontent.com` chứa body JSON kết quả. `fetch` mặc định (`redirect: "follow"`) tự đi theo redirect này và trả về đúng JSON. Tuyệt đối không dùng `redirect: "manual"` nếu không tự xử lý lấy response từ Location URL.

```ts
// lib/services/gsnSheetLicenseSync.ts

export type GsnSheetAccountType = "DEMO" | "REAL";

export interface GsnSheetUpsertInput {
  productSlug: string;
  accountNumber: string;
  accountType: GsnSheetAccountType;
  status?: boolean;
  startDay?: string;    // YYYY-MM-DD
  expiryDate?: string;  // YYYY-MM-DD or ""
  note?: string;
  name?: string;
  broker?: string;
}

export interface GsnSheetWebhookResult {
  ok: boolean;
  code?: string;
  message?: string;
  action?: string;
  mode?: "inserted" | "updated";
  row?: number;
  section?: "DEMO" | "REAL";
  found?: boolean;
  status?: boolean;
}

const TARGET_SLUG = process.env.GSN_SHEET_TARGET_PRODUCT_SLUG || "goldscalperninja-ea";
const REQUEST_TIMEOUT_MS = 15000;
const MAX_ATTEMPTS = 3;

function isSyncActiveForProduct(productSlug: string): boolean {
  return (
    process.env.GSN_SHEET_AUTO_SYNC_ENABLED === "true" &&
    Boolean(process.env.GSN_SHEET_WEBHOOK_URL) &&
    Boolean(process.env.GSN_SHEET_WEBHOOK_SECRET) &&
    productSlug.trim().toLowerCase() === TARGET_SLUG
  );
}

function sanitizeAccountNumber(raw: string): string {
  const trimmed = String(raw || "").trim();
  if (!/^\d{4,20}$/.test(trimmed)) {
    throw new Error(`Invalid MT5 accountNumber for Sheet sync: "${raw}"`);
  }
  return trimmed;
}

function toYmd(date?: Date | string | null): string | undefined {
  if (!date) return undefined;
  if (typeof date === "string") {
    const trimmed = date.trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : trimmed.slice(0, 10);
  }
  return date.toISOString().slice(0, 10);
}

async function postToGasWebhook(body: Record<string, unknown>): Promise<GsnSheetWebhookResult> {
  const url = process.env.GSN_SHEET_WEBHOOK_URL!;
  const secret = process.env.GSN_SHEET_WEBHOOK_SECRET!;
  const payload = JSON.stringify({ ...body, secret });

  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" }, // Avoid GAS preflight issues
        body: payload,
        redirect: "follow",
        signal: controller.signal
      });

      const text = await res.text();
      let json: GsnSheetWebhookResult;
      try {
        json = JSON.parse(text) as GsnSheetWebhookResult;
      } catch {
        throw new Error(`Non-JSON GAS response (HTTP ${res.status}): ${text.slice(0, 200)}`);
      }

      if (!json.ok) {
        // Do not retry deterministic validation/auth errors
        if (json.code === "UNAUTHORIZED" || json.code?.startsWith("INVALID_") || json.code === "SHEET_NOT_FOUND") {
          return json;
        }
        throw new Error(`GAS error ${json.code}: ${json.message}`);
      }

      return json;
    } catch (err) {
      lastError = err;
      if (attempt < MAX_ATTEMPTS) {
        await new Promise((r) => setTimeout(r, 1000 * attempt));
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

export async function syncGsnSheetUpsert(input: GsnSheetUpsertInput): Promise<GsnSheetWebhookResult | null> {
  if (!isSyncActiveForProduct(input.productSlug)) return null;

  const accountNumber = sanitizeAccountNumber(input.accountNumber);
  return postToGasWebhook({
    action: "upsert",
    accountNumber,
    accountType: input.accountType,
    status: input.status ?? true,
    startDay: toYmd(input.startDay),
    expiryDate: input.expiryDate === "" ? "" : toYmd(input.expiryDate),
    note: input.note,
    name: input.name,
    broker: input.broker
  });
}

export async function syncGsnSheetRevoke(
  productSlug: string,
  accountNumber: string,
  note?: string
): Promise<GsnSheetWebhookResult | null> {
  if (!isSyncActiveForProduct(productSlug)) return null;

  return postToGasWebhook({
    action: "revoke",
    accountNumber: sanitizeAccountNumber(accountNumber),
    note: note || "Revoked via Web"
  });
}

export async function syncGsnSheetCheck(
  productSlug: string,
  accountNumber: string
): Promise<GsnSheetWebhookResult | null> {
  if (!isSyncActiveForProduct(productSlug)) return null;

  return postToGasWebhook({
    action: "check",
    accountNumber: sanitizeAccountNumber(accountNumber)
  });
}
```

### 5.4. Các điểm cần gắn Hook trong Backend Website

Chỉ kích hoạt khi bản ghi License / Access thuộc sản phẩm có `slug === "goldscalperninja-ea"`:

1. **Khi cấp License / Bind tài khoản MT5 mới (User tự gắn số tài khoản hoặc Admin duyệt đơn):**
   - Xác định `accountType` (`"DEMO"` hay `"REAL"` từ thông tin chọn trên Web hoặc `TradingAccount.accountType`).
   - Gọi `await syncGsnSheetUpsert({ productSlug: "goldscalperninja-ea", accountNumber, accountType, status: true, startDay, expiryDate, name, broker, note: "Auto via Web" })`.
2. **Khi khách đổi số tài khoản MT5 (Rebind / Change Account):**
   - Gọi `await syncGsnSheetRevoke("goldscalperninja-ea", oldAccountNumber, "Replaced by #" + newAccountNumber)`.
   - Sau đó gọi `await syncGsnSheetUpsert(...)` cho `newAccountNumber`.
3. **Khi gia hạn thời gian sử dụng (`expiryDate` thay đổi):**
   - Gọi `await syncGsnSheetUpsert(...)` với `expiryDate` mới và `status: true`.
4. **Khi Admin khóa / Thu hồi quyền / Đơn hàng bị hủy / Hết hạn:**
   - Gọi `await syncGsnSheetRevoke("goldscalperninja-ea", accountNumber, reason)`.
   - *(Khuyến nghị)* Thêm 1 Cron Job chạy hàng ngày (00:05) quét các tài khoản `goldscalperninja-ea` vừa quá `expiresAt` trong DB để tự gọi `syncGsnSheetRevoke(...)`.
5. **Lưu trạng thái đối soát (Sync Audit Log) trong DB Web:**
   - Lưu thêm các trường phụ (hoặc bảng log): `sheetSyncStatus` (`PENDING | SYNCED | FAILED`), `sheetLastSyncedAt`, `sheetLastError`, `sheetRow`.
   - Khi GAS lỗi mạng tạm thời, Web không làm hỏng giao dịch của khách mà ghi nhận `FAILED` để Admin bấm **Retry Sync** hoặc job nền tự chạy lại.

---

## 6. Phần 3 — Quy trình Test End-to-End an toàn

Dùng 2 số tài khoản giả (`999999001` cho DEMO, `999999002` cho REAL) để kiểm thử trước khi bật cho khách thật:

```bash
# 1. Test thêm mới tài khoản DEMO (phải chèn ngay trên dòng vàng REAL ACCOUNT)
curl -L -X POST "<GSN_SHEET_WEBHOOK_URL>" \
  -H "Content-Type: text/plain;charset=utf-8" \
  -d '{
    "secret": "<GSN_SHEET_WEBHOOK_SECRET>",
    "action": "upsert",
    "accountNumber": "999999001",
    "accountType": "DEMO",
    "status": true,
    "startDay": "2026-11-30",
    "expiryDate": "2026-12-30",
    "note": "TEST DEMO AUTO",
    "name": "@test_demo",
    "broker": "Exness"
  }'

# 2. Test thêm mới tài khoản REAL (phải chèn xuống cuối bảng bên dưới dòng vàng)
curl -L -X POST "<GSN_SHEET_WEBHOOK_URL>" \
  -H "Content-Type: text/plain;charset=utf-8" \
  -d '{
    "secret": "<GSN_SHEET_WEBHOOK_SECRET>",
    "action": "upsert",
    "accountNumber": "999999002",
    "accountType": "REAL",
    "status": true,
    "startDay": "2026-11-30",
    "expiryDate": "",
    "note": "TEST REAL AUTO",
    "name": "@test_real",
    "broker": "Vantage"
  }'

# 3. Test check lại trạng thái
curl -L -X POST "<GSN_SHEET_WEBHOOK_URL>" \
  -H "Content-Type: text/plain;charset=utf-8" \
  -d '{"secret":"<GSN_SHEET_WEBHOOK_SECRET>","action":"check","accountNumber":"999999001"}'

# 4. Test thu hồi (phải đổi STATUS cột B thành FALSE, giữ nguyên dòng)
curl -L -X POST "<GSN_SHEET_WEBHOOK_URL>" \
  -H "Content-Type: text/plain;charset=utf-8" \
  -d '{"secret":"<GSN_SHEET_WEBHOOK_SECRET>","action":"revoke","accountNumber":"999999001","note":"Cleanup test"}'
```

### Checklist nghiệm thu
- [ ] Tài khoản `999999001` (DEMO) xuất hiện **ngay phía trên** dòng màu vàng `REAL ACCOUNT`, cột B giữ nguyên dropdown chip `TRUE`.
- [ ] Tài khoản `999999002` (REAL) xuất hiện ở **cuối bảng** bên dưới dòng màu vàng `REAL ACCOUNT`, không bị dính nền màu vàng.
- [ ] Không có bất kỳ dòng nào của Owner bị sửa đổi hay ghi đè.
- [ ] Lệnh `revoke` đổi đúng cột `STATUS` thành `FALSE` và ghi nối thêm thời gian khóa vào cột `NOTE`.
- [ ] Test thử với 1 tài khoản MT5 thực tế + file `GoldScalperNinja_EA.ex5` để xác nhận EA đọc được ngay (và kiểm tra lại cơ chế của menu `GoldScalperNinja License` ở Mục 3).
