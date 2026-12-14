# Đặc tả Kỹ thuật: 7-Day Free Trial & Active Trader Retention Policy (VIP/Pro)

> **Tài liệu đặc tả nghiệp vụ & kiến trúc cho TheNextTrade**
> **Phiên bản:** 2.0.0 | **Ngày cập nhật:** 14/12/2026
> **Trạng thái:** Tài liệu đối chiếu với implementation hiện tại; kết quả kiểm thử được ghi riêng, không dùng trạng thái “100%” cố định.

---

## 0. Thay đổi so với bản v1.0 (tóm tắt cho review)

| Mục | v1.0 | Hiện tại (v1.8.0) |
|---|---|---|
| Xác minh vốn $200 | Không có cơ chế (chỉ mô tả "nạp tại sàn") | **Xác minh bằng Trade Manager EA** báo balance thật — xem §4 |
| Mô hình trạng thái | 1 lớp, gán thẳng vào `ProStatus` (Trial/Active/PausedFree không tồn tại trong DB) | **2 lớp**: Entitlement (DB có sẵn) + Activity Policy (tính suy diễn, không migrate enum) — §5 |
| File tham chiếu | `AccountProStatusWidget.tsx` (không tồn tại); sửa ngưỡng `ib-snapshot` (làm lệch báo cáo lịch sử) | Trỏ đúng component có sẵn; policy **tự tính riêng**, không đổi ngưỡng snapshot — §7 |
| Luật "auto-restore" | Mơ hồ ("sync lệnh mới đạt chuẩn") | **Restore = đủ ≥ 2.0 lots rolling 30 ngày lại** (không phải "có 1 lệnh mới") — §5.3 |
| Nguồn volume tính chuẩn | Không nói rõ | Lệnh **thật đã xác minh** từ account sàn đối tác (`EA_SYNC`/`EA_HISTORY`/`SUPPORT_SYNC`/`CLOUD_WORKER`). Lệnh tự bấm tay trên MT5 vẫn tính; lệnh tự gõ trên web (`MANUAL`) không tính — §3, §7.6, §7.7 |
| User cũ | Không đề cập | Không cần grandfather (chưa ra production) — §10 |
| Chống lạm dụng trial / chi phí AI | Không có | §8 |
| Vận hành (cron, override, kill-switch, email) | Không có | §9, §11 |
| Kế hoạch test | Đánh `[x]` khi chưa implement | Để `[ ]` cho tới khi code xong — §12 |
| Grandfather | Miễn trừ policy (cờ exempt) cho user cũ | **Bỏ** — chưa ra production, coi là VIP mới toàn hệ thống — §10 |
| Xác minh vốn $200 | (v1.3) từng yêu cầu mức vốn cao hơn, không còn áp dụng | **Chỉ lúc CẤP lần đầu + kiểm tra lại định kỳ; keeper thật = 2.0 lots/30 ngày** — §3, §4 |
| User không dùng EA | Chỉ duyệt thủ công `VipRequest` | **Thêm kênh Support-Sync (concierge)**: ticket + pass Investor, sync thứ 7 hằng tuần — §7.7 |
| Sàn đối tác | Ghi "Exness/Vantage/XM/IC" | **Exness, Vantage, VT Markets, Ultima Markets** (đúng code; Exness Real thuộc IB tự động xác minh & duyệt qua Exness Partner API) — §7.6 |
| Tách biệt 3 Tier (Free / Trial / Partner IB Pro) | Trial từng ghi nhầm "không giới hạn tài khoản / mở toàn bộ Pro" | **Free & 7-Day Trial đều giữ giới hạn 3 tài khoản MT5** (tối đa 3 Demo tự duyệt test EA) và cho tải miễn phí **Trade Manager EA** (`product.isFree = true`); Trial chỉ mở Pro Intelligence & AI + AI Pro 50 req/ngày. **Chỉ Verified Partner IB Pro** (`hasVerifiedPartnerPro()` / `isVerifiedPro`) mới mở Unlimited Live accounts, Live EA `.ex5`, VIP Telegram, Loyalty USDT — §3, §6 |
| Bảo vệ Entitlement hết hạn/thu hồi | Chỉ chặn `REVOKED` rơi về `TRIAL` | `getAccountProAccess()` & `getUserProAccess()` chặn **cả `REVOKED` lẫn `EXPIRED`** không rơi về `TRIAL` trong 7 ngày đầu — §5.1, §7.1 |
| Tài khoản Cent (USC) | Không đề cập | **Phát hiện & Chuẩn hóa USD**: balance USC chia 100 — §4.2, §8 |
| Trạng thái triển khai | Chờ duyệt | Code chính đã có; hosting production chạy trên **VPS + Coolify (`https://thenexttrade.app`)** (không phải Vercel); test/verification là nguồn xác nhận cuối cùng — §9, §12, §14 |

---

## 1. Bối Cảnh & Lợi Ích Kinh Doanh

### 1.1 Vấn đề thực tế

TheNextTrade vận hành theo mô hình **Introducing Broker (IB)** hợp tác với 4 sàn đối tác được cấp phép (**Exness, Vantage, VT Markets, Ultima Markets**). Người dùng không trả phí đăng ký/khóa học.

Nếu chỉ nạp $200 một lần là được VIP **vĩnh viễn** thì gặp các rủi ro:

- **Nạp ảo / giữ chỗ**: nạp $200 rồi rút ra ngay, hoặc để tài khoản ngủ đông không giao dịch.
- **Thâm hụt chi phí**: hệ thống vẫn gánh chi phí server + AI Coach (Claude/Gemini/OpenRouter) + EA License cho tài khoản không tạo hoa hồng spread/lot nào.

### 1.2 Giải pháp

1. **7-Day Free Trial** (không cần thẻ tín dụng): giữ nguyên **giới hạn 3 tài khoản MT5** (tối đa 3 Demo tự duyệt test EA) và cho tải miễn phí **Trade Manager EA** (`product.isFree = true`), đồng thời mở nhóm **Pro Intelligence & AI tools** (`EdgeLeakDetector`, `RuleViolationTracker`, `AiCoachCard`, `CognitiveBiasProfiler`, `AutoWeeklyPlan`) + AI Gateway Pro quota (50 req/ngày) trong 7 ngày để trải nghiệm trước khi cam kết. Trial **không** mở Unlimited Live accounts, Live EA `.ex5` licenses, VIP Telegram hay Loyalty USDT.
2. **Active Trader Retention Policy (Verified Partner IB Pro)**: mở khóa toàn bộ quyền VIP (Unlimited Live accounts — Demo vẫn tối đa 3 active — cùng Live EA `.ex5` licenses, VIP Telegram, Loyalty USDT và toàn bộ Pro Intelligence & AI) và giữ miễn phí chừng nào tài khoản **thật, có vốn ($200+ REAL), và giao dịch chủ động** (≥ 2.0 lots/30 ngày sau 30 ngày starter grace). Ngừng giao dịch thì hạ tạm về Free cho tới khi giao dịch trở lại.

> ⚠️ Mục tiêu cốt lõi: **lọc người dùng không tạo doanh thu IB** trước khi họ tiêu tốn chi phí AI. Doanh thu IB chỉ phát sinh khi tài khoản mở **qua link IB của mình** và giao dịch **thật** — mọi chính sách phải bám theo 2 điều kiện này.

---

## 2. Đơn vị Kinh Tế (Unit Economics)

| Chỉ số | Giải thích | Ước lượng |
|---|---|---|
| Doanh thu IB / user / tháng | Chỉ tính khi ≥ 2.0 lots và tài khoản thuộc IB code của mình | ~$8–16 / user / tháng |
| Chi phí AI + server / user / tháng | Quota Pro tối đa 50 req/ngày (§6), nhưng dùng thực tế trung bình thấp hơn nhiều | ~$0.5–1 / user / tháng |
| Biên gộp (khi đạt chuẩn) | — | **Lãi ròng cao (ước 80–90%)** |
| Độ khó thật với trader | 2.0 lots/tháng ≈ 0.1 lot/ngày ≈ 2 lệnh 0.05/ngày | Tự nhiên, không khó |

**Cảnh báo doanh thu (bắt buộc đọc):**
- Con số $8–16/user/tháng **chỉ đúng khi tài khoản đó mở qua link affiliate + IB code của mình**. Người dùng mở sàn khác / gắn IB khác / không qua link → giao dịch 2.0 lots nhưng **phía mình $0** trong khi vẫn gánh chi phí AI.
- Doanh thu IB không tuyến tính và có thể bị clawback tùy điều khoản từng sàn (active-client tối thiểu…).
- ⇒ Cần theo dõi trong admin chỉ số **"tỷ lệ active-ngoài-IB"** và **không tính volume từ tài khoản không thuộc broker/IB hợp lệ** vào chuẩn duy trì VIP (xem §7.6, §9).

---

## 3. Thông Số Vận Hành Chuẩn (Official Parameters)

```
1. Free Tier       : tối đa 3 tài khoản MT5 kết nối (gồm tối đa 3 tài khoản Demo active tự
                     duyệt để test EA); tải miễn phí Trade Manager EA (product.isFree = true);
                     đủ 18 công cụ, Dashboard/Journal/Analytics/Calendar/Strategies/Academy/
                     Leaderboard/Replay; AI Gateway Free quota (10 req/ngày).
2. Free Trial      : 7 ngày tính từ User.createdAt (cùng giới hạn 3 tài khoản MT5, không
                     mở Unlimited Live, Live EA .ex5, VIP Telegram hay Loyalty USDT). Mở
                     Pro Intelligence & AI + AI Gateway Pro quota (50 req/ngày). Bị chặn nếu
                     user đã có entitlement REVOKED hoặc EXPIRED.
3. Vốn (cấp lần đầu) : tài khoản REAL + EA báo balance ≥ $200 + account đã qua trust gate
                       (Exness Partner API tự động duyệt Exness Real thuộc IB, hoặc Admin/IB
                       xác minh / EALicense APPROVED) → funding VERIFIED. Có 30-day starter grace
                       (ONBOARDING_GRACE_DAYS = 30). KHÔNG đòi balance ≥ $200 liên tục giữa kỳ
                       (user có thể SL) — chỉ kiểm tra lại định kỳ (30 ngày) + grace 7 ngày (xem §4)
4. Volume duy trì  : ≥ 2.0 Lots / rolling 30 ngày trên account sàn đối tác (sau 30-day starter grace)
5. Ngưỡng nhắc     : 7 ngày liên tiếp không phát sinh lệnh mới (EA/Support-sync) → Policy WARNED
6. Ân hạn          : từ ngày 8 → ngày 14 không trade             → Policy WARNED (vẫn Pro)
7. Tạm khóa Pro    : > 14 ngày không trade HOẶC < 2.0 lots/30 ngày HOẶC funding hết hạn
                      (hết grace vẫn < $200) → Policy PAUSED (về Free)
8. Mở lại          : tự động khi đủ lại ≥ 2.0 lots/30 ngày; funding tự hồi khi balance ≥ $200
                      (xem §5.3)
9. Nguồn volume    : CHỈ lệnh THẬT từ account sàn đối tác (syncSource ∈ {EA_SYNC,
                     EA_HISTORY, SUPPORT_SYNC, CLOUD_WORKER}, xem §7.7). Gồm: lệnh EA bắt (kể cả lệnh user
                     tự bấm tay trên MT5 — lệnh thật) + lệnh Support-sync (Support xác minh
                     bằng pass Investor) + lệnh MT5 Cloud Sync (`mt5-cloud-sync` giả lập app MT5 Android, ghi mã `CLOUD_WORKER`).
                     KHÔNG tính lệnh tự gõ khống trên web (MANUAL)
10. Sàn đối tác chuẩn: Exness, Vantage, VT Markets, Ultima Markets — nguồn chuẩn là cờ
                     EABroker.isVipEligible trong DB, không hardcode (xem §7.6). Tài khoản
                     Exness Real thuộc Partner IB tự động xác minh & duyệt qua Exness Partner API.
```

---

## 4. Xác minh Vốn bằng Trade Manager EA (giải pháp cho vấn đề "broker không có API")

### 4.1 Kết luận khả thi

**Khả thi — và hiện trạng đã làm được hơn nửa đường.**

- Trade Manager EA chạy trong terminal MT5 của user nên đọc được **balance/equity thật** của chính tài khoản login qua `AccountInfoDouble(ACCOUNT_BALANCE)` / `ACCOUNT_EQUITY`.
- Code hiện tại **đã** làm việc này: EA gửi `balance` + `equity` trong mỗi nhịp heartbeat; server lưu vào `TradingAccount.balance` / `.equity` tại `src/app/api/ea/heartbeat/route.ts`.
- Vì vậy "biết user có balance bao nhiêu" **không cần broker API** — nó đã chạy mỗi khi MT5 + EA online.

### 4.2 Việc cần làm thêm để biến "balance" thành "đã nạp ≥ $200"

| # | Việc | Loại | Chi tiết |
|---|---|---|---|
| 1 | Phân biệt tài khoản **REAL vs DEMO/CONTEST/EVALUATION/TRIAL** | EA + Backend | EA gửi `accountTradeMode` đọc từ `AccountInfoInteger(ACCOUNT_TRADE_MODE)` (REAL/CONTEST/DEMO). Backend dùng helper chung `isNonLiveTradingPayload()`/`isLiveTradingPayload()`: bất kỳ marker Demo/Contest/Evaluation/Trial trong payload đều thắng cờ REAL, và account non-live đã lưu không thể bị nâng thành REAL. **Chỉ REAL được tính** funding/capital. |
| 2 | Chống lách bằng **Tài khoản Cent (USC)** | Backend (`pro-access.ts` & `heartbeat`) | Phát hiện tài khoản Cent (`currency === "USC"` hoặc server chứa "cent"). Chuẩn hóa balance về USD thật (`normalizeUsdBalance = balance / 100`). Ví dụ: 300 USC = $3 USD $\rightarrow$ KHÔNG đủ điều kiện VIP $200. |
| 3 | Cấp funding **1 lần lúc đầu** (User chốt 02/09/2026) | Backend (heartbeat route) | REAL + balance đã chuẩn hóa ≥ $200 + **trust gate** (`ibAttribution = VERIFIED/CONFIRMED` hoặc `EALicense` APPROVED khớp đúng user/account/broker, broker VIP-eligible) → ghi `fundingVerifiedAt` + `fundingAmount` (additive, xem §7.3), idempotent. Heartbeat tự khai **không thể** tự xác lập funding hoặc ghi đè broker/server/account type đã lưu. **KHÔNG clear khi balance tụt giữa kỳ** — SL là bình thường; case "nạp rồi rút" do recheck (#4) xử lý. |
| 4 | **Recheck vốn định kỳ** (cron ngày) | Backend | Mỗi account funded, sau `FUNDING_RECHECK_DAYS` (mặc định **30 ngày**) kể từ lần verify gần nhất → so balance hiện tại: ≥ $200 → cập nhật `fundingLastVerifiedAt`; < $200 → **grace 7 ngày** (`fundingGraceUntil`) + **in-app notification** (`src/lib/services/vip-policy.service.ts:145-155`). Email nhắc nạp là **future work**, chưa implement; hết grace vẫn < $200 → `fundingInfo.expired = true` và `policyState = PAUSED`. Balance về ≥ $200 trên account **đã trusted** → funding tự hồi qua heartbeat. |
| 5 | (v2, tùy chọn — KHÔNG chặn v1) Đọc lịch sử **nạp/rút** | EA + Backend | EA hiện chỉ đồng bộ deal khớp lệnh (IN/OUT/INOUT) và **chưa** xử lý `DEAL_TYPE_BALANCE`. Nếu sau này muốn phân biệt chính xác "SL tự nhiên" vs "rút tiền" thì mở rộng quét deposit/withdraw để tính nạp ròng. Recheck định kỳ (#4) + grace đã đủ chặn case rút sạch cho bản đầu. |

### 4.3 Giới hạn & chấp nhận được

- EA chỉ báo khi MT5 **đang mở**. Đây là hành vi chấp nhận được: để kích hoạt/giữ VIP user phải chạy EA — đúng vòng lặp sản phẩm muốn khuyến khích.
- Người **chỉ log tay trên web** (Manual Journal) không có bằng chứng vốn → không đạt Active VIP qua đường EA. Họ có 2 lối: (a) cài EA để sync, hoặc (b) **kênh Support-Sync (concierge)** — mở ticket, cung cấp pass Investor, Support kiểm tra + sync positions định kỳ (xem §7.7). Owner duyệt thủ công qua `VipRequest` vẫn là phương án dự phòng cuối.
- Thư viện MQL5 đang để trong **`public/Include/GSN_EA_Telemetry.mqh`** (bản standalone lịch sử `public/downloads/TheNextTrade_TradeSync.mq5` đã bị xóa). Việc phân phối bản **.ex5 đã ký** và không phát tán source là **kế hoạch, chưa implement** — hiện `public/downloads` không có file `.ex5`. Server đối chiếu chéo (broker hợp lệ, heartbeat ổn định, volume khớp tài khoản thật) vẫn là lớp phòng thủ hiện có.
- **Demo/contest/evaluation/trial được phép chạy EA để đánh giá sản phẩm (tối đa 3 tài khoản Demo active mỗi user, tự động duyệt test EA trên UI & API).** Đây là bypass có chủ đích, nhưng các account này luôn bị loại khỏi funding, VIP rolling volume, capital, eligible volume và commission metrics.
- **Trade Manager EA** (`product.isFree = true`) được phép tải miễn phí cho mọi tier qua UI (`SystemsList`, `/dashboard/trading-systems/[slug]`) và API (`/api/user/downloads/[productId]`), trong khi Live EA `.ex5` licenses (`GoldScalperNinja EA`, `GSN Shadow Matrix`, `GSN SNR System`) yêu cầu Verified Partner IB Pro (`EALicense` APPROVED).

---

## 5. Vòng Đời Trạng Thái — Mô hình 2 lớp

> **Lý do 2 lớp:** DB hiện chỉ có `ProStatus { NONE | GRACE | ACTIVE | EXPIRED | REVOKED }` (`prisma/schema.prisma`). Gán "Trial/PausedFree" vào enum này = migration + chạm hàng loạt switch (widget, admin monitor…). Thay vào đó: **Entitlement** giữ nghĩa hiện có (đã từng đủ điều kiện chưa), còn trạng thái **chính sách hoạt động** được **suy diễn** từ dữ liệu có sẵn — không cần migrate enum, mở lại 0s theo thiết kế.

### 5.1 Lớp 1 — Entitlement (DB, giữ nguyên nghĩa)

| Giá trị | Nghĩa | Được cấp khi |
|---|---|---|
| `ACTIVE` | Đủ điều kiện VIP | Vốn REAL ≥ $200 (EA) **hoặc** owner duyệt thủ công (`MANUAL_ADMIN`). Duy trì nhờ chính sách §5.2. |
| `GRACE` | Đang trong thủ tục xác minh (nghĩa cũ) | Khi xét duyệt tạm cấp — **giữ nguyên hành vi hiện tại, không đổi nghĩa**. |
| `EXPIRED` / `REVOKED` | Hết hạn / bị thu hồi | Như hiện tại. |
| `NONE` | Chưa từng đủ điều kiện | Mặc định. |

> Không thêm `TRIAL` hay `PAUSED` vào enum. Trial & policy là tầng suy diễn.

> **Quy tắc entitlement chưa liên kết:** dòng `ProEntitlement` có `tradingAccountId = null` nhưng vẫn có `accountNumber` + `broker` không phải quyền toàn cục. Nó chỉ được ghép với đúng `TradingAccount` tương ứng. Chỉ entitlement có `accountNumber = null` và `broker = null`, hoặc source `MANUAL_ADMIN`, mới được coi là quyền user-level toàn cục.

### 5.2 Lớp 2 — Activity Policy (suy diễn, không lưu)

Với mỗi account đang `ACTIVE`, tính từ dữ liệu giao dịch EA:

```
daysSinceLastTrade = Số ngày giao dịch (Trading Days, bỏ qua Thứ 7 & CN) trôi qua từ exitDate gần nhất (lệnh EA_SYNC/EA_HISTORY/SUPPORT_SYNC/CLOUD_WORKER, CLOSED)
rolling30dLots     = Σ lotSize lệnh EA đóng trong 30 ngày gần nhất

policyState (theo thứ tự ưu tiên):
(source = MANUAL_ADMIN)                                          → ACTIVE  (owner override, metrics vẫn không được thổi phồng)
    broker không eligible
      HOẶC fundingExpired
      HOẶC rolling30dLots < 2.0
      HOẶC chưa có verified closed trade
      HOẶC daysSinceLastTrade > 14 trading days                    → PAUSED  (effective Pro = false)
    funding đang trong grace
      HOẶC daysSinceLastTrade > 7 trading days                     → WARNED  (vẫn Pro, hiện cảnh báo)
    ngược lại                                                       → ACTIVE  (xanh)
```

> 💡 **Quy tắc Trading Days (Loại trừ T7 & CN — User chốt 02/09/2026):** Thị trường Forex đóng cửa vào cuối tuần, vì vậy hệ thống đếm số ngày không hoạt động chỉ tính các ngày trong tuần (Thứ Hai đến Thứ Sáu, Mon-Fri UTC). Thứ Bảy và Chủ Nhật không bị tính vào số ngày inactivity, đảm bảo trader không bị cảnh báo hay khóa tài khoản vô lý vào cuối tuần khi sàn đang đóng cửa.

> **Nguồn volume cho `daysSinceLastTrade` / `rolling30dLots`:** chỉ lệnh **thật đã xác minh** từ account sàn đối tác — `syncSource ∈ {EA_SYNC, EA_HISTORY, SUPPORT_SYNC, CLOUD_WORKER}`. `SUPPORT_SYNC` là Support sync bằng pass Investor (xem §7.7); `CLOUD_WORKER` là mã nguồn ghi bởi module `mt5-cloud-sync` (giả lập ứng dụng MT5 Android trực tiếp trên server không cần VPS Windows, đăng nhập bằng credential MT5 đã mã hóa). Lệnh user **tự bấm tay trên MT5** vẫn được EA/Cloud Sync bắt và tính (lệnh thật, sinh hoa hồng IB); lệnh **tự gõ trên web journal** (`MANUAL`) không tính (khai khống được).

- **`pro-access.ts`** là nơi duy nhất tính `effective isPro` và tách biệt quyền Verified Partner IB Pro:
  - `isPro_effective = entitlement.status ∈ {ACTIVE, GRACE} AND (source = MANUAL_ADMIN OR policyState ≠ PAUSED)`, kèm trả về `trialInfo` (khi user trong 7 ngày đầu, chưa có entitlement và **không** có `REVOKED` hoặc `EXPIRED`) và `activityInfo` (daysSinceLastTrade, rolling30dLots). `MANUAL_ADMIN` là quyền override của owner; volume/funding metrics vẫn được tính trung thực và không tự tăng chỉ vì override.
  - `hasVerifiedPartnerPro(proAccess)` trả `true` **chỉ khi** `proAccess.isPro && proAccess.status !== "TRIAL" && !proAccess.trialInfo?.isTrial` (tương ứng `isVerifiedPro` trong `ProProvider.tsx` ở client) để phân tách dứt khoát giữa 7-Day Trial và Verified Partner IB Pro.
- **Mọi feature gate** (quota AI, ProGate, route check, account cap) đọc qua `getAccountProAccess` / `getUserProAccess` / `hasVerifiedPartnerPro` → tự khớp policy mà không cần sửa từng nơi. Riêng `RuleViolationTracker` (`src/actions/rule-violations.ts`) dùng `getAccountProAccess(user.id, account.id)` để Trial ngày 1–7 chạy đúng và khóa từ ngày 8.
- **Funding** (cờ suy diễn riêng, §4): `funded = true` từ lúc được cấp lần đầu (REAL + balance ≥ $200) và duy trì qua **recheck định kỳ**; hết grace chưa nạp lại → `fundingInfo.expired = true` → cũng kéo `policyState = PAUSED`. **Giữa 2 lần recheck, chỉ volume quyết định** — balance tụt dưới $200 do SL không phạt.

### 5.3 Mở lại 0s (restore)

`policyState` tính lại **mỗi lần đọc** từ dữ liệu mới nhất → khi EA sync một lệnh đóng mới, lần đọc kế tiếp tự thấy `rolling30dLots ≥ 2.0` và `daysSinceLastTrade = 0` → Pro quay lại **tức thì, không cần job riêng**. Funding cũng vậy: khi một account **đã trusted** heartbeat báo `balance ≥ $200` trở lại thì `funded = true` ngay — account đang đủ volume quay lại ACTIVE ở lần đọc kế tiếp.

> ⚠️ **Luật restore phải là "đủ lại ≥ 2.0 lots/30 ngày"**, không phải "có 1 lệnh mới". Nếu chỉ cần 1 lệnh thì chu kỳ lách: trade 2.0 lots 1 lần → hết hạn vì 14 ngày im → sync 0.1 lot → mở lại → lặp, không đạt mục tiêu doanh thu.

### 5.4 Sơ đồ trạng thái

```mermaid
stateDiagram-v2
    [*] --> Trial: Đăng ký mới (7 ngày, mở Pro Intelligence & AI, tối đa 3 tài khoản)

    state Trial {
        [*] --> TrialActive
        TrialActive --> TrialExpiring: Ngày 6-7 (gửi nudge)
    }

    Trial --> Free: Hết 7 ngày & chưa có vốn REAL ≥ $200
    Trial --> ActiveVIP: Vốn REAL ≥ $200 (EA/Support-sync) + rolling 30d ≥ 2.0 lots

    state Free {
        [*] --> BasicJournal: Nhật ký + AI 10/ngày
    }
    Free --> ActiveVIP: Vốn REAL ≥ $200 (EA/Support-sync) + đủ volume

    state ActiveVIP {
        [*] --> Green: giao dịch đều (≤ 7 ngày)
        Green --> Warned: > 7 ngày không có lệnh mới
        Warned --> Green: có lệnh mới & đủ volume
        Warned --> Paused: > 14 ngày không trade HOẶC < 2.0 lots/30d HOẶC funding hết hạn
        Green --> Paused: < 2.0 lots/30d
    }
    Paused --> ActiveVIP: đủ lại ≥ 2.0 lots/30d HOẶC nạp lại vốn ≥ $200 — tự động
```

> Lưu ý: `Warned`/`Paused` là trạng thái **suy diễn** (không ghi vào `ProStatus`). Cron không tự chuyển `ACTIVE → EXPIRED` chỉ vì policy đang PAUSED; nó chỉ recheck funding và tạo notification. Ngoại lệ duy nhất là entitlement `GRACE` đã quá `expiresAt` được tự động chuyển thành `EXPIRED` khi đọc.

---

## 6. Feature Matrix

| Phân hệ | Free | Trial (7 ngày) | Verified Partner IB Pro (`isVerifiedPro = true`) |
|---|---|---|---|
| Tài khoản MT5 kết nối | ⚠️ Tối đa **3 tài khoản** (gồm tối đa 3 Demo tự duyệt) | ⚠️ **Cùng giới hạn tối đa 3 tài khoản** (gồm tối đa 3 Demo tự duyệt) | ✅ **Unlimited Live accounts** (Demo vẫn tối đa 3 active) |
| Trade Manager EA (`product.isFree = true`) | ✅ Tải miễn phí (`SystemsList`, `/dashboard/trading-systems/[slug]`, `/api/user/downloads/[productId]`) | ✅ Tải miễn phí | ✅ Tải miễn phí |
| Live EA `.ex5` Licenses (`GoldScalperNinja EA`, `GSN Shadow Matrix`, `GSN SNR System`) | 🔒 Khóa (chỉ test Demo trong quota 3 Demo) | 🔒 Khóa | ✅ Mở khóa qua Partner IB |
| Pro Intelligence & AI (`EdgeLeakDetector`, `RuleViolationTracker`, `AiCoachCard`, `CognitiveBiasProfiler`, `AutoWeeklyPlan`) | 🔒 Khóa | ✅ Mở khóa (Ngày 1–7; khóa từ Ngày 8; cache 24h của `AiCoachCard` bị xóa khi `!isPro`) | ✅ Mở khóa |
| AI Gateway Quota | 10 req/ngày (Free) | ✅ **50 req/ngày** (Pro quota) | ✅ **50 req/ngày** (Pro quota) |
| VIP Telegram & Loyalty USDT Rewards | 🔒 Khóa | 🔒 Khóa | ✅ Mở khóa |
| 18 Trading Tools & Core Workspace (Dashboard, Journal, Analytics, Calendar, Strategies, Academy, Leaderboard, Replay) | ✅ Đầy đủ miễn phí | ✅ Đầy đủ miễn phí | ✅ Đầy đủ miễn phí |

**Quyết định phạm vi:**

- **Tách biệt Trial vs Verified Partner IB Pro:** Trial chỉ mở lớp **Pro Intelligence & AI** + AI Gateway Pro quota (50 req/ngày) trong giới hạn **3 tài khoản MT5**. Unlimited Live accounts, Live EA `.ex5` licenses, VIP Telegram và Loyalty USDT chỉ mở khi `hasVerifiedPartnerPro()` / `isVerifiedPro = true`.
- **Không có quota AI riêng cho Trial.** Trial dùng quota Pro hiện hành của AI Gateway (50 req/ngày); sau Trial, user không đủ điều kiện VIP sẽ áp quota Free (10 req/ngày). Cấu hình quota không tham gia quyết định `isPro`, `status` hay `policyState`.
- Khi rà soát gate (AI Coach, Rule Violation Tracker, Cognitive Bias Profiler, Auto Weekly Plan, Edge Leak Detector, Playbook, Academy…), phải bảo đảm: (a) Trial mở đúng phạm vi Pro Intelligence & AI trong ngày 1–7 và khóa ở ngày 8, (b) user đã `REVOKED` hoặc `EXPIRED` không được rơi về `TRIAL` trong 7 ngày đầu, (c) policy `PAUSED` khóa đúng tính năng Pro, (d) **EA sync / journal / dữ liệu khớp lệnh KHÔNG bị khóa** khi PAUSED vì đây là dữ liệu đầu vào.

---

## 7. Thay Đổi Kỹ Thuật (file thật — đối chiếu codebase)

### 7.1 Backend — truy cập & chính sách

1. **[src/lib/pro-access.ts](src/lib/pro-access.ts)**
   - Thêm tính **Trial**: trong 7 ngày từ `User.createdAt` và user **chưa có entitlement** (và **chặn cả `REVOKED` lẫn `EXPIRED`** không fallback về `TRIAL`) → trả `status: "TRIAL"` (tầng API/UI), `trialInfo { daysRemaining, trialEndsAt }`, đồng thời `isPro = true`.
   - Export `hasVerifiedPartnerPro(proAccess)` trả `true` chỉ khi `isPro && status !== "TRIAL" && !trialInfo?.isTrial`, dùng chung để mở quota >3 tài khoản Live.
   - Thêm **policy layer** §5.2: tính `daysSinceLastTrade` + `rolling30dLots` từ `JournalEntry` (`status: CLOSED`, `syncSource ∈ {EA_SYNC, EA_HISTORY, SUPPORT_SYNC, CLOUD_WORKER}`, `exitDate` trong window) + cờ `funded` (§4 recheck) + `ONBOARDING_GRACE_DAYS = 30`, đổi `effective isPro`.
   - Trả cấu trúc mở rộng: `trialInfo`, `activityInfo`, `funding { verified, lastVerifiedAt, graceUntil, balance }`.
2. **Quota tài khoản, Rule Violations, Download & Exness Auto-Approve**
   - **Quota 3 tài khoản & 3 Demo active**: enforce đồng nhất `!hasVerifiedPartnerPro(proAccess)` tại `createTradingAccount` (`src/actions/accounts.ts`), `addAndVerifyTradingAccount` (`src/actions/cloud-sync.ts`), và `POST /api/trading-accounts` (`src/app/api/trading-accounts/route.ts` — enforce cả giới hạn 3 tài khoản tổng và 3 Demo active, trả HTTP `403`).
   - **Rule Violation Tracker (`src/actions/rule-violations.ts`)**: dùng `getAccountProAccess(user.id, account.id)` để Trial ngày 1–7 chạy đúng và khóa từ ngày 8.
   - **Tải EA (`src/app/api/user/downloads/[productId]/route.ts`, `/api/trading-systems/[id]/download`)**: tôn trọng `product.isFree` để **Trade Manager EA** tải miễn phí cho mọi tier; Live EA `.ex5` khác yêu cầu Verified Partner IB / `EALicense` APPROVED.
   - **Exness Partner API Auto-Approval (`src/lib/ea/exness-auto-approve.server.ts`, `src/lib/ea/exness-partner-api.server.ts`)**: tài khoản Exness Real thuộc Partner IB tự động xác minh & duyệt `EALicense` / `ProEntitlement` ngay qua Exness Partner API.
   - **AI Gateway quota** — Free (10 req/ngày) / Pro (50 req/ngày) là cấu hình riêng của AI Gateway, không tham gia quyết định `isPro`.
3. **[src/lib/services/ib-snapshot.service.ts](src/lib/services/ib-snapshot.service.ts)** — **KHÔNG đổi ngưỡng** (giữ 30 lệnh / AT_RISK 14d / DORMANT 30d cho báo cáo). Policy tính riêng ở pro-access. Tránh làm lệch ý nghĩa dữ liệu lịch sử đã lưu.
4. **[src/app/api/ea/heartbeat/route.ts](src/app/api/ea/heartbeat/route.ts)** — nhận `accountTradeMode`; chỉ khi REAL + broker VIP-eligible + `balance ≥ 200` + **trust gate** (`ibAttribution = VERIFIED/CONFIRMED` hoặc `EALicense` APPROVED khớp user/account/broker) và **chưa có** funding → ghi `fundingVerifiedAt`/`fundingAmount` (**1 lần, idempotent**). Heartbeat tự khai không thể tự xác lập funding hoặc ghi đè identity fields đã lưu. **KHÔNG clear khi balance tụt giữa kỳ** (SL bình thường) — thu hồi funding chỉ do cron recheck (#5).
5. **MỚI — Activity policy cron** (`src/lib/services/vip-policy.service.ts` + route `/api/cron/vip-policy`, 1 lần/ngày): đối soát activity/funding và tạo notification khi cần. Cron **không** chuyển `ACTIVE → EXPIRED` chỉ vì `policyState = PAUSED`; gate real-time vẫn do `pro-access`. Ngoại lệ duy nhất là entitlement `GRACE` quá `expiresAt` được tự động chuyển thành `EXPIRED` khi đọc.

### 7.2 Trade Manager EA ([public/Include/GSN_EA_Telemetry.mqh](public/Include/GSN_EA_Telemetry.mqh))

- Gửi thêm `accountTradeMode` (`AccountInfoInteger(ACCOUNT_TRADE_MODE)`) trong heartbeat.
- (v2) Quét `DEAL_TYPE_BALANCE` trong lịch sử để báo tổng nạp ròng.
- **Planned, chưa implement:** phân phối `.ex5` đã ký và gỡ source `.mqh`/`.mq5` khỏi public. Hiện bản standalone `TheNextTrade_TradeSync.mq5` (historical) đã bị gỡ, thư viện nguồn nằm tại `public/Include/GSN_EA_Telemetry.mqh`.

### 7.3 Database (migration nhỏ, additive)

- Thêm cột vào `TradingAccount` (additive): `fundingVerifiedAt DateTime?`, `fundingAmount Float?`, `fundingLastVerifiedAt DateTime?`, `fundingGraceUntil DateTime?`.
- `JournalEntry.syncSource` là cột **String** (`@db.VarChar(20)`, `prisma/schema.prisma`) — KHÔNG phải enum → dùng được các giá trị **`SUPPORT_SYNC`** và **`CLOUD_WORKER`** mà **không cần migration**.
- (Không thêm enum `ProStatus`.) Lịch sử funding dùng `TradingAccountCapitalSnapshot`: writer **đã có** tại `src/lib/admin/ib/capital.server.ts:117-136`, được gọi từ `src/lib/ea/telemetry.server.ts:150-170`.
- Bảng `SupportSyncTicket` chỉ audit kênh concierge: userId, tradingAccountId, broker, accountNumber, status `PENDING/VERIFIED/FAILED`, requestedAt, scheduledFor (thứ 7), verifiedBy, note. **Ticket không chứa pass Investor**; credential Cloud Sync được lưu riêng tại `TradingAccountCredential` và mã hóa chuẩn AES-256-GCM (`keyVersion = "v1"`) ở §7.7.

### 7.4 Frontend (UI — dùng component có sẵn, copy tiếng Anh, icon lucide, KHÔNG emoji)

- **[src/components/pro/ProProvider.tsx](src/components/pro/ProProvider.tsx)** — expose thêm `isVerifiedPro` (`isPro && status !== "TRIAL" && !trialInfo?.isTrial`) cho toàn bộ UI client.
- **[src/components/dashboard/VipStatusWidget.tsx](src/components/dashboard/VipStatusWidget.tsx)** — component VIP thật (spec v1.0 ghi nhầm `AccountProStatusWidget.tsx` không tồn tại). Hiển thị:
  - Trial: `Partner Pro Trial` (`Xd left`) với mô tả `"Pro Intelligence & AI trial active"` và truyền `isPro={false}` vào `ProBenefitsModal` (vì Live EA `.ex5` & VIP Telegram chưa mở).
  - Active: giữ `VIP Active` (green/gold).
  - Policy WARNED: `Inactive 7d+ — trade to keep VIP` (orange).
  - Policy PAUSED: trả về trạng thái `Pro Paused` kèm lý do + hướng dẫn mở lại.
- **[src/components/dashboard/trading-systems/VipTabSummary.tsx](src/components/dashboard/trading-systems/VipTabSummary.tsx)** — chỉ hiện `"VIP Active"` khi `isVerifiedPro`; user đang Trial thấy thông báo màu amber `"7-Day Pro Trial Active"` giải thích Trial mở Pro Intelligence & AI còn Live EA `.ex5` và VIP Telegram yêu cầu tài khoản Partner IB đã xác minh.
- **[src/components/trading-accounts/AccountListClient.tsx](src/components/trading-accounts/AccountListClient.tsx)** — dùng `isVerifiedPro` cho `isFreeLimitReached` (mức 3 tài khoản) và `AccountQuotaStrip`; bảng so sánh Free vs Pro liệt kê `AI Weekly Coach` và `AI Cognitive Bias Profiler` (thay cho mục cũ không chính xác `"Discipline Radar / Risk Assessment"`).
- **[src/components/analytics/AiCoachCard.tsx](src/components/analytics/AiCoachCard.tsx)** — cache `localStorage` 24h được gate theo `!proLoading && isPro` và tự xóa state insight khi `!isPro` để user hết Trial không xem được cache cũ.
- **[src/components/dashboard/trading-systems/SystemsList.tsx](src/components/dashboard/trading-systems/SystemsList.tsx)** & `/dashboard/trading-systems/[slug]` — tôn trọng `product.isFree` để cho phép tải **Trade Manager EA** miễn phí.
- **[src/components/pro/ProGate.tsx](src/components/pro/ProGate.tsx)** + User Guide mới tại `/dashboard/guide` (interactive walkthroughs + tab `Sync & Plans`).
- **Dead code đã gỡ:** các module AI Chart Analysis cũ (`src/components/trading-systems/ai/*`, `src/actions/chart-analysis.ts`, `chart-analysis-prompt.ts`, `server-chart-capture.ts`) đã bị xóa khỏi repo.
- **[src/components/layout/PublicHeader.tsx](src/components/layout/PublicHeader.tsx)** & **UserMenu** — badge trạng thái nhỏ khi đăng nhập (trial/VIP/warning) bằng lucide, không emoji.
- (Tùy chọn) Widget tiến độ volume `1.4 / 2.0 Lots (70%)` — tách thành component mới nếu cần; không đè lên widget cũ.

### 7.5 Admin

- **[src/lib/admin/ib/ib-monitor*.ts](src/lib/admin/ib/ib-monitor.server-v2.ts)** + client: hiển thị thêm cột `Funding` (REAL + $200: VERIFIED / GRACE — đang cần top-up / EXPIRED / NONE) và `Policy` (ACTIVE/Warned/Paused) bên cạnh `vipStatus` hiện có — giúp owner thấy ai sắp bị hạ, ai đang PAUSED.
- **Manual override**: giữ quyền owner đặt `ACTIVE`/`EXPIRED` (`MANUAL_ADMIN`) và cờ miễn trừ policy chỉ cho **case đặc biệt do owner quyết** (không còn khái niệm grandfather — xem §10).
- **MỚI — Hàng đợi Support-sync (admin)**: danh sách ticket PENDING chờ batch thứ 7 (account, broker, thời điểm yêu cầu) + nút xác minh/đánh dấu hoàn tất (xem §7.7).

### 7.6 Nguồn volume & chống gian lận

- **Tính** (lệnh THẬT đã xác minh từ account sàn đối tác): `syncSource ∈ {EA_SYNC, EA_HISTORY, SUPPORT_SYNC, CLOUD_WORKER}` và account thuộc **sàn đối tác có IB**. Lệnh user **tự bấm tay trên MT5** vẫn được EA bắt → vẫn tính (lệnh thật, có hoa hồng IB). Lệnh **Support-sync** (Support xác minh bằng pass Investor) và **MT5 Cloud Sync** (`mt5-cloud-sync` giả lập app MT5 Android, lưu mã `CLOUD_WORKER`) → tính (xem §7.7).
- **Không tính**: lệnh tự gõ trên web journal (`syncSource = MANUAL` — tự khai, không kiểm chứng được), và account ở sàn **không có IB** với mình (giao dịch thật nhưng mình $0).
- **Sàn đối tác chuẩn (4 sàn): Exness, Vantage, VT Markets, Ultima Markets** — nguồn chuẩn là cờ `EABroker.isVipEligible` trong DB (admin thêm/bớt sàn tại đó), không hardcode danh sách. Tài khoản **Exness Real** dưới Partner IB được tự động xác minh & duyệt qua **Exness Partner API** (`src/lib/ea/exness-auto-approve.server.ts`).
- Cách lọc: `JournalEntry.syncSource` + `JournalEntry.accountId → TradingAccount.broker` → đối chiếu `EABroker.isVipEligible`.

### 7.7 Kênh MỚI — Support-Sync (concierge) cho user không tự chạy EA

> **User chốt 02/09/2026:** user **vừa dùng EA vừa dùng manual đều được**. User không tự cài/chạy EA → tạo ticket nhờ Support kiểm tra và sync tài khoản lên web (lịch thứ 7 hằng tuần); user chỉ cần cung cấp **pass Investor (chỉ đọc)**.

**Luồng user:**
1. `/dashboard/accounts` → chọn account sàn đối tác → nút **"Request account sync"** → tạo ticket.
2. Cung cấp **pass Investor** (chỉ đọc — không thể đặt lệnh/rút tiền) qua form bảo mật.
3. Hệ thống xếp lịch → batch **thứ 7 hằng tuần**; Support kiểm tra account REAL + vốn + lịch sử → sync các lệnh CLOSED mới lên web với `syncSource = SUPPORT_SYNC`.
4. Kết quả được cập nhật vào `Mt5ImportJob` (`VERIFIED`/`FAILED`) và hiển thị trong lịch sử import. **Code hiện tại chưa có đường gửi email kết quả Support-sync**; email lifecycle bên dưới là đặc tả tương lai cho tới khi có implementation được xác minh.

**Quy tắc nghiệp vụ:**
- **Dùng chung với EA**: cùng user có thể EA account A (realtime) + Support-sync account B (thứ 7) — đúng ý "vừa EA vừa manual".
- Lệnh `SUPPORT_SYNC` được tính vào `rolling30dLots` như `EA_HISTORY` (lệnh thật, có người xác minh) — §7.6.
- Không realtime: lệnh trong tuần chỉ về web ở batch thứ 7 (chấp nhận được cho người không chạy EA).

**Hạ tầng đồng bộ không cần PC của khách (ĐÃ CHUYỂN HẲN SANG `mt5-cloud-sync` — KHÔNG DÙNG VPS WINDOWS):**
- **(A) Tự động hóa đa nền tảng qua `mt5-cloud-sync/` (ĐÃ TRIỂN KHAI — Đường chính):** Hệ thống **bỏ hoàn toàn VPS Windows tách rời chạy MT5 Worker**. Module `mt5-cloud-sync/` (`CloudSyncService.js` + `metatrader5.apk` + Java `UniDBG` `mt5-native-runner.jar`) chạy trực tiếp bên trong tiến trình Node.js trên máy chủ Linux Cloud, giả lập 1:1 ứng dụng MT5 Android để đăng nhập vào tài khoản user bằng mật khẩu Investor/Master và tải lịch sử giao dịch thật (`syncSource = CLOUD_WORKER`).
- **(B) Kênh dự phòng Support-Sync thủ công (ĐÃ TRIỂN KHAI — Fallback):** Khi tài khoản gặp sự cố đặc thù từ phía máy chủ sàn mà tự động hóa không lấy được lịch sử, user hoặc hệ thống tạo `SupportSyncTicket` để nhân viên hỗ trợ kiểm tra đối soát (`VERIFIED`/`FAILED`) tại `/admin/ib/sync-requests`.

**Bảo mật & xử lý mật khẩu MT5 (`AES-256-GCM`):** `saveCloudSyncCredentials()` trong `src/actions/cloud-sync.ts` mã hóa mật khẩu bằng `encryptPassword()` và lưu vào `TradingAccountCredential.encryptedPassword` với `keyVersion = "v1"` (hàm đọc `src/lib/credentials/investor-password.server.ts` vẫn tương thích ngược với bản ghi `"plain"` cũ). Các kiểm soát bắt buộc: truyền qua TLS; không bao giờ log mật khẩu ra server log; chủ tài khoản có thể xem/sửa/copy trực tiếp trong modal cài đặt tài khoản sau xác thực phiên, và Admin có quyền xem/copy phục vụ hỗ trợ với điều kiện bắt buộc ghi vết `SecurityLog` (`ADMIN_VIEW_CREDENTIAL`). User có thể thu hồi quyền bất cứ lúc nào bằng cách đổi mật khẩu trên MT5.

---

## 8. Chống Lạm Dụng & Kiểm Soát Chi Phí (trial không cần thẻ)

| Rủi ro | Biện pháp |
|---|---|
| Đăng ký nhiều tài khoản để lấy trial lặp lại (chi phí AI thật) | Giới hạn đăng ký: email domain hợp lệ, Turnstile (đã có), rate-limit; theo dõi tỷ lệ trial → REAL-$200 trong admin; **cảnh báo cụm cùng IP/thiết bị**. |
| Chi phí AI worst-case | Dùng quota AI hiện hành của AI Gateway; lá chắn chính = giới hạn đăng ký + **kill-switch** tắt auto-trial. |
| Demo/contest giả REAL | EA gửi `accountTradeMode`; backend chỉ nhận REAL (§4.2). |
| Tài khoản Cent giả lập vốn $200 | `isCentAccount` phát hiện USC/server cent $\rightarrow$ `normalizeUsdBalance` chia 100 (§4.2). |
| Khai khống balance bằng EA sửa | **Planned, chưa implement:** phân phối .ex5 ký, không phát source. Hiện dựa vào đối chiếu chéo broker/server và (v2) lịch sử nạp. |
| Volume khai khống bằng nhập tay | Chuẩn volume chỉ tính lệnh thật đã xác minh: EA_SYNC/EA_HISTORY/SUPPORT_SYNC (§7.6). |
| Đổ lệnh lịch sử cũ > 30 ngày để lách | Cửa sổ rolling 30 ngày tính theo `exitDate` thực tế; lệnh ngoài window bị loại bỏ. |
| Lộ/lạm dụng pass Investor (kênh concierge/Cloud Sync) | Mã hóa chuẩn **AES-256-GCM (`keyVersion = "v1"`)** trong `TradingAccountCredential`; không log ra console; chỉ chủ tài khoản và Admin có quyền xem/copy trên giao diện bảo mật, mọi lần Admin xem đều ghi vết bất biến `SecurityLog` (`ADMIN_VIEW_CREDENTIAL`); user đổi pass là thu hồi ngay (§7.7). |
| Cảnh báo nhầm / tạm khóa vào cuối tuần khi sàn Forex đóng cửa | Đếm ngày không hoạt động theo ngày giao dịch (Trading Days, Monday-Friday UTC); tự động bỏ qua Thứ 7 và Chủ Nhật (§5.2). |

---

## 9. Vận Hành & Giám Sát

- **Hạ tầng & Cron**: Production chạy trên **VPS + Coolify (`https://thenexttrade.app`)**, không deploy trên Vercel (`vercel.json` chỉ còn giữ danh sách schedule tham chiếu). Job `/api/cron/vip-policy` chạy lúc **00:20 UTC hằng ngày**. Kết quả mỗi lần chạy được ghi last-run vào `SystemSetting` key `cron:last-run:vip-policy` (`src/lib/cron/cron-health.server.ts`). Response trả số account scan/paused/rechecked/grace. **Chưa có lock/idempotency chống chạy đè lên user đang sync** — không nên khẳng định điều này; nếu cần, phải implement lock riêng. Cron không đổi entitlement `ACTIVE → EXPIRED` chỉ vì PAUSED.
- **Funding recheck** nằm trong cùng cron. `FUNDING_RECHECK_DAYS` hiện là **constant hard-code 30** tại `src/lib/pro-access.ts:20`, **không có env override** — không phải tunable runtime.
- **Batch Support-sync**: cron `/api/cron/support-sync` schedule **thứ 7 10:00 UTC**. Job duyệt ticket `PENDING` tới hạn và tạo `Mt5ImportJob`; trạng thái được theo dõi qua ticket + job rows. **Chưa có persisted audit log riêng** cho "ai sync" ngoài dữ liệu ticket/job hiện có (§7.7).
- **Admin monitor**: danh sách user vừa bị hạ (để xử lý khiếu nại), tỷ lệ active-ngoài-IB, tỷ lệ trial→funded, hàng đợi Support-sync.
- **Kill-switch**: env flag `VIP_POLICY_ENABLED` — tắt tự động hạ khi cần (vd bug job / chính sách tạm dừng).
- **Rollback**: **chưa có cơ chế rollback persisted**. Có thể tắt tự động hạ bằng kill-switch và khôi phục thủ công từng trường hợp qua admin; không có run log đầy đủ hay rollback hàng loạt.

---

## 10. Migration & Người Dùng Hiện Hữu

**User chốt 02/09/2026:** tính năng **chưa từng ra production** — toàn bộ hiện chỉ ở dev/local. ⇒ **Không cần grandfather / cờ exempt**. Coi đây là **tính năng VIP mới áp đồng bộ toàn hệ thống** ngay từ lần deploy đầu.

- Mọi bản ghi `ProEntitlement` / user hiện có chỉ là dữ liệu seed/test trong dev DB → không có cam kết "VIP vĩnh viễn" nào với user thật.
- Khi deploy: policy áp cho tất cả user đăng ký từ ngày đầu; trial 7 ngày tính từ `User.createdAt`; funding theo §4; volume theo §7.6.
- (Ghi chú tương lai — chỉ khi sản phẩm đã có user production thật rồi mới cần bàn grandfather khi đổi chính sách lần sau.)

---

## 11. Email Lifecycle (bổ sung vào docs/EMAIL.md)

> Đây là đặc tả nội dung email. Trong code hiện tại chưa tìm thấy đường gửi email cho các sự kiện trial/funding/Support-sync; notification in-app và trạng thái `Mt5ImportJob` là các kênh đã triển khai.

- Ngày 6–7 của trial: "Your 7-day VIP trial ends soon — connect a funded MT5 account to keep it free".
- Ngày 7+ chưa có vốn REAL-$200: hướng dẫn nạp + kết nối EA **hoặc** mở ticket Support-sync (chỉ cần pass Investor).
- Policy WARNED (7 ngày không trade): nhắc nhẹ "trade to keep VIP active".
- Policy PAUSED (> 14 ngày / < 2.0 lots / funding hết hạn): "VIP paused — sync 2.0 lots in 30 days to restore instantly" (kèm lý do cụ thể).
- Funding vào grace (recheck < $200): "Top up $200 within 7 days to keep your funded status".
- Kết quả batch Support-sync thứ 7 trong UI/import history: thành công (n lệnh đã sync) / thất bại (lý do + hướng xử lý). Chưa có email dispatch path trong code hiện tại.
- Tất cả đều có nút hành động; chỉ gửi tối đa 1 email/trạng thái (chống spam).

---

## 12. Kế Hoạch Kiểm Thử (Verification Suite)

Bộ test mục tiêu nằm trong `src/lib/pro-access.test.ts` và `src/lib/services/vip-policy.service.test.ts`. Các mục dưới đây là phạm vi hành vi cần kiểm tra; kết quả chạy mới nhất được ghi trong execution report thay vì hard-code số test hoặc trạng thái “100%” trong tài liệu.

- [x] **Test 1** — User mới trong 7 ngày, chưa có entitlement → `isPro = true`, `status = "TRIAL"`, `trialDaysRemaining` chính xác.
- [x] **Test 2** — User sau ngày 7 chưa REAL-$200 → `status = "NONE"` (hết trial, chưa phải VIP).
- [x] **Test 3** — Account REAL + balance ≥ $200 + 2.5 lots/30 ngày + trade gần → `status = "ACTIVE"`, `policy = ACTIVE`.
- [x] **Test 4** — Account ACTIVE nhưng 8 ngày không có lệnh EA mới → `policy = WARNED` (vẫn Pro).
- [x] **Test 5** — Account ACTIVE 15 ngày không trade HOẶC < 2.0 lots/30 ngày → `policy = PAUSED`, `isPro_effective = false`.
- [x] **Test 6** — Account vừa sync lệnh EA mới đưa rolling 30d ≥ 2.0 lots sau khi PAUSED → tự phục hồi `policy = ACTIVE`.
- [x] **Test 7** — Lệnh tự gõ khống trên web (`syncSource = MANUAL`) không được tính vào rolling30dLots.
- [x] **Test 8** — Lệnh user **tự bấm tay trên MT5** nhưng được EA capture (`syncSource = EA_SYNC`/`EA_HISTORY`) trên **sàn đối tác** → được tính.
- [x] **Test 9** — Lệnh EA trên account sàn **ngoài 4 sàn đối tác** (Exness / Vantage / VT Markets / Ultima Markets / `isVipEligible = false`) → không tính (mình không có doanh thu).
- [x] **Test 10** — Account demo/contest/evaluation/trial đã lưu trong DB không bao giờ đạt funding hoặc VIP volume.
- [x] **Test 11** — Balance tụt xuống < $200 giữa kỳ (vd do SL) nhưng vẫn ≥ 2.0 lots/30d và trade gần → **KHÔNG** bị clear funding; vẫn ACTIVE.
- [x] **Test 12** — Cron funding-recheck tới hạn: balance < $200 → vào grace 7 ngày; hết grace chưa nạp → funding hết hạn → PAUSED. Một account **đã trusted** heartbeat báo lại ≥ $200 → funding tự hồi → ACTIVE.
- [x] **Test 13** — Lệnh Support-sync (`syncSource = SUPPORT_SYNC`, account sàn đối tác, đã xác minh) → được tính vào `rolling30dLots`.
- [x] **Test 14** — User chỉ log tay trên web (`MANUAL`), không EA / không Support-sync → không bao giờ đạt funding.
- [x] **Test 15 (Mới)** — Anti-Bypass: Chặn tài khoản Cent (USC 20,000 cents = $200 quy đổi đúng, 300 cents = $3 bị chặn).
- [x] **Test 16 (Mới)** — Anti-Bypass: Lệnh đóng cũ ngoài 30 ngày bị loại khỏi volume rolling.
- [x] **Test 17 (Mới)** — Anti-Bypass: Lệnh thủ công gõ trên web bị loại hoàn toàn kể cả khi đặt broker hợp lệ.
- [x] **Test 18 (Mới)** — Anti-Bypass: Lệnh nạp tiền (deposit) không bị tính nhầm thành volume lot giao dịch.
- [x] **Test 19 (Mới)** — `CLOUD_WORKER` là nguồn volume hợp lệ nhưng vẫn phụ thuộc account live + broker VIP-eligible.
- [x] **Test 20 (Mới)** — Payload ghi `accountTradeMode = REAL` nhưng có marker Evaluation/Trial không được coi là REAL, không tạo funding/capital snapshot.

Các lệnh kiểm tra:

```bash
npx tsc --noEmit
npx vitest run
npm run lint
node prisma/test-vip-lifecycle.cjs
```

---

## 13. Quyết Định Đã Chốt (02/09/2026)

| # | Câu hỏi | Quyết định của User | Áp vào |
|---|---|---|---|
| Q1 | Grandfather | **Không grandfather** — feature chưa ra production (toàn bộ dev/local), coi là VIP mới **toàn hệ thống** | §10 |
| Q2 | Ngưỡng vốn $200 | Chỉ **lúc CẤP lần đầu** ≥ $200; giữa kỳ **SL là bình thường** (không đòi balance liên tục); **keeper = ≥ 2.0 lots/30 ngày**; kiểm tra lại mức vốn **định kỳ** (hard-code 30 ngày tại `src/lib/pro-access.ts`; tên constant `FUNDING_RECHECK_DAYS`, chưa có env override) + grace 7 ngày | §3, §4, §5.2 |
| Q3 | User không dùng EA | **Vừa EA vừa manual đều được** — thêm kênh **Support-Sync (concierge)**: ticket + pass Investor (chỉ đọc), Support sync **thứ 7 hằng tuần** | §7.7, §7.6 |
| Q4 | Sàn đối tác chuẩn | **Exness, Vantage, VT Markets, Ultima Markets** (đúng code đang có; bỏ XM/IC; Exness Real auto-verify qua Exness Partner API). Nguồn chuẩn = `EABroker.isVipEligible` | §7.6, §3 |

> Mọi quyết định **nghiệp vụ** đã chốt. Còn 2 lựa chọn **kỹ thuật nhỏ** (recheck 30 vs 60 ngày; phương án A/B hạ tầng Support-sync) sẽ chốt trong lúc lập plan implement — không chặn duyệt doc.

---

## 14. Kết Luận & Trạng Thái Thực Thi

Tài liệu đối chiếu với code hiện tại. Các thành phần đã có trong repository:

1. **Backend & Architecture**: Triển khai mô hình 2 lớp `ProEntitlement` + `ActivityPolicy` tại `src/lib/pro-access.ts` (kèm `hasVerifiedPartnerPro()`, chặn cả `REVOKED` lẫn `EXPIRED` rơi về `TRIAL`, `ONBOARDING_GRACE_DAYS = 30`, quota 3 tài khoản / 3 Demo tại `accounts.ts`, `cloud-sync.ts`, `POST /api/trading-accounts`), `RuleViolationTracker` dùng `getAccountProAccess()`, `Trade Manager EA` (`product.isFree = true`) tải miễn phí, Exness Partner API auto-approval cho Exness Real, và cron recheck 30 ngày tại `src/lib/services/vip-policy.service.ts` & `/api/cron/vip-policy` trên VPS + Coolify (`https://thenexttrade.app`).
2. **Feature Gating**: tách biệt dứt khoát 7-Day Trial (3 tài khoản, mở Pro Intelligence & AI + AI Gateway Pro 50 req/ngày) vs Verified Partner IB Pro (Unlimited Live accounts, Live EA `.ex5` licenses, VIP Telegram, Loyalty USDT); cấu hình quota AI không tham gia quyết định quyền VIP.
3. **Anti-Bypass Protection**: Chặn triệt để tài khoản Cent (`normalizeUsdBalance`), lọc bỏ hoàn toàn lệnh ngoài window 30 ngày và lệnh nhập tay, xóa cache `localStorage` của `AiCoachCard` khi `!isPro`.
4. **MT5 Cloud Sync & Kênh Concierge Support-Sync**: Đồng bộ tự động đa nền tảng qua `mt5-cloud-sync/` (giả lập MT5 Android trực tiếp trên server không cần VPS Windows, mã hóa mật khẩu AES-256-GCM `v1`), kèm Server Action `support-sync.ts`, lịch batch thứ 7 10:00 UTC và cập nhật `Mt5ImportJob` làm kênh dự phòng.
5. **Frontend UI, Guide & Email Lab**: Cập nhật `ProProvider.tsx` (`isVerifiedPro`), `VipStatusWidget.tsx`, `VipTabSummary.tsx`, `AccountListClient.tsx`, `SystemsList.tsx`, trang User Guide `/dashboard/guide` (interactive walkthroughs + tab `Sync & Plans`), loại bỏ dead code AI Chart Analysis, và tích hợp 7 template HTML chuẩn TheNextTrade Gold vào `admin/email-lab`.
6. **Kiểm thử**: Chạy lại các lệnh trong §12. Kết quả pass/fail và các phần bị chặn (ví dụ compile MQL5 nếu không có MetaEditor) phải được lấy từ execution report mới nhất, không hard-code trong tài liệu.
