# Handoff Specification: Option B+ — Keyless EA Verify & Embedded HMAC-SHA256 Signed Telemetry (4 EAs)

> **Đối tượng đọc:** AI Developer phụ trách repo EA (`MQL5` / `MQL4`).  
> **Cập nhật gần nhất:** 2026-12-07 — Nâng cấp lên **Kiến trúc Option B+ (Keyless for User + Embedded HMAC-SHA256 Signed Telemetry)** trên Web Backend (`TheNextTrade`).  
> **Production Endpoint:** `POST https://thenexttrade.app/api/ea/license/verify`

---

## 1. Tổng quan kiến trúc (Option B+: Keyless cho User + Embedded HMAC-SHA256 trong `.ex5`)

Phía Web Backend đã nâng cấp `POST /api/ea/license/verify` sang **Option B+** để đạt đồng thời 3 mục tiêu cho cả **4 EA**:
- **Trải nghiệm Zero-Key cho Trader:** Người dùng **không bao giờ** phải nhập License Key, API Key hay Sync Key trong input của EA.
- **Đủ dữ liệu thực tế cho Admin:** Vừa ghi nhận trạng thái **Online / Active / Product / Version**, vừa cập nhật **Balance / Equity / Currency / Trạng thái `CONNECTED` / Capital Snapshot** cho các tài khoản chưa bật MT5 Cloud Sync.
- **Chống giả mạo số dư (Anti-Spoofing):** Mọi thao tác ghi `balance`/`equity`/`currency` chỉ được thực thi khi request mang chữ ký **RFC 2104 HMAC-SHA256** hợp lệ từ bí mật ứng dụng được biên dịch kín bên trong file nhị phân `.ex5`.

### 1.1. Cơ chế xác thực & phân luồng xử lý trên Server

1. **Keyless License Authorization (Xóa hoàn toàn Key phía User):**
   - Toàn bộ 4 EA xác thực quyền chạy trực tiếp bằng cặp `(accountNumber, broker)` đã được duyệt trên `TheNextTrade` (`EALicense.status = APPROVED`, `TradingAccount.ibAttribution IN ("VERIFIED", "CONFIRMED")`, hoặc `ProEntitlement` còn hạn).
   - **Bắt buộc xóa hoàn toàn** `InpLicenseKey` / `LicenseKey` / `ApiKey` khỏi input UI của EA và **không gửi** `X-License-Key`, `X-API-Key`, `X-Sync-Key`, hay `licenseKey`/`apiKey` trong JSON body.

2. **Embedded HMAC-SHA256 Signed Telemetry (`EA_TELEMETRY_HMAC_SECRET` trong `.ex5`):**
   - Một chuỗi bí mật dùng chung (`EA_TELEMETRY_HMAC_SECRET`) được biên dịch kín bên trong file `.ex5` (tuyệt đối **không** lộ ra dưới dạng `input` cho người dùng và **không** commit vào git).
   - Mỗi request `POST /api/ea/license/verify` đều được EA ký bằng **RFC 2104 HMAC-SHA256** và gửi kèm 2 header: `X-EA-Timestamp` và `X-EA-Signature`.

3. **Hành vi Server khi chữ ký HMAC hợp lệ (`"telemetrySigned": true` trong JSON response):**
   - **Luôn cập nhật Presence (Online/Active):**
     - `TradingAccount.lastHeartbeat = now` (chấm xanh Online trên Admin).
     - `TradingAccount.eaVersion` (cắt tối đa `20` ký tự nếu dài hơn).
     - `EAProductAccess.lastUsedAt` & `EAProductAccess.lastHeartbeatAt`.
     - `EAProductUsageEvent` với `eventType = "HEARTBEAT"` (dedup cửa sổ **12 phút**, đảm bảo chu kỳ ping 15 phút không bao giờ rớt nhịp do lệch timer).
   - **ĐỒNG THỜI cập nhật Capital Telemetry:**
     - Cập nhật `balance`, `equity`, `currency` (chuẩn hóa & khóa Cent — không bao giờ hạ tài khoản Cent về USD thường).
     - Tự động nâng trạng thái `PENDING` / `DISCONNECTED` -> `CONNECTED`.
     - Ghi nhận `TradingAccountCapitalSnapshot` theo chu kỳ mỗi giờ (hourly snapshot).
   - **Quyền ưu tiên tuyệt đối của MT5 Cloud Sync (24h Authority Rule):**
     - Nếu tài khoản đã có **MT5 Cloud Sync** hoạt động thành công trong vòng **24 giờ gần nhất**, server **GIỮ NGUYÊN** số liệu vốn từ Cloud Sync và bỏ qua bước ghi đè `balance`/`equity`/`currency` từ EA Verify (Cloud Sync luôn là nguồn authoritative khi đang active). Presence (`lastHeartbeat`, `eaVersion`, `EAProductAccess`, `EAProductUsageEvent`) vẫn được cập nhật bình thường.
   - **Các lớp bảo vệ dữ liệu (Server-side Guards):**
     - **Numeric sanity guard:** Chỉ chấp nhận `0 <= balance <= 100_000_000` và `0 <= equity <= 100_000_000` (giá trị âm, `NaN`, `Infinity`, hoặc vượt `100,000,000` sẽ bị bỏ qua).
     - **Demo-vs-Real isolation:** Payload từ tài khoản Demo (`accountTradeMode = 0` hoặc server Demo) **không bao giờ** được phép ghi đè/biến đổi bản ghi tài khoản `REAL` trong DB.
     - **Status lock:** Các tài khoản đang ở trạng thái `SUSPENDED` hoặc `REJECTED` **không bao giờ** bị ghi đè sang `CONNECTED`.

4. **Graceful Fallback khi thiếu hoặc sai chữ ký HMAC (`"telemetrySigned": false` trong JSON response):**
   - Xác thực license (`200 LICENSE_VALID` hoặc `403` các mã thu hồi) **VẪN hoạt động bình thường** và Presence (Online / Active / `lastHeartbeat` / `EAProductUsageEvent`) **VẪN được ghi nhận**.
   - Server **chỉ bỏ qua** việc ghi `balance` / `equity` / `currency` / promote `CONNECTED` / `TradingAccountCapitalSnapshot`.
   - Nhờ vậy, các bản build `.ex5` cũ hoặc VPS lệch đồng hồ quá `±300s` **không bao giờ bị dừng giao dịch đột ngột**.

---

## 2. Checklist bắt buộc cần chỉnh sửa phía EA (Áp dụng cho cả 4 EA)

- [ ] **Xóa hoàn toàn License Key / API Key khỏi EA:**
  - Xóa input `InpLicenseKey` / `LicenseKey` / `ApiKey` trong UI cấu hình của EA.
  - Không gửi header `X-License-Key`, `X-API-Key`, `X-Sync-Key`.
  - Không gửi trường `licenseKey` hoặc `apiKey` trong JSON body.
- [ ] **Đổi Endpoint sang Production URL chính thức và luôn dùng HTTP `POST`:**
  - URL: `https://thenexttrade.app/api/ea/license/verify` (không dùng `GET`, không dùng `.com`).
  - Nhắc trader thêm `https://thenexttrade.app` vào `Tools -> Options -> Expert Advisors -> Allow WebRequest for listed URL`.
- [ ] **Gửi đầy đủ 11 trường JSON chuẩn** (bao gồm `balance`, `equity`, `currency` — chi tiết ở Mục 4).
- [ ] **Mapping chuẩn `productSlug` cho đúng 4 EA** (xem Mục 4.1).
- [ ] **Giới hạn độ dài `eaVersion` `<= 20` ký tự** (cột DB `VARCHAR(20)`, ví dụ `"2.5.0"`).
- [ ] **Tích hợp bộ ký pure MQL5 RFC 2104 HMAC-SHA256 (0 DLL)** vào thư viện dùng chung của cả 4 EA:
  - Đính kèm header `X-EA-Timestamp` (UTC epoch seconds từ `TimeGMT()`) và `X-EA-Signature` (64 ký tự hex chữ thường).
  - Loại bỏ triệt để byte null cuối `\0` khỏi cả đầu vào HMAC lẫn mảng `postData[]` của `WebRequest`.
  - Lưu `EA_TELEMETRY_HMAC_SECRET` trong file `.mqh` nội bộ đã nằm trong `.gitignore` (tuyệt đối không để `input`).
- [ ] **Chạy Self-Test Vector trong Mục 3.4** xác nhận hàm MQL5 ra khớp 100% mã hex chuẩn trước khi test production.
- [ ] **Timer 15 phút (`900s`) kèm Random Jitter `0–30s`** + dedup `GlobalVariable` per-terminal để tránh chạm rate limit **`45 requests / phút / IP`**.

---

## 3. Đặc tả ký HMAC-SHA256 (RFC 2104) & Code MQL5 chuẩn

### 3.1. Request Headers & Canonical String

```http
POST /api/ea/license/verify HTTP/1.1
Host: thenexttrade.app
Content-Type: application/json
X-EA-Timestamp: 1796662000
X-EA-Signature: <64-char-lowercase-hex-hmac-sha256>
```

| Header | Định dạng | Quy tắc bắt buộc |
|---|---|---|
| `Content-Type` | `application/json` | Bắt buộc. Không kèm các header key cũ (`X-License-Key`, `X-API-Key`, `X-Sync-Key`). |
| `X-EA-Timestamp` | Chuỗi số nguyên 10 chữ số (UTC Unix epoch seconds) | Lấy từ `(long)TimeGMT()` (ví dụ `"1796662000"`). Server cho phép lệch đồng hồ tối đa **`±300` giây** (5 phút). |
| `X-EA-Signature` | Chuỗi 64 ký tự hex **chữ thường** (`[0-9a-f]{64}`) | `HMAC_SHA256(key = EA_TELEMETRY_HMAC_SECRET, message = canonicalString)` |

**Chuỗi chuẩn hóa (`canonicalString`) để ký:**

```text
<X-EA-Timestamp>.<exact_raw_utf8_json_body>
```

> Lưu ý: Giữa `X-EA-Timestamp` và raw JSON body có đúng **1 dấu chấm `.`** (không khoảng trắng, không xuống dòng). Chuỗi `<exact_raw_utf8_json_body>` phải giống **từng byte** với mảng `postData[]` gửi trong `WebRequest` vì phía Node.js server xác thực chữ ký trực tiếp trên `await request.text()`.

### 3.2. CẢNH BÁO LỖI KINH ĐIỂN TRONG MQL5 (`\0` Null Terminator & UTF-8)

> **CỰC KỲ QUAN TRỌNG — Nguyên nhân #1 gây sai chữ ký HMAC trên MQL5:**
>
> Trong MQL5, `StringToCharArray(str, buf, 0, WHOLE_ARRAY, CP_UTF8)` (hoặc bỏ trống tham số `count` vì mặc định là `-1` = `WHOLE_ARRAY`) sẽ **tự động thêm 1 byte null `0x00` (`\0`) ở cuối mảng `buf`**.
>
> - Nếu để nguyên byte `\0` trong mảng đầu vào HMAC -> digest HMAC sẽ **sai khác hoàn toàn** so với Node.js (`request.text()` không có `\0`).
> - Nếu để nguyên byte `\0` trong `postData[]` gửi qua `WebRequest` -> raw body gửi lên HTTP mang theo ký tự null cuối chuỗi, làm hỏng đối chiếu HMAC hoặc lỗi `JSON.parse`.
> - Ngoài ra, **KHÔNG dùng `StringLen(str)` làm `count`** vì `StringLen()` đếm số ký tự UTF-16 chứ không phải số byte UTF-8 (nếu tên `broker`/`server` chứa ký tự Unicode đa byte như `®`, `™`, ký tự có dấu thì mảng sẽ bị cắt cụt).
>
> **Giải pháp duy nhất chuẩn xác:** Luôn chuyển bằng `WHOLE_ARRAY` + `CP_UTF8`, sau đó **cắt đúng byte `0x00` cuối mảng**:
> ```mqh
> int copied = StringToCharArray(str, buf, 0, WHOLE_ARRAY, CP_UTF8);
> if(copied > 0 && ArraySize(buf) > 0 && buf[ArraySize(buf) - 1] == 0)
>    ArrayResize(buf, ArraySize(buf) - 1);
> ```
> Áp dụng helper `Utf8ToBytes()` này cho **cả 3 nơi**: `secret`, `canonicalString` (`timestamp + "." + jsonBody`), và `postData[]` gửi vào `WebRequest`.

### 3.3. Implementation Pure MQL5 RFC-2104 HMAC-SHA256 (0 DLL — Chạy sạch trong MT5 Sandbox)

Code dưới đây chỉ sử dụng hàm nội tại `CryptEncode(CRYPT_HASH_SHA256, ...)` của MetaTrader, **không cần `Allow DLL imports`**, hỗ trợ đầy đủ cả key `<= 64` byte (zero-pad lên 64 byte) lẫn key `> 64` byte (hash SHA-256 trước theo đúng chuẩn RFC 2104). Copy trực tiếp vào file include dùng chung (ví dụ `Include/TNT_TelemetryHmac.mqh`):

```mqh
//+------------------------------------------------------------------+
//| TNT_TelemetryHmac.mqh                                            |
//| Pure MQL5/MQL4 RFC-2104 HMAC-SHA256 (Zero DLL, MT5 Sandbox safe) |
//+------------------------------------------------------------------+
#property strict

// Convert UTF-8 string to exact byte array WITHOUT trailing null byte '\0'
int Utf8ToBytes(const string text, uchar &out[])
{
   ArrayResize(out, 0);
   if(StringLen(text) == 0)
      return 0;

   int copied = StringToCharArray(text, out, 0, WHOLE_ARRAY, CP_UTF8);
   if(copied <= 0)
   {
      ArrayResize(out, 0);
      return 0;
   }

   int size = ArraySize(out);
   if(size > 0 && out[size - 1] == 0)
      ArrayResize(out, size - 1);

   return ArraySize(out);
}

// Compute raw 32-byte SHA-256 digest using built-in CryptEncode
bool Sha256Bytes(const uchar &data[], uchar &digest[])
{
   uchar emptyKey[];
   ArrayResize(digest, 0);
   int len = CryptEncode(CRYPT_HASH_SHA256, data, emptyKey, digest);
   return (len == 32 && ArraySize(digest) == 32);
}

// Format byte array to lowercase hex string
string BytesToLowerHex(const uchar &bytes[])
{
   int n = ArraySize(bytes);
   string hex = "";
   StringReserve(hex, n * 2);
   for(int i = 0; i < n; i++)
      hex += StringFormat("%02x", (int)bytes[i]);
   return hex;
}

// RFC 2104 HMAC-SHA256 -> returns 64-char lowercase hex (or "" on error)
string HmacSha256Hex(const string secret, const string message)
{
   const int BLOCK_SIZE = 64;

   uchar keyBytes[];
   int keyLen = Utf8ToBytes(secret, keyBytes);

   // RFC 2104 Section 2: keys longer than block size (64 bytes) are hashed first
   if(keyLen > BLOCK_SIZE)
   {
      uchar hashedKey[];
      if(!Sha256Bytes(keyBytes, hashedKey))
         return "";
      ArrayResize(keyBytes, 0);
      ArrayCopy(keyBytes, hashedKey);
      keyLen = ArraySize(keyBytes);
   }

   // Zero-pad key to 64 bytes and derive ipad (0x36) & opad (0x5C)
   uchar ipad[];
   uchar opad[];
   ArrayResize(ipad, BLOCK_SIZE);
   ArrayResize(opad, BLOCK_SIZE);

   for(int i = 0; i < BLOCK_SIZE; i++)
   {
      uchar k = (i < keyLen) ? keyBytes[i] : 0;
      ipad[i] = (uchar)(k ^ 0x36);
      opad[i] = (uchar)(k ^ 0x5C);
   }

   // Inner digest: SHA256(ipad || message)
   uchar msgBytes[];
   int msgLen = Utf8ToBytes(message, msgBytes);

   uchar innerInput[];
   ArrayResize(innerInput, BLOCK_SIZE + msgLen);
   ArrayCopy(innerInput, ipad, 0, 0, BLOCK_SIZE);
   if(msgLen > 0)
      ArrayCopy(innerInput, msgBytes, BLOCK_SIZE, 0, msgLen);

   uchar innerHash[];
   if(!Sha256Bytes(innerInput, innerHash))
      return "";

   // Outer digest: SHA256(opad || innerHash)
   uchar outerInput[];
   ArrayResize(outerInput, BLOCK_SIZE + 32);
   ArrayCopy(outerInput, opad, 0, 0, BLOCK_SIZE);
   ArrayCopy(outerInput, innerHash, BLOCK_SIZE, 0, 32);

   uchar finalHash[];
   if(!Sha256Bytes(outerInput, finalHash))
      return "";

   return BytesToLowerHex(finalHash);
}

// Convenience wrapper matching server canonical format: "<timestamp>.<jsonBody>"
string SignEaTelemetryRequest(const string secret, const string timestamp, const string jsonBody)
{
   if(StringLen(secret) == 0 || StringLen(timestamp) == 0 || StringLen(jsonBody) == 0)
      return "";
   return HmacSha256Hex(secret, timestamp + "." + jsonBody);
}
```

### 3.4. Self-Test Vector (Bắt buộc kiểm tra trước khi gọi Production)

Sử dụng bộ vector đã được kiểm chứng bằng Node.js `crypto.createHmac("sha256", ...)` dưới đây để tự kiểm tra hàm MQL5 ngay trong `OnInit()` (chế độ dev/test) hoặc unit test script:

| Test Case | `secret` | `timestamp` | `jsonBody` | `canonicalString` | Expected `X-EA-Signature` (64-char lowercase hex) |
|---|---|---|---|---|---|
| **Vector 1 (Standard key <= 64B)** | `"test-secret-key"` | `"1700000000"` | `{"accountNumber":"1059283"}` | `1700000000.{"accountNumber":"1059283"}` | `588298f3729514963295b00fef0606e659a3d9baea32946cefbb5fbdf5818d1e` |
| **Vector 2 (Long key > 64B: 80x `'a'`)** | 80 ký tự `'a'` | `"1700000000"` | `{"accountNumber":"1059283"}` | `1700000000.{"accountNumber":"1059283"}` | `439a133cc0f26e1d73a7eb47b1b07364e897f8f17037b500a6d16788e64c9eab` |

**Hàm tự kiểm tra trong MQL5:**
```mqh
bool SelfTestEaTelemetryHmac()
{
   string sig1 = SignEaTelemetryRequest(
      "test-secret-key",
      "1700000000",
      "{\"accountNumber\":\"1059283\"}"
   );
   string exp1 = "588298f3729514963295b00fef0606e659a3d9baea32946cefbb5fbdf5818d1e";

   string longSecret = "";
   StringInit(longSecret, 80, 'a');
   string sig2 = SignEaTelemetryRequest(
      longSecret,
      "1700000000",
      "{\"accountNumber\":\"1059283\"}"
   );
   string exp2 = "439a133cc0f26e1d73a7eb47b1b07364e897f8f17037b500a6d16788e64c9eab";

   if(sig1 != exp1 || sig2 != exp2)
   {
      PrintFormat("[TNT] HMAC self-test FAILED! sig1=%s sig2=%s", sig1, sig2);
      return false;
   }
   return true;
}
```

**Lệnh đối chiếu nhanh phía Node.js (trên máy dev):**
```bash
node -e 'const c=require("crypto"); console.log(c.createHmac("sha256","test-secret-key").update("1700000000.{\"accountNumber\":\"1059283\"}").digest("hex"))'
# Output: 588298f3729514963295b00fef0606e659a3d9baea32946cefbb5fbdf5818d1e
```
Và khi gọi trực tiếp lên API live, kiểm tra field `"telemetrySigned": true` trong JSON response trả về từ `POST /api/ea/license/verify`.

---

## 4. Contract API `POST /api/ea/license/verify` (11 trường JSON chuẩn)

### 4.1. Bảng `productSlug` chuẩn cho cả 4 EA

> **Lưu ý quan trọng:** DB có các slug lịch sử (`goldscalperninja-ea`, `gsn-trade-manager`, `gsn-shadown-matrix`, `gsn-snr-system`), **nhưng backend đã có `resolveCanonicalProductSlug()` tự chuẩn hóa**. Phía EA **BẮT BUỘC** gửi đúng 4 slug chuẩn ở cột giữa dưới đây:

| Tên EA hiển thị | `productSlug` chuẩn (Bắt buộc gửi) | `eaName` gợi ý |
|---|---|---|
| **GoldScalperNinja** | `goldscalperninja` | `GoldScalperNinja` |
| **Trade Manager** | `trade-manager` | `Trade Manager` |
| **Shadow Matrix** | `shadow-matrix` | `Shadow Matrix` |
| **SNR System** | `snr-system` | `SNR System` |

*(Ghi chú vận hành: Đảm bảo sản phẩm `Shadow Matrix` trên trang quản trị Web đang bật `isActive: true` nếu muốn cấp quyền tự động cho user mới.)*

### 4.2. Request Body (Đầy đủ 11 trường)

```json
{
  "accountNumber": "1059283",
  "broker": "Exness Technologies Ltd",
  "server": "Exness-MT5Real14",
  "accountTradeMode": 2,
  "productSlug": "goldscalperninja",
  "eaName": "GoldScalperNinja",
  "eaVersion": "2.5.0",
  "platform": "MT5",
  "balance": 12450.75,
  "equity": 12398.20,
  "currency": "USD"
}
```

#### Chi tiết từng trường (11 trường):
| # | Trường | Kiểu JSON | Bắt buộc | Nguồn lấy trong MQL5 & Quy tắc |
|---|---|---|---|---|
| 1 | `accountNumber` | `string` | Có | `IntegerToString((long)AccountInfoInteger(ACCOUNT_LOGIN))` — không được rỗng hoặc `"0"`. |
| 2 | `broker` | `string` | Có | `AccountInfoString(ACCOUNT_COMPANY)` — dùng để ghép đúng broker (vd. Exness vs Vantage). |
| 3 | `server` | `string` | Có | `AccountInfoString(ACCOUNT_SERVER)` — dùng kèm để nhận diện Demo / Cent / Evaluation. |
| 4 | `accountTradeMode` | `number` | Có | `(int)AccountInfoInteger(ACCOUNT_TRADE_MODE)`: `0` = Demo, `1` = Contest, `2` = Real. |
| 5 | `productSlug` | `string` | Có | Một trong 4 canonical slug ở Mục 4.1 (`goldscalperninja`, `trade-manager`, `shadow-matrix`, `snr-system`). |
| 6 | `eaName` | `string` | Khuyên gửi | Tên EA hiển thị (fallback khi parse product nếu cần). |
| 7 | `eaVersion` | `string` | Có | Chuỗi version ngắn `<= 20` ký tự (vd. `"2.5.0"`). |
| 8 | `platform` | `string` | Có | `"MT5"` hoặc `"MT4"`. |
| 9 | `balance` | `number` | Có | `AccountInfoDouble(ACCOUNT_BALANCE)` — serialize dạng số thực 2 chữ số thập phân (vd. `12450.75`), guard `MathIsValidNumber()` để không bao giờ phát `NaN`/`Inf`. Server kiểm tra `0 <= balance <= 100_000_000`. |
| 10 | `equity` | `number` | Có | `AccountInfoDouble(ACCOUNT_EQUITY)` — serialize dạng số thực 2 chữ số thập phân (vd. `12398.20`), guard `MathIsValidNumber()`. Server kiểm tra `0 <= equity <= 100_000_000`. |
| 11 | `currency` | `string` | Có | `AccountInfoString(ACCOUNT_CURRENCY)` (vd. `"USD"`, `"USC"`, `"EUR"`). Server tự chuẩn hóa Cent và khóa Cent không cho hạ cấp về USD. |

### 4.3. Ví dụ Response `200 OK`

```json
{
  "success": true,
  "valid": true,
  "state": "VALID",
  "code": "LICENSE_VALID",
  "accountNumber": "1059283",
  "expiryDate": "2099-12-31",
  "telemetrySigned": true,
  "message": "Account #1059283 authorized."
}
```

- `"telemetrySigned": true` -> Chữ ký HMAC-SHA256 hợp lệ, server đã chấp nhận signed telemetry (cập nhật balance/equity/currency/CONNECTED nếu Cloud Sync không active trong 24h).
- `"telemetrySigned": false` -> Request không có chữ ký, sai chữ ký, hoặc `X-EA-Timestamp` lệch quá `±300s`. License vẫn hợp lệ (`valid: true`), presence vẫn được ghi, chỉ bỏ qua cập nhật vốn.

### 4.4. Bảng toàn bộ HTTP Status / Code & Hành vi bắt buộc của EA

| HTTP | `valid` | `state` | `code` | Ý nghĩa | Hành vi bắt buộc của EA |
|---|---|---|---|---|---|
| **200** | `true` | `"VALID"` | `"LICENSE_VALID"` | Account hợp lệ (`expiryDate`: `YYYY-MM-DD` hoặc `"2099-12-31"`). Kiểm tra thêm `telemetrySigned` trong log debug. | Cho phép EA hoạt động bình thường; lưu timestamp verify thành công cuối cùng. |
| **400** | `false` | `"UNKNOWN"` | `"MISSING_ACCOUNT_NUMBER"` | Thiếu `accountNumber` hoặc bằng `"0"` (thường do terminal chưa login xong). | Không kết luận bị thu hồi license; đợi terminal login xong rồi verify lại sau `10–15s`. |
| **403** | `false` | `"REVOKED"` | `"ACCOUNT_NOT_AUTHORIZED"` | Account chưa đăng ký hoặc chưa được Admin duyệt trên Trading Systems. | **Fail-closed:** Dừng mở lệnh mới / khóa EA và hiển thị `message` từ server. |
| **403** | `false` | `"REVOKED"` | `"LICENSE_REVOKED"` | License bị Admin `REJECTED`, `SUSPENDED` hoặc đã `EXPIRED`. | **Fail-closed:** Khóa EA ngay lập tức và hiển thị `message`. |
| **403** | `false` | `"REVOKED"` | `"DEMO_ONLY_LICENSE"` | Account chỉ được cấp quyền Demo nhưng đang gắn trên server Real/Live. | **Fail-closed:** Khóa EA ngay lập tức và hiển thị `message`. |
| **409** | `false` | `"REVOKED"` | `"ACCOUNT_AMBIGUOUS"` | Trùng lặp bản ghi `(accountNumber, broker)` trong DB. | **Fail-closed:** Dừng EA và báo user liên hệ Support. |
| **429** | `false` | `"UNKNOWN"` | `"RATE_LIMIT_EXCEEDED"` | Quá **`45 req/phút/IP`** (nhiều chart ping cùng lúc trên 1 VPS). | Backoff ngẫu nhiên `60–120s` rồi thử lại; dùng grace window tạm thời nếu trước đó đã verify `VALID`. |
| **5xx / Network error** | - | - | - | Lỗi mạng tạm thời, WebRequest trả `-1` (chưa whitelist URL), hoặc server bảo trì. | Nếu lỗi `4060` (URL chưa whitelist), báo rõ user thêm `https://thenexttrade.app` vào WebRequest list. Với lỗi mạng tạm thời, retry với exponential backoff và cho phép grace window (ví dụ tối đa `2–4 giờ` nếu phiên hiện tại đã từng `VALID`) để không ngắt quản lý lệnh đang mở. |

---

## 5. Quản lý Secret & Quy trình Xoay vòng Không Gián đoạn (Zero-Downtime Rotation)

### 5.1. Thiết lập Secret ban đầu

1. **Phía Web Backend (Coolify / Vercel):**
   - Sinh secret 256-bit (64 ký tự hex):
     ```bash
     openssl rand -hex 32
     ```
   - Cấu hình biến môi trường `EA_TELEMETRY_HMAC_SECRET="<chuỗi-64-hex>"` trong Coolify / Vercel Environment Variables và redeploy backend.
2. **Phía EA Repo (`MQL5` / `MQL4`):**
   - Tạo file mẫu commit lên git `Include/TNT_TelemetrySecret.example.mqh`:
     ```mqh
     // Copy file này thành TNT_TelemetrySecret.mqh (file thật nằm trong .gitignore)
     #define TNT_EA_TELEMETRY_HMAC_SECRET "REPLACE_WITH_PRODUCTION_SECRET_BEFORE_COMPILE"
     ```
   - Thêm dòng `Include/TNT_TelemetrySecret.mqh` vào `.gitignore` để **tuyệt đối không bao giờ commit secret thật lên git**.
   - Trước khi build `.ex5` release cho 4 EA, đặt đúng giá trị `EA_TELEMETRY_HMAC_SECRET` vào `Include/TNT_TelemetrySecret.mqh` rồi biên dịch `.ex5`.
   - **Không bao giờ** khai báo secret dưới dạng `input string` và **không bao giờ** `Print()` giá trị secret ra Experts tab.

### 5.2. Quy trình Rotation Secret (Zero-Downtime)

Khi cần thay secret định kỳ hoặc khi nghi ngờ rò rỉ:

1. Sinh secret mới bằng `openssl rand -hex 32`.
2. Trên Coolify / Vercel:
   - Chuyển giá trị cũ từ `EA_TELEMETRY_HMAC_SECRET` sang **`EA_TELEMETRY_HMAC_SECRET_PREVIOUS`**.
   - Gán giá trị mới vào **`EA_TELEMETRY_HMAC_SECRET`**.
   - Redeploy backend.
3. Trong thời gian chuyển tiếp, server tự động kiểm tra chữ ký với `EA_TELEMETRY_HMAC_SECRET` trước, nếu không khớp sẽ thử tiếp `EA_TELEMETRY_HMAC_SECRET_PREVIOUS` (constant-time compare). Do đó **cả bản `.ex5` cũ lẫn bản `.ex5` mới đều nhận `"telemetrySigned": true` — hoàn toàn không gián đoạn**.
4. Cập nhật `Include/TNT_TelemetrySecret.mqh` với secret mới, biên dịch và phát hành bản `.ex5` mới cho cả 4 EA.
5. Sau khi toàn bộ user đã nâng cấp lên bản `.ex5` mới (theo dõi `eaVersion` trên `/admin/trading-systems`), xóa biến môi trường `EA_TELEMETRY_HMAC_SECRET_PREVIOUS` trên Coolify / Vercel.

---

## 6. Snippet MQL5 hoàn chỉnh (Build 11-Field JSON + Ký HMAC + WebRequest + Timer 15 phút có Jitter)

```mqh
//+------------------------------------------------------------------+
//| Configuration per EA                                             |
//+------------------------------------------------------------------+
#include "TNT_TelemetrySecret.mqh" // Chứa #define TNT_EA_TELEMETRY_HMAC_SECRET "..." (gitignored)
#include "TNT_TelemetryHmac.mqh"   // Code ở Mục 3.3

#define EA_VERIFY_URL         "https://thenexttrade.app/api/ea/license/verify"
#define EA_PRODUCT_SLUG       "goldscalperninja" // Đổi đúng theo 1 trong 4 slug ở Mục 4.1
#define EA_PRODUCT_NAME       "GoldScalperNinja"
#define EA_PRODUCT_VERSION    "2.5.0"            // Tối đa 20 ký tự
#define EA_HEARTBEAT_SEC      900                // 15 phút
#define EA_JITTER_MAX_SEC     30                 // Random jitter 0..30s
#define EA_TERMINAL_DEDUP_SEC 780                // 13 phút dedup khi gắn nhiều chart cùng EA

datetime g_nextVerifyAt = 0;

string JsonEscape(const string raw)
{
   string s = raw;
   StringReplace(s, "\\", "\\\\");
   StringReplace(s, "\"", "\\\"");
   StringReplace(s, "\r", " ");
   StringReplace(s, "\n", " ");
   StringReplace(s, "\t", " ");
   return s;
}

string SafeJsonMoney(const double value)
{
   if(!MathIsValidNumber(value) || value < 0.0)
      return "0.00";
   return DoubleToString(value, 2);
}

string BuildSignedVerifyPayload()
{
   long   login     = AccountInfoInteger(ACCOUNT_LOGIN);
   long   tradeMode = AccountInfoInteger(ACCOUNT_TRADE_MODE);
   string broker    = JsonEscape(AccountInfoString(ACCOUNT_COMPANY));
   string server    = JsonEscape(AccountInfoString(ACCOUNT_SERVER));
   string currency  = JsonEscape(AccountInfoString(ACCOUNT_CURRENCY));
   string balance   = SafeJsonMoney(AccountInfoDouble(ACCOUNT_BALANCE));
   string equity    = SafeJsonMoney(AccountInfoDouble(ACCOUNT_EQUITY));
   string platform  =
#ifdef __MQL5__
      "MT5";
#else
      "MT4";
#endif

   return StringFormat(
      "{\"accountNumber\":\"%I64d\","
      "\"broker\":\"%s\","
      "\"server\":\"%s\","
      "\"accountTradeMode\":%I64d,"
      "\"productSlug\":\"%s\","
      "\"eaName\":\"%s\","
      "\"eaVersion\":\"%s\","
      "\"platform\":\"%s\","
      "\"balance\":%s,"
      "\"equity\":%s,"
      "\"currency\":\"%s\"}",
      login,
      broker,
      server,
      tradeMode,
      JsonEscape(EA_PRODUCT_SLUG),
      JsonEscape(EA_PRODUCT_NAME),
      JsonEscape(StringSubstr(EA_PRODUCT_VERSION, 0, 20)),
      platform,
      balance,
      equity,
      currency
   );
}

int SendSignedVerifyRequest(string &responseBody)
{
   responseBody = "";
   string jsonBody  = BuildSignedVerifyPayload();
   string timestamp = IntegerToString((long)TimeGMT());
   string signature = SignEaTelemetryRequest(TNT_EA_TELEMETRY_HMAC_SECRET, timestamp, jsonBody);

   // Exact UTF-8 bytes WITHOUT trailing '\0' — MUST match signed jsonBody byte-for-byte
   uchar postData[];
   Utf8ToBytes(jsonBody, postData);

   string headers = "Content-Type: application/json\r\n";
   if(StringLen(signature) == 64)
   {
      headers += "X-EA-Timestamp: " + timestamp + "\r\n";
      headers += "X-EA-Signature: " + signature + "\r\n";
   }

   uchar  result[];
   string resultHeaders = "";
   ResetLastError();
   int httpCode = WebRequest("POST", EA_VERIFY_URL, headers, 10000, postData, result, resultHeaders);

   if(httpCode == -1)
   {
      int err = GetLastError();
      PrintFormat("[TNT] WebRequest failed (err=%d). Ensure %s is in MT5 WebRequest allowlist.", err, EA_VERIFY_URL);
      return -1;
   }

   if(ArraySize(result) > 0)
      responseBody = CharArrayToString(result, 0, WHOLE_ARRAY, CP_UTF8);

   return httpCode;
}

void ScheduleNextVerify(const int baseSeconds = EA_HEARTBEAT_SEC)
{
   int jitter = (int)(MathRand() % (EA_JITTER_MAX_SEC + 1));
   g_nextVerifyAt = TimeGMT() + baseSeconds + jitter;
}

// Per-terminal dedup key: tránh 10 chart gắn cùng 1 EA trên 1 MT5 ping trùng nhau
bool ShouldSkipByTerminalDedup(const bool isInitialCheck)
{
   if(isInitialCheck)
      return false;

   string gvKey = StringFormat("TNT_VERIFY_LAST_%I64d_%s", AccountInfoInteger(ACCOUNT_LOGIN), EA_PRODUCT_SLUG);
   if(GlobalVariableCheck(gvKey))
   {
      datetime lastAt = (datetime)GlobalVariableGet(gvKey);
      if((TimeGMT() - lastAt) < EA_TERMINAL_DEDUP_SEC)
         return true;
   }
   return false;
}

void MarkTerminalVerifySuccess()
{
   string gvKey = StringFormat("TNT_VERIFY_LAST_%I64d_%s", AccountInfoInteger(ACCOUNT_LOGIN), EA_PRODUCT_SLUG);
   GlobalVariableSet(gvKey, (double)TimeGMT());
}

// Trong OnInit():
// 1. MathSrand((uint)(GetTickCount64() ^ ChartID() ^ AccountInfoInteger(ACCOUNT_LOGIN)));
// 2. (Dev build) Kiểm tra SelfTestEaTelemetryHmac() == true.
// 3. Nếu AccountInfoInteger(ACCOUNT_LOGIN) > 0 -> gọi VerifyLicense(true), thành công thì MarkTerminalVerifySuccess() + ScheduleNextVerify().
// 4. Đặt EventSetTimer(30) hoặc EventSetTimer(60); trong OnTimer() kiểm tra if (TimeGMT() >= g_nextVerifyAt && !ShouldSkipByTerminalDedup(false)) VerifyLicense(false).
```

---

## 7. Checklist nghiệm thu chéo (EA <-> Web Admin)

Sau khi tích hợp Option B+ vào cả 4 EA, nghiệm thu đủ **6 điểm** sau trước khi release `.ex5`:

1. **HMAC Self-Test nội bộ (Unit Check):**
   - Hàm `SelfTestEaTelemetryHmac()` trong MQL5 pass cả Vector 1 (<= 64B key) và Vector 2 (> 64B key) — khớp 100% với Node `crypto.createHmac("sha256", ...)`.
   - Đã kiểm tra không có `InpLicenseKey` / `X-License-Key` / `X-API-Key` / `X-Sync-Key` trong EA, và `TNT_TelemetrySecret.mqh` nằm trong `.gitignore`.
2. **Xác nhận Signed Telemetry Live (`"telemetrySigned": true`):**
   - Chạy EA trên tài khoản MT5 đã được duyệt -> nhận HTTP `200`, `"valid": true`, `"code": "LICENSE_VALID"`, và **`"telemetrySigned": true`**.
   - Payload gửi lên đủ 11 trường chuẩn (`accountNumber`, `broker`, `server`, `accountTradeMode`, `productSlug`, `eaName`, `eaVersion`, `platform`, `balance`, `equity`, `currency`).
3. **Kiểm tra Presence + Balance/Equity khi KHÔNG có Cloud Sync hoạt động (> 24h):**
   - Trên `/admin/trading-systems` và `/admin/users/[id]`: chấm xanh **Online** sáng ngay, đúng badge 1 trong 4 EA (`goldscalperninja`, `trade-manager`, `shadow-matrix`, `snr-system`) và đúng `eaVersion`.
   - Trên DB `TradingAccount`: `balance`, `equity`, `currency` (đã chuẩn hóa & khóa Cent) được cập nhật đúng từ EA; status `PENDING`/`DISCONNECTED` tự chuyển sang `CONNECTED`; có bản ghi `TradingAccountCapitalSnapshot` mỗi giờ.
4. **Kiểm tra quyền ưu tiên MT5 Cloud Sync (24h Authority):**
   - Trên tài khoản đang có MT5 Cloud Sync thành công trong 24h gần nhất: gọi signed verify -> `lastHeartbeat` và `eaVersion` vẫn cập nhật, nhưng `balance` / `equity` / `currency` từ Cloud Sync **không bị ghi đè**.
5. **Kiểm tra Graceful Fallback (Backward Compatibility):**
   - Gửi request thiếu `X-EA-Signature`, sai chữ ký, hoặc `X-EA-Timestamp` lệch > 300s -> server vẫn trả HTTP `200`, `"valid": true`, **`"telemetrySigned": false`**, vẫn cập nhật Online/Presence, và **bỏ qua** ghi `balance`/`equity`/`currency`.
6. **Kiểm tra chặn bảo mật & toàn vẹn dữ liệu:**
   - Đưa EA lên account chưa duyệt -> `403 ACCOUNT_NOT_AUTHORIZED` -> EA khóa đúng.
   - Account chỉ duyệt Demo (`SYSTEM_DEMO_AUTO` hoặc Demo account) gắn lên server Real -> `403 DEMO_ONLY_LICENSE` -> EA khóa đúng.
   - Tài khoản đang `SUSPENDED` / `REJECTED` không bị promote lên `CONNECTED`; payload Demo không làm thay đổi bản ghi tài khoản `REAL`.
