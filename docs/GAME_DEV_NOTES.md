# HoMa: Path of Heroes — Game Dev Notes

> Sổ tay phát triển, ghi theo từng phiên bản.
> **Mốc gốc 1.0.0** = file `HoMa_v667.html` (số nội bộ v6.6.7).
> Tạo ngày 14/12/2026 · Chủ dự án: Đỗ Thiên Ân

---

## Mục lục

0. Cách dùng file và quy ước phiên bản
1. v1.0.0 — Baseline: hiện trạng
2. Tham khảo *Vạn Kiếp Tu Tiên*: học được gì
3. Lộ trình đề xuất
4. Kế hoạch chi tiết và prompt cho từng hành động
   - 4.1 Đưa công khai lên Git (1.0.0)
   - 4.2 Sửa lỗi baseline (1.0.1)
   - 4.3 Nền tảng build và cấu trúc mã (1.1.0)
   - 4.4 Song ngữ Anh – Việt (1.2.0)
   - 4.5 Responsive cho máy tính và điện thoại (1.3.0)
   - 4.6 UX, cài đặt và PWA (1.4.0)
   - 4.7 Đồ hoạ (1.5.0)
5. Hỏi đáp: đồ hoạ có generate được không?
6. Câu hỏi mở, cần chốt
7. Mẫu prompt chung và mẫu ghi chép phiên bản
8. Nhật ký phiên bản
9. Bản sắc thị giác: đánh giá và định hướng (14/12/2026)

---

## 0. Cách dùng file và quy ước phiên bản

**Semantic Versioning `MAJOR.MINOR.PATCH`**

| Loại | Khi nào tăng | Ví dụ |
|---|---|---|
| MAJOR | Làm hỏng save cũ không migrate được, hoặc đổi vòng lặp chơi cốt lõi | 2.0.0 |
| MINOR | Thêm tính năng hoặc hệ thống; save cũ vẫn chạy (có migration) | 1.2.0 song ngữ |
| PATCH | Sửa lỗi, chỉnh số cân bằng nhỏ | 1.0.1 |

- Số nội bộ cũ (v6.x) chỉ còn trong mục lịch sử; từ giờ hiển thị trong game theo số mới.
- Mỗi phiên bản ghi đủ: Mục tiêu · Thay đổi · Quyết định và lý do · Ảnh hưởng save · Lỗi đã biết · Kiểm thử · Prompt đã dùng (mẫu ở mục 7).
- Ký hiệu trạng thái: ✅ Xong · 🔄 Đang làm · 📋 Kế hoạch · ❓ Chờ quyết định.

---

## 1. v1.0.0 — Baseline: hiện trạng

### 1.1 Tổng quan kỹ thuật

| Hạng mục | Hiện trạng |
|---|---|
| Đóng gói | 1 file HTML, 4.448 dòng, khoảng 355 KB |
| Stack | React 18 (UMD) và Babel standalone 7.23 tải từ unpkg; JSX được biên dịch ngay trong trình duyệt |
| Font | Be Vietnam Pro, tải từ Google Fonts CDN |
| Đồ hoạ | Emoji Unicode, SVG inline (cờ ngũ hành, ngũ giác chọn hệ), gradient CSS |
| Âm thanh | Hiệu ứng tổng hợp bằng WebAudio oscillator, không có file âm thanh, không có nhạc nền |
| Lưu game | localStorage khoá `homa_v640`, export/import JSON |
| Ngẫu nhiên | mulberry32 có seed, tách luồng cho combat, loot và equip |
| Responsive | 3 mức: trên 1200 px, từ 900 đến 1200 px, dưới 900 px (xếp dọc 1 cột) |
| Ngôn ngữ | Chỉ tiếng Anh, chuỗi viết cứng trong code |
| Giao diện | Theme tối/sáng, bật/tắt âm thanh |

### 1.2 Các hệ thống đang có

- **Chế độ chơi:** Story (10 stage), Endless, 4 vùng Hunt (Dragon's Lair, Jade Palace, Phoenix Spire, Shadow Abyss) × 4 độ khó, PvP Arena (chỉ số nền cân bằng, đấu bằng file JSON).
- **Nhân vật:** cấp 1–100, 10 cảnh giới; đột phá cần đan dược và cho chọn 1 trong 3 buff vĩnh viễn.
- **Ngũ hành:** 5 hệ, khắc ×1.28 và bị khắc ×0.80; mastery 100 cấp, mốc mỗi 10 cấp; faction favor/hatred.
- **Võ học:** 13 môn T1 (gồm Phantom Severance đặc biệt), nhánh nâng cấp ở +5/+10/+15, dung hợp ra T2 (435 kỹ năng sinh tự động), sách kỹ năng.
- **Trang bị:** 6 ô, 6 độ hiếm, mainstat/substat theo ô, nâng cấp bằng bụi riêng từng ô, Enhance và Reforge khi đạt +15, 13 bộ set (2/3/4/6 món), khoá đồ, bán hàng loạt.
- **Chiến đấu:** theo vòng, SPD chia tier T1–T4, nhiều hiệu ứng (burn, poison cộng dồn, stun, shield, afterimage…), AUTO 1×/2×, AI GOAP chấm điểm theo kỳ vọng (EV) hoặc thứ tự ưu tiên tự đặt.
- **Tiện ích:** Encyclopedia 8 tab, Equipment Rec có auto-equip, thống kê trận 5 tab, changelog trong game.

### 1.3 Lỗi phát hiện khi đọc code

> **Cập nhật 1.0.1:** đã sửa #1, #2, #3, #6, #7, #8, #9, #10 (có kiểm thử tự động, xem `tests/e2e`).
> **Cập nhật 1.0.2:** đã sửa #4, #5, #12, #15, #16. Còn mở: #11 (chờ Q9), #13 và #14 (kế hoạch 1.0.3).
> **Cập nhật 1.0.3:** đã xử lý #11 (Q9 = phương án B), #13 (40 hiệu ứng nhánh), #14 (AI quái dùng buff). Bảng lỗi không còn mục mở.

| # | Lỗi | Vị trí (khoảng dòng) | Ảnh hưởng |
|---|---|---|---|
| 1 | Biến `bestAction` khai báo bằng `let` trong khối `else` nhưng lại được đọc ở ngoài khối, nên luôn là `undefined`. Mục tiêu do GOAP chọn không bao giờ được dùng, game rơi về heuristic cũ. | 4173 và 4274 | AUTO đánh sai mục tiêu so với thiết kế |
| 2 | Nút **Import** ở Main Menu đọc file xong thì bỏ dữ liệu, rồi gọi `onLoad()` mở hộp chọn file lần nữa. | 2811 | Import gần như không hoạt động |
| 3 | Upgrade Box: Reforge và Enhance cho đồ **trong túi** bị bỏ qua, dù nút vẫn hiện. | 4339–4340 | Bấm không có tác dụng |
| 4 | **Pierce không có tác dụng:** `calcMoveDmg` không đọc DEF của quái (`e.def` không được dùng ở đâu cả), nên pierce, và cả DEF của quái, là chỉ số "chết". Encyclopedia lại ghi công thức có `(1 − DefReduce)`. | 1289, 3314 | Set Dragon/Phantom, Metal mastery, buff Armor Break mất giá trị |
| 5 | Nhiều chỉ số **chỉ hiển thị, không có hiệu lực**: counterChance, dodgeChance, hpRegen (từ set, mastery, Iron Skin), nullifyOnDodge, burnDmg, healPow, dotDmg (mastery), elemDmg/Heal/Dot/Crit, defAtk, hpShield, lifesteal và dmgReduce từ mastery. Penalty Hatred của faction cũng chỉ còn là chữ, vì hàm áp dụng đã bị gỡ ở v6.6.7. | nhiều chỗ | Người chơi chọn build dựa trên chỉ số không có thật |
| 6 | Retry Stage không truyền `huntDiff` vào `makeWave`, nên **wave đầu** sau khi retry ở Hunt luôn dùng độ khó Easy (đo được: máu quái trung bình 9.561 → 443). Từ wave 2 và boss vẫn đúng độ khó. | 3730 | Lách được độ khó |
| 7 | Encyclopedia mô tả mốc T2 là Refine/Synergy…, không khớp với game. Khi sửa mới thấy nhánh thật là cây nhánh T1 của môn đặt ở ô Art A lúc dung hợp (xem #11). | 3183 | Thông tin sai |
| 8 | Bảng FACTION_HATRED bị chép ở 2 nơi. | 2120 và 3296 | Dễ lệch khi sửa |
| 9 | Bulk sell vẫn tính `goldGain` nhưng không dùng (vàng đã bị bỏ). | 3934 | Code thừa |
| 10 | Khoá save `homa_v640` không khớp phiên bản; save chưa có trường `saveVersion` để migrate. | 1015 | Khó nâng cấp save về sau |
| 11 | *(phát hiện ở 1.0.1)* Bảng nhánh riêng cho T2 (`genBranches`: Sharpen/Swift/Precision…) được sinh ra nhưng không nơi nào dùng. Sách kỹ năng trên công pháp T2 áp nhánh T1 của môn ở ô Art A. | 769–797, 1624 | Thiết kế T2 chưa được nối vào game — chờ Q9 |
| 12 | *(phát hiện ở 1.0.1)* Enhance tăng `mainVal` 8%, nhưng main stat được tính theo bảng `MAINSTAT_TABLE` theo cấp, không đọc `mainVal`, nên phần +8% main stat không có tác dụng (substat +10% thì có). | Enhance, `getEquipStats` | ✅ Sửa ở 1.0.2 (`mainStatValue`) |
| 13 | *(phát hiện ở 1.0.2)* **40 hiệu ứng nhánh kỹ năng không có tác dụng**: afterimageDmgReduce, atkDebuff, bonusCloneBombPct, bonusCrit, bonusCritD, buffDur, buffMult, burnDur, cleanse, counterChance, crDelay, crPush, defIgnore, defScale, defShred, detonateAtkUp, detonates, dmgReduce, doubleDodge, dualAtkBonus, echoCritBonus, eff2, eff2Chance, effChance2, execute, healOnKill, healPct, hpCostReduce, hpScale, lifestealBonus, multiDebuff, poisonDur, provoke, reflectPct, regen, revive, selfHeal, spdBonus, spreadPoison, taunt. Người chơi chọn nhánh nhưng chỉ các nhánh "+X% power", "−CD", "+EFF" và một số nhánh của Phantom Severance có tác dụng. | `branches` của 13 môn, `genBranches` | 📋 1.0.3 |
| 14 | *(phát hiện ở 1.0.2)* AI của quái gần như không bao giờ dùng kỹ năng buff (DEF Up, CR Push): vòng chọn kỹ năng luôn rơi về đòn đánh thường có CD 0. Ví dụ Fortify của Iron Knight, Tailwind của Wind Herald. Cơ chế đã chạy ở 1.0.2 nhưng hiếm khi được kích hoạt. | `doEnemyTurn`, chọn kỹ năng | 📋 1.0.3 |
| 15 | *(phát hiện ở 1.0.2)* Một quái có thể **đánh hai lần trong một vòng**: thứ tự vòng được tính lại sau khi người chơi ra đòn, nên quái bị đổi tốc độ có thể lọt sang nửa sau vòng. Mô phỏng ở 1.0.1 ghi nhận 2 lần trong 20 lượt chơi Story. | `resolveEnemyPhase` | ✅ Sửa ở 1.0.2 (lưu thứ tự vòng `_roundAfter`) |
| 16 | *(phát hiện ở 1.0.2)* Hiệu ứng của quái lên người chơi (stun, burn, SPD Down…) chỉ ghi log. RES của người chơi lại bị trừ vào tỉ lệ hiệu ứng AoE *của chính người chơi*. Kỹ năng đánh đơn chỉ áp được stun. CR push/delay không còn tác dụng từ khi đổi sang hệ lượt theo vòng. | `resolveEnemyPhase`, `executeSkill`, `buildRoundOrder` | ✅ Sửa ở 1.0.2 |

### 1.4 Nợ kỹ thuật cản trực tiếp 3 mục tiêu sắp tới

1. **Babel biên dịch khoảng 4.000 dòng JSX mỗi lần mở game.** Màn loading tự ghi 5–10 giây; trên điện thoại còn chậm hơn. Game cũng phụ thuộc unpkg, nên mất mạng là không chạy.
2. **Gần như toàn bộ style là inline** `style={{...}}` với kích thước px cố định. Media query không ghi đè được inline style, nên đây là rào cản lớn nhất cho responsive.
3. **Hơn 1.000 chuỗi hiển thị viết cứng** (tên, mô tả, log, nút). Phải trích xuất trước khi dịch được.
4. **Tương tác dựa vào chuột:** tooltip bằng `onMouseEnter`, phân rã đồ bằng chuột phải (`onContextMenu`), so sánh đồ bằng hover. Trên màn cảm ứng không dùng được.
5. **Chữ 6–9 px** xuất hiện dày đặc (Encyclopedia, badge, turn order).
6. Thẻ viewport có `maximum-scale=1.0`, chặn phóng to bằng 2 ngón (hại khả năng tiếp cận).

---

## 2. Tham khảo *Vạn Kiếp Tu Tiên*

- **Nguồn:** bản web 0.3.3 Closed Beta, xem ngày 14/12/2026, cả giao diện máy tính và điện thoại.
- **Lưu ý bản quyền:** tác giả ghi rõ trong phần Cài đặt là không được sao chép dữ liệu, nội dung hay mã nguồn của game. Vì vậy HoMa **chỉ học mẫu thiết kế UX/kiến trúc**, không lấy tên, câu chữ, hình ảnh hay mã.
- **Kỹ thuật quan sát được:** React build sẵn bằng Vite, PWA (có manifest), font tự host.

| Mẫu quan sát được | Áp dụng cho HoMa | Ưu tiên |
|---|---|---|
| Chọn ngôn ngữ ngay màn đầu (VI/中文/EN), có dòng "đổi lại được trong Cài đặt" | Màn chọn ngôn ngữ trước CharSelect, lưu localStorage | Cao (1.2.0) |
| Một họ font serif (Noto Serif) cho mọi ngôn ngữ, fallback Times New Roman, tự host | Một họ font hỗ trợ cả Latin lẫn tiếng Việt, tự host woff2 | Cao (1.2.0) |
| Cài đặt chia 3 tab: Chung / Hiển thị & âm thanh / Trò chơi; có cỡ chữ và cỡ icon (Vừa/Lớn/Rất lớn) | Gom theme, âm thanh, ngôn ngữ, cỡ chữ, tốc độ auto, giảm hiệu ứng vào một modal Cài đặt | Cao (1.3–1.4) |
| Điện thoại: thanh tab ở đáy có nhãn và mục "Thêm"; thẻ trạng thái thu gọn được. Máy tính: chữ phím tắt in cạnh từng nút | Bottom nav trên điện thoại; phím tắt 1/2/3, A, Space… trên máy tính | Cao (1.3.0) |
| Hộp "Gợi ý" theo ngữ cảnh, có nút Đã hiểu và Tắt gợi ý | Gợi ý lần đầu cho SPD tier, Fusion, Upgrade, Faction | Trung bình (1.4.0) |
| Thuật ngữ gạch chân ngay trong câu, có bảng Chú giải để tra | Gạch chân EFF, RES, Pierce, SPD Tier… và mở định nghĩa từ Encyclopedia | Trung bình (1.4.0) |
| PWA: nút "Tải game", tự cập nhật, báo bản mới, nhật ký cập nhật có chấm đỏ | Manifest và service worker; chấm "Mới" trên Change Logs | Trung bình (1.4.0) |
| Tuỳ chọn đồ hoạ Cao/Thấp, 30/60 FPS, toàn màn hình, hướng màn hình | Tuỳ chọn giảm hiệu ứng, tôn trọng `prefers-reduced-motion` | Thấp |
| Đoạn dẫn truyện chạy chữ, có "Bấm để kể nhanh · Bỏ qua" | Intro lore ngắn trước khi chọn ngũ hành | Thấp |
| Chọn độ khó khi bắt đầu ván | Cân nhắc độ khó cho Story (Hunt đã có) | Thấp |
| Góp ý/Báo lỗi, Discord, Ghi công, Điều khoản, số phiên bản hiển thị rõ | Khi public: link GitHub Issues, trang Credits (bắt buộc nếu dùng asset CC BY) | Cao khi public |
| Bản sắc thị giác nhất quán (giấy cũ, mực tàu, ấn đỏ) | ~~Giữ nền tối, vàng kim~~ → **sửa 14/12/2026:** xây một bản sắc thống nhất từ một ẩn dụ chất liệu, xem mục 9 | **Cao** (1.1.0–1.3.0) |

---

## 3. Lộ trình đề xuất

| Phiên bản | Tên | Phạm vi | Phụ thuộc | Trạng thái |
|---|---|---|---|---|
| 1.0.0 | Baseline public | Đưa v6.6.7 lên GitHub, chơi được qua GitHub Pages, không đổi gameplay | — | ✅ 14/12/2026 |
| 1.0.1 | Sửa lỗi | Lỗi #1–3 và #6–10 ở mục 1.3; #4–5 chờ quyết định (Q6) | 1.0.0 | ✅ 14/12/2026 |
| 1.0.2 | Chỉ số và cân bằng | Lỗi #4, #5, #12, #15, #16; gộp Load/Import; khoảng giá trị Reforge | 1.0.1 | ✅ 14/12/2026 |
| 1.0.3 | Hệ lượt, nhánh kỹ năng, giao diện, tiếng Việt | Thanh CR thay chia vòng; #11 (Q9 = B), #13, #14; boss Săn dùng special; thanh icon + màn chiến đấu mới; font Noto Serif; EN/VI | 1.0.2 | ✅ 14/12/2026 |
| 1.1.0 | Nền móng và bản offline | Vite, tách module, tự host font; **design tokens + bộ component dùng chung** (thay ~650 khối inline style); bỏ Babel lúc chạy; **bản offline 1 file .exe (Q3)** | 1.0.3 | 📋 |
| 1.2.0 | Bản sắc "Thủy Mặc · Ngũ Sắc" | Bảng màu, thang chữ, khung, nút dạng ấn son; một bộ icon thay emoji ở giao diện; nền tranh thuỷ mặc cho từng vùng; hiệu ứng nét bút; theme Giấy (mặc định) và Đêm từ cùng token (mục 9) | 1.1.0 | 📋 (chờ Q10) |
| 1.3.0 | Minh hoạ và âm thanh | Chân dung nhân vật, quái, boss cùng một phong cách; nhạc nền và tiếng động cổ phong; màn Credits | 1.2.0 | 📋 (chờ Q11) |
| 1.4.0 | Thế giới và lời văn | Bản đồ thế giới làm màn chính (mỗi ải là một địa danh); lời dẫn, câu mô tả cho đồ/kỹ năng; gợi ý theo ngữ cảnh; chú giải thuật ngữ; chuyển i18n sang khoá | 1.2.0 | 📋 |
| 1.5.0 | Thiết bị và PWA | Tablet, thao tác cảm ứng, cài như app, cỡ chữ, giảm hiệu ứng | 1.3.0 | 📋 |

> **Sửa lộ trình 14/12/2026.** Bản 1.0.3 đã làm trước phần lớn song ngữ (cũ: 1.2.0) và bố cục máy tính/điện thoại cơ bản (cũ: 1.3.0). Lộ trình mới đặt **bản sắc thị giác** lên trước vì đây là vấn đề lớn nhất còn lại (mục 9). Mục 4.4–4.7 giữ làm tham khảo; phạm vi của chúng đã được chia lại vào bảng trên.

**Lý do sắp thứ tự như vậy**
- 1.1.0 đi trước: màu, cỡ chữ, bo góc hiện viết thẳng vào từng phần tử (mục 9.1). Không gom thành token và component trước thì mỗi lần đổi theme phải sửa hàng trăm chỗ.
- 1.2.0 (khung, màu, chữ, icon) đi trước 1.3.0 (tranh minh hoạ): tranh phải vẽ theo bảng màu và khung đã chốt, làm ngược thì vẽ lại.
- 1.4.0 sau 1.3.0: bản đồ thế giới cần nền tranh và icon địa danh cùng phong cách.

---

## 4. Kế hoạch chi tiết và prompt cho từng hành động

> Mỗi prompt theo khung chung ở mục 7. Phần trong `<...>` là chỗ cần điền.

### 4.1 Đưa công khai lên Git — v1.0.0 ✅

> Đã xong ngày 14/12/2026. Kết quả xem mục 8, v1.0.0.

**Mục tiêu:** repo công khai, ai cũng chơi được qua một đường link, lịch sử thay đổi minh bạch.

**Việc cần làm**
1. Chốt tên repo (đề xuất `homa-path-of-heroes`) và giấy phép (Q2).
2. Dựng cấu trúc ban đầu:
   ```
   homa-path-of-heroes/
   ├─ index.html              ← bản v6.6.7, đổi tên từ HoMa_v667.html
   ├─ docs/
   │  └─ GAME_DEV_NOTES.md    ← file này
   ├─ CHANGELOG.md            ← tóm tắt ngắn cho người chơi
   ├─ README.md               ← giới thiệu EN + VI, link chơi, ảnh chụp, cách báo lỗi
   ├─ LICENSE
   ├─ .gitignore
   └─ .github/ISSUE_TEMPLATE/bug_report.md
   ```
3. Chỉ đổi chuỗi phiên bản hiển thị sang 1.0.0 (title, màn loading, Main Menu, Change Logs) và ghi chú "(internal v6.6.7)" trong changelog.
4. Bật GitHub Pages từ nhánh `main`, thư mục gốc. Bản hiện tại chạy được ngay vì tải React và Babel từ CDN.
5. Gắn tag `v1.0.0`, tạo Release kèm file HTML.
6. Quy ước nhánh: `main` là bản ổn định (Pages chạy từ đây), `dev` là bản đang làm, nhánh tính năng đặt tên `feat/i18n`, `feat/responsive`… Commit theo Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`, `balance:`).
7. Mẫu báo lỗi gồm: phiên bản, thiết bị, trình duyệt, các bước tái hiện, file save đã export.

**Rủi ro và lưu ý**
- Public nghĩa là ai cũng đọc và clone được mã. Muốn giữ bản quyền thì chọn "All rights reserved" (chỉ cho xem) thay vì MIT.
- File đã được rà: không chứa thông tin cá nhân hay khoá bí mật.
- localStorage gắn theo tên miền. Người chơi chuyển sang link github.io sẽ không thấy save cũ, nên README cần hướng dẫn Export rồi Import.

**Nghiệm thu:** link Pages mở được trên máy tính và điện thoại; tag v1.0.0 tồn tại; README có hướng dẫn chơi và báo lỗi.

```text
[VAI TRÒ] Bạn là kỹ sư phát hành cho một game web 1 file HTML (React UMD + Babel standalone).
[BỐI CẢNH] Game HoMa: Path of Heroes, file HoMa_v667.html (nội bộ v6.6.7). Tôi coi đây là bản công khai 1.0.0.
           Kế hoạch: docs/GAME_DEV_NOTES.md mục 4.1.
[MỤC TIÊU] Repo GitHub công khai, chơi được qua GitHub Pages, chưa đổi gameplay.
[PHẠM VI]
  Làm:
   1. Tạo repo <public> tên <homa-path-of-heroes> dưới tài khoản <username>.
   2. Tạo index.html (đổi tên từ HoMa_v667.html), docs/GAME_DEV_NOTES.md, CHANGELOG.md,
      README.md (song ngữ EN/VI), LICENSE (<MIT | All rights reserved>), .gitignore,
      .github/ISSUE_TEMPLATE/bug_report.md.
   3. Chỉ đổi chuỗi phiên bản hiển thị thành "1.0.0" ở title, màn loading, Main Menu, Change Logs.
   4. Bật GitHub Pages từ main, thư mục gốc.
   5. Gắn tag v1.0.0 và tạo Release.
  KHÔNG làm: sửa logic game, thêm thư viện, đổi SAVE_KEY.
[RÀNG BUỘC] Commit theo Conventional Commits; mỗi bước một commit.
[ĐẦU RA] Link repo, link Pages, danh sách file đã tạo, diff các dòng đổi phiên bản.
[NGHIỆM THU] Mở link Pages, chơi từ CharSelect tới hết wave 1 Story mà không lỗi console.
[DEV NOTE] Thêm mục "v1.0.0" vào phần 8, chuyển trạng thái 4.1 thành ✅.
[HỎI LẠI] Nếu chưa có tên tài khoản hoặc giấy phép thì hỏi trước khi tạo repo.
```

### 4.2 Sửa lỗi baseline — v1.0.1 ✅

> Đã xong ngày 14/12/2026. Kết quả xem mục 8, v1.0.1.

**Mục tiêu:** sửa các lỗi rõ ràng mà không đổi cân bằng game.

**Việc cần làm:** lỗi #1, #2, #3, #6, #7, #8, #9, #10 ở mục 1.3. Lỗi #4 và #5 là quyết định thiết kế (Q6), không sửa trong bản này.

**Nghiệm thu:** mỗi lỗi có bước tái hiện trước và sau khi sửa; save 1.0.0 nạp vào 1.0.1 vẫn chạy.

```text
[VAI TRÒ] Bạn là lập trình viên game JavaScript/React, ưu tiên thay đổi nhỏ nhất có thể.
[BỐI CẢNH] HoMa 1.0.0, file index.html. Danh sách lỗi ở docs/GAME_DEV_NOTES.md mục 1.3.
[MỤC TIÊU] Sửa lỗi #<1,2,3,6,7,8,9,10>.
[PHẠM VI]
  Làm: với mỗi lỗi — xác nhận lỗi có thật (trích dòng code), nêu nguyên nhân, sửa, nêu cách kiểm.
  KHÔNG làm: đổi số cân bằng, đổi công thức damage, sửa lỗi #4 và #5.
[RÀNG BUỘC] Giữ save tương thích. Riêng lỗi #10: thêm trường saveVersion và hàm migrate,
            đọc được save có khoá homa_v640 cũ.
[ĐẦU RA] File index.html đã sửa, bảng tóm tắt (lỗi | nguyên nhân | dòng sửa | cách kiểm), diff.
[NGHIỆM THU] AUTO chọn đúng mục tiêu mà GOAP tính ra (log in ra targetIdx); Import đọc được file JSON;
             Reforge/Enhance từ túi đồ hoạt động; Retry Stage của Hunt giữ đúng độ khó.
[DEV NOTE] Ghi mục v1.0.1 ở phần 8.
[HỎI LẠI] Nếu một lỗi hoá ra là chủ ý thiết kế thì dừng và hỏi.
```

### 4.3 Nền tảng build và cấu trúc mã — v1.1.0 ❓

**Mục tiêu:** game tải nhanh, chạy được khi mất mạng, mã chia module để làm song ngữ và responsive.

**Việc cần làm**
- Chuyển sang Vite + React (JSX biên dịch trước). Vẫn xuất được 1 file HTML duy nhất bằng plugin gộp file, nếu muốn giữ kiểu phát hành cũ (Q3).
- Tách thư mục:
  ```
  src/
  ├─ data/     hằng số, sets, schools, bosses, buffs (không chứa câu chữ hiển thị)
  ├─ engine/   combat, loot, equip, fusion — hàm thuần, không phụ thuộc React
  ├─ state/    save/load/migrate
  ├─ ui/       components
  ├─ i18n/     (chuẩn bị cho 1.2.0)
  └─ styles/   tokens.css, layout.css, components.css
  ```
- Design tokens CSS: màu (đã có biến `--gold`…), thang cỡ chữ, khoảng cách, bo góc, z-index. Chuyển dần inline style sang class, ưu tiên các khung layout và component lặp nhiều.
- Tự host font (woff2, subset latin + latin-ext + vietnamese).
- Test tối thiểu cho engine bằng Vitest: công thức damage, roll đồ theo seed, fusion.

**Nghiệm thu:** từ lúc mở trang tới màn chính dưới 2 giây trên điện thoại tầm trung (hiện 5–10 giây); cùng seed cho kết quả combat giống hệt 1.0.x; không còn tải script từ unpkg.

```text
[VAI TRÒ] Bạn là kỹ sư front-end chuyên refactor dự án React cũ sang Vite.
[BỐI CẢNH] HoMa 1.0.1: 1 file HTML 4.448 dòng, React UMD + Babel standalone, style gần như toàn inline.
           Mục tiêu tiếp theo là song ngữ (1.2.0) và responsive (1.3.0).
[MỤC TIÊU] Dựng nền Vite + React, tách module, gameplay không đổi.
[PHẠM VI]
  Làm:
   1. Khởi tạo Vite (React, JavaScript <hoặc TypeScript>).
   2. Tách mã theo cấu trúc: data / engine / state / ui / i18n / styles (mô tả ở dev note 4.3).
   3. Viết styles/tokens.css với biến màu, cỡ chữ, khoảng cách; chuyển inline style của
      các khung layout (.game-layout, header, cột, bottom-row, modal) sang class.
   4. Tự host Be Vietnam Pro (woff2, subset latin, latin-ext, vietnamese).
   5. Viết test Vitest cho calcMoveDmg, makeEquip (theo seed), fuseSchools.
   6. Script build xuất <thư mục dist | 1 file HTML duy nhất>.
  KHÔNG làm: đổi cân bằng, đổi giao diện người chơi nhìn thấy, dịch chữ.
[RÀNG BUỘC] Engine không import React. Giữ nguyên SAVE_KEY và migrate.
[ĐẦU RA] Cây thư mục, package.json, hướng dẫn chạy (npm run dev / build), báo cáo test.
[NGHIỆM THU] Chạy cùng seed _homaSetSeed(12345) ở bản cũ và bản mới, 3 wave đầu Story cho log giống nhau.
[DEV NOTE] Ghi mục v1.1.0, cập nhật bảng 1.1 "Tổng quan kỹ thuật".
[HỎI LẠI] Hỏi trước khi chọn TypeScript, và trước khi gộp ra 1 file HTML.
```

### 4.4 Song ngữ Anh – Việt — v1.2.0

**Font**
- Đề xuất **giữ Be Vietnam Pro** (đang dùng) cho toàn bộ giao diện ở cả hai ngôn ngữ. Font này được thiết kế cho tiếng Việt, dấu đặt chuẩn, và dùng chung một họ chữ nên khi đổi ngôn ngữ giao diện không bị nhảy.
- Tuỳ chọn: thêm một font serif hỗ trợ tiếng Việt cho tiêu đề (ví dụ Noto Serif) để có chất kiếm hiệp.
- Fallback theo yêu cầu: `font-family: "Be Vietnam Pro", "Times New Roman", Times, serif;`
- Tự host, `font-display: swap`, subset `vietnamese` + `latin` + `latin-ext`.
- `line-height` tối thiểu 1.4 để chữ có dấu chồng (Ệ, Ộ, Ẫ) không bị cắt trong nút và badge.
- Nếu sau này thêm 中文 (Q8), chọn font có bản CJK cùng họ (Noto Serif / Noto Serif SC) ngay từ đầu.

**Kiến trúc i18n**
- `src/i18n/en.json`, `src/i18n/vi.json`; hàm `t(key, params)`; hook `useLang()`; thuộc tính `<html lang>` đổi theo ngôn ngữ.
- Key đặt theo ID dữ liệu, không theo câu tiếng Anh: `school.thunder.name`, `school.thunder.move.t1.desc`, `effect.burn.desc`, `ui.menu.save`, `log.waveCleared` với tham số `{wave}`, `{exp}`.
- 435 kỹ năng T2 sinh tự động: dịch từng mảnh (tiền tố, chữ "Mastery", tên trường phái) và ghép bằng mẫu `{a}·{b}`; mô tả T2 cũng dựng từ mẫu.
- Số và phần trăm định dạng bằng `Intl.NumberFormat(lang)`.
- Thiếu key tiếng Việt thì hiện tiếng Anh và cảnh báo trong console (chỉ ở bản dev).
- Script kiểm tra liệt kê key thiếu hoặc thừa giữa hai file.
- Màn chọn ngôn ngữ ở lần mở đầu tiên, và mục Ngôn ngữ trong Cài đặt.

**Bảng thuật ngữ đề xuất (chốt trước khi dịch hàng loạt)**

| EN | VI đề xuất | Ghi chú |
|---|---|---|
| Qi Refining | Luyện Khí | |
| Foundation | Trúc Cơ | |
| Core Formation | Kết Đan | |
| Nascent Soul | Nguyên Anh | |
| Spirit Severing | Hóa Thần | ❓ hoặc dịch sát nghĩa "Trảm Linh" |
| Void Refining | Luyện Hư | |
| Body Integration | Hợp Thể | |
| Great Vehicle | Đại Thừa | |
| Tribulation | Độ Kiếp | |
| Undying | Bất Diệt | ❓ hoặc "Chân Tiên" |
| Fire / Water / Wood / Metal / Earth | Hỏa / Thủy / Mộc / Kim / Thổ | |
| Martial Art | Công pháp | ❓ hoặc "Võ học" |
| Fusion | Dung hợp | |
| Breakthrough | Đột phá | |
| Mastery | Lĩnh ngộ | ❓ |
| Faction · Favor · Hatred | Phe · Thiện cảm · Thù hận | |
| Stage · Wave | Ải · Đợt | |
| Story · Endless · Hunt | Cốt truyện · Vô Tận · Săn | |
| Helmet · Sword · Armor · Ring · Amulet · Boots | Mũ · Kiếm · Giáp · Nhẫn · Bùa hộ mệnh · Giày | |
| Common → Mythic | Phổ thông · Ưu tú · Hiếm · Sử thi · Huyền thoại · Thần thoại | |
| ATK · DEF · HP · SPD · CRT · CDM · EFF · RES | Viết tắt giữ nguyên tiếng Anh. Tên đầy đủ: Tấn công · Phòng thủ · Sinh lực · Tốc độ · Tỉ lệ bạo kích · Sát thương bạo kích · Hiệu lực · Kháng hiệu ứng (tên đầy đủ còn chờ duyệt) | ✅ Q4: không trộn viết tắt và tên đầy đủ trong cùng một khối |

**Nghiệm thu:** chọn VI thì không còn chuỗi tiếng Anh (trừ viết tắt đã chốt); đổi ngôn ngữ không phải tải lại trang; bố cục không vỡ ở 360 px với tiếng Việt; script kiểm tra báo 0 key thiếu.

Làm 2 bước để kiểm soát chất lượng:

```text
[BƯỚC 1 — TRÍCH XUẤT]
[VAI TRÒ] Bạn là kỹ sư i18n cho game React.
[BỐI CẢNH] HoMa 1.1.0 (Vite, đã tách module). Kế hoạch: dev note 4.4.
[MỤC TIÊU] Đưa toàn bộ chuỗi hiển thị ra en.json, mã gọi t(key). Chưa dịch.
[PHẠM VI]
  Làm: tạo src/i18n/{index.js,en.json,vi.json}, hook useLang, hàm t(key, params) có nội suy {x};
       thay mọi chuỗi trong data/ và ui/ bằng key theo quy ước <nhóm>.<id>.<trường>;
       chuyển tên T2 sang mẫu ghép từ mảnh; script check-i18n so key giữa các file.
  KHÔNG làm: dịch, đổi layout.
[RÀNG BUỘC] Key theo ID dữ liệu, không theo câu tiếng Anh. vi.json để trống giá trị.
[ĐẦU RA] Diff, số key theo nhóm, danh sách chuỗi chưa trích được kèm lý do.
[NGHIỆM THU] Bản EN hiển thị giống hệt 1.1.0 (so ảnh chụp 5 màn chính).
[DEV NOTE] Ghi số key và quy ước đặt key vào mục v1.2.0.
```

```text
[BƯỚC 2 — DỊCH VÀ GIAO DIỆN NGÔN NGỮ]
[VAI TRÒ] Bạn là dịch giả game tiên hiệp/kiếm hiệp Anh → Việt.
[BỐI CẢNH] en.json đã đầy đủ. Bảng thuật ngữ đã chốt: <dán bảng ở dev note 4.4>.
[MỤC TIÊU] Điền vi.json; thêm màn chọn ngôn ngữ và mục Ngôn ngữ trong Cài đặt.
[PHẠM VI]
  Làm: dịch theo bảng thuật ngữ, văn phong ngắn gọn, giọng cổ phong vừa phải (không quá nặng Hán Việt
       ở chữ trên nút); màn chọn ngôn ngữ lần đầu; lưu lựa chọn vào localStorage; đổi <html lang>.
  KHÔNG làm: đổi thuật ngữ đã chốt mà không ghi lại.
[RÀNG BUỘC] Font "Be Vietnam Pro", "Times New Roman", Times, serif; line-height ≥ 1.4.
            Chuỗi trên nút: tiếng Việt không dài quá 1,3 lần tiếng Anh, nếu dài hơn thì đề xuất cách rút gọn.
[ĐẦU RA] vi.json, danh sách thuật ngữ mới phát sinh (để bổ sung bảng), ảnh chụp 5 màn chính ở 360 px.
[NGHIỆM THU] check-i18n báo 0 key thiếu; không có chữ tràn khỏi nút ở 360 px.
[DEV NOTE] Cập nhật bảng thuật ngữ, ghi mục v1.2.0.
[HỎI LẠI] Với thuật ngữ còn ❓ trong bảng, hỏi trước khi dịch hàng loạt.
```

### 4.5 Responsive cho máy tính và điện thoại — v1.3.0

**Bố cục theo kích thước màn hình**

| Màn hình | Bố cục |
|---|---|
| Từ 1200 px (máy tính) | 3 cột như hiện tại, rộng hơn, có phím tắt |
| 900–1199 px (laptop nhỏ, tablet ngang) | 2 cột: Arena bên trái; bên phải là panel dạng tab (Trang bị / Túi / Nhân vật / Võ học) |
| Dưới 900 px (tablet dọc, điện thoại) | Một màn hình chính và **bottom nav 5 tab**: Chiến đấu · Trang bị · Túi · Nhân vật · Thêm (Fusion, Faction, Encyclopedia, Cài đặt, Menu). Thanh kỹ năng dính ở đáy màn Chiến đấu, ngay trên bottom nav, trong tầm ngón cái |
| Điện thoại xoay ngang | Arena và thanh kỹ năng chiếm màn, panel mở dạng ngăn kéo từ cạnh phải |

**Quy tắc chung**
- Bỏ `maximum-scale=1.0`; dùng `100dvh` thay cho `100vh`; chừa `env(safe-area-inset-*)` cho tai thỏ và thanh điều hướng.
- Chữ tối thiểu 12 px; thang cỡ chữ dùng `clamp()`; tuỳ chọn cỡ chữ Vừa/Lớn/Rất lớn bằng cách đổi biến gốc.
- Vùng chạm tối thiểu 44 × 44 px.
- Tooltip: trên máy tính mở khi rê chuột, trên điện thoại mở khi chạm (popover hoặc bottom sheet); luôn nằm trong khung nhìn.
- Phân rã đồ: thêm nút trong panel chi tiết món đồ; chuột phải vẫn giữ làm phím tắt trên máy tính.
- So sánh đồ: trên điện thoại hiện ngay trong panel chi tiết khi chọn món, không cần hover.
- Modal biến thành sheet toàn màn hình trên điện thoại; nút đóng cố định ở góc trên.
- Lưới Encyclopedia dùng `repeat(auto-fill, minmax(72px, 1fr))` thay cho 9–10 cột cố định.
- Ngũ giác chọn hệ: SVG có viewBox, rộng `min(360px, 90vw)`.
- Battle log: ngăn kéo từ đáy trên điện thoại.
- Tôn trọng `prefers-reduced-motion`, có tuỳ chọn tắt hiệu ứng.

**Thiết bị kiểm thử:** 360×740 (Android phổ thông), 375×812 (iPhone), 768×1024 (tablet), 1366×768 (laptop), 1920×1080.

**Nghiệm thu:** không có thanh cuộn ngang ở 360 px; chơi hết 1 stage chỉ bằng cảm ứng; Lighthouse Accessibility từ 90 trở lên; không còn chữ dưới 12 px.

```text
[VAI TRÒ] Bạn là kỹ sư UI/UX front-end chuyên giao diện game cho cả chuột và cảm ứng.
[BỐI CẢNH] HoMa 1.2.0 (Vite, đã có tokens.css, đã song ngữ). Kế hoạch: dev note 4.5.
[MỤC TIÊU] Chơi thoải mái trên màn 360 px đến 1920 px, bằng chuột lẫn cảm ứng.
[PHẠM VI]
  Làm:
   1. Ba bố cục theo bảng ở dev note 4.5; bottom nav 5 tab dưới 900 px.
   2. Thanh kỹ năng dính đáy màn Chiến đấu trên điện thoại.
   3. Component Tooltip dùng chung: hover trên máy tính, chạm trên điện thoại, tự căn trong khung nhìn.
   4. Nút Phân rã và khu So sánh đồ trong panel chi tiết món đồ.
   5. Modal thành sheet toàn màn hình dưới 900 px.
   6. Chuyển phần inline style còn lại của Arena, InvPanel, EquipPanel, Encyclopedia sang class.
   7. Sửa viewport meta, dùng 100dvh, safe-area.
  KHÔNG làm: đổi gameplay, đổi màu chủ đạo.
[RÀNG BUỘC] Chữ ≥ 12 px; vùng chạm ≥ 44 px; không cuộn ngang ở 360 px; giữ phím tắt trên máy tính.
[ĐẦU RA] Diff, ảnh chụp ở 5 kích thước (360, 375, 768, 1366, 1920) cho màn Menu, Chiến đấu, Túi đồ, Encyclopedia.
[NGHIỆM THU] Checklist ở dev note 4.5; điểm Lighthouse Accessibility.
[DEV NOTE] Ghi mục v1.3.0 kèm ảnh chụp trước/sau.
[HỎI LẠI] Nếu một panel không vừa bottom nav 5 tab thì đề xuất cách gộp trước khi làm.
```

### 4.6 UX, cài đặt và PWA — v1.4.0

- **Modal Cài đặt 3 tab:** Chung (ngôn ngữ, cỡ chữ, lưu/nạp/export/import), Hiển thị & âm thanh (theme, mức hiệu ứng, âm thanh, tốc độ auto mặc định), Trò chơi (gợi ý người mới, AI mặc định GOAP hay thủ công).
- **Gợi ý người mới:** 6–8 gợi ý bật theo sự kiện lần đầu: vào trận đầu (SPD tier, chọn mục tiêu), có 2 võ học (Fusion), đồ lên +3 (mốc substat), cấp 10 (đột phá), gặp quái khắc hệ. Lưu lại gợi ý đã xem; có nút tắt toàn bộ.
- **Phím tắt máy tính:** 1/2/3 dùng kỹ năng, Tab đổi mục tiêu, A bật/tắt Auto, Space cho Next/Collect, E mở Encyclopedia, I mở túi, Esc đóng modal. Hiện chữ phím nhỏ cạnh nút; ẩn trên điện thoại.
- **Liên kết thuật ngữ:** từ khoá trong mô tả (Burn, SPD Tier, EFF…) gạch chân, chạm để xem định nghĩa.
- **PWA:** manifest (tên, icon, màu chủ đề), service worker cache để chơi offline, nút "Cài game", thông báo khi có bản mới, chấm "Mới" ở Change Logs.
- **Credits và Góp ý:** trang Credits, link GitHub Issues.
- Tuỳ chọn: intro lore ngắn có nút Bỏ qua.

```text
[VAI TRÒ] Bạn là nhà thiết kế UX kiêm lập trình viên React cho game nhập vai trên web.
[BỐI CẢNH] HoMa 1.3.0. Kế hoạch: dev note 4.6. Mẫu tham khảo (chỉ học ý tưởng, không sao chép nội dung)
           ở dev note mục 2.
[MỤC TIÊU] Người chơi mới hiểu được hệ thống; người chơi cũ cài được như app và chơi offline.
[PHẠM VI]
  Làm: modal Cài đặt 3 tab; hệ thống Hint (danh sách sự kiện kích hoạt ở dev note 4.6);
       phím tắt và nhãn phím; liên kết thuật ngữ tới Encyclopedia; PWA (manifest, service worker,
       nút cài, báo bản mới); trang Credits.
  KHÔNG làm: đổi cân bằng; thêm tài khoản hay máy chủ.
[RÀNG BUỘC] Mọi chuỗi mới qua t(key) ở cả EN và VI. Service worker không cache file save.
[ĐẦU RA] Diff, danh sách hint (key, điều kiện, nội dung EN/VI), ảnh chụp modal Cài đặt.
[NGHIỆM THU] Tắt mạng sau lần tải đầu vẫn vào chơi được; hint không lặp lại sau khi bấm Đã hiểu;
             phím tắt hoạt động và không xung đột khi đang gõ vào ô nhập.
[DEV NOTE] Ghi mục v1.4.0.
```

### 4.7 Đồ hoạ — v1.5.0

- Thay emoji bằng một bộ icon SVG thống nhất. Emoji trông khác nhau trên Windows, Android và iOS; máy cũ còn thiếu emoji mới (🪨, ❤️‍🔥…), hiện thành ô vuông.
- Icon đơn sắc, tô màu bằng CSS theo hệ và độ hiếm, để khớp bảng màu hiện có.
- Tự vẽ bằng SVG: khung UI, nền từng stage (thay gradient), ấn/logo HoMa.
- Tuỳ chọn trong Cài đặt: "Biểu tượng: Emoji / Icon".
- Thêm `assets/CREDITS.md` và màn Credits trong game.

```text
[VAI TRÒ] Bạn là họa sĩ UI kiêm lập trình viên, làm đồ hoạ vector bằng SVG.
[BỐI CẢNH] HoMa 1.4.0. Hiện dùng emoji cho kỹ năng, trang bị, hiệu ứng, quái. Kế hoạch: dev note 4.7.
[MỤC TIÊU] Một bộ icon thống nhất, rõ ở 16–48 px, tô màu được bằng CSS.
[PHẠM VI]
  Làm: lập bảng ánh xạ emoji → icon (kỹ năng, slot đồ, hiệu ứng, quái, ngũ hành);
       lấy icon từ <game-icons.net | tự vẽ SVG>; component <Icon name color size/>;
       tuỳ chọn Emoji/Icon trong Cài đặt; assets/CREDITS.md ghi tác giả, nguồn, giấy phép từng icon.
  KHÔNG làm: dùng asset giấy phép NC hoặc không rõ giấy phép.
[RÀNG BUỘC] SVG tối ưu (svgo), gộp thành sprite; tổng dung lượng icon dưới <200 KB>.
[ĐẦU RA] Thư mục assets/icons, file ánh xạ, CREDITS.md, ảnh chụp trước/sau 3 màn.
[NGHIỆM THU] Không còn emoji ở chế độ Icon; icon nhìn rõ ở 16 px; Credits đủ cho mọi asset CC BY.
[DEV NOTE] Ghi mục v1.5.0 và danh sách nguồn asset.
```

---

## 5. Hỏi đáp: đồ hoạ có generate được không?

**Trả lời ngắn: được một phần.**

- **Claude làm được:** đồ hoạ vector bằng code — icon SVG, khung viền, ấn/logo, cờ ngũ hành, nền núi mây nhiều lớp, hiệu ứng CSS/canvas, sprite pixel đơn giản sinh bằng code. Đây là sản phẩm tự tạo, đưa thẳng vào repo được.
- **Không làm được trong phiên làm việc này:** tranh vẽ raster chi tiết (chân dung nhân vật, artwork boss, background vẽ tay), vì không có công cụ sinh ảnh. Nếu dùng công cụ AI tạo ảnh bên ngoài, đọc kỹ điều khoản bản quyền và thương mại của công cụ đó trước khi đưa vào repo public.

**Nguồn mở có thể dùng**

| Nguồn | Loại | Giấy phép | Dùng cho HoMa |
|---|---|---|---|
| game-icons.net | Hơn 4.000 icon SVG đơn sắc | CC BY 3.0, phải ghi tên tác giả | Kỹ năng, trang bị, hiệu ứng, quái; tô màu được |
| Kenney.nl | UI pack, icon, âm thanh, font | CC0 (public domain) | Khung UI, nút, SFX |
| OpenGameArt.org | 2D, nhạc, SFX | Mỗi asset một kiểu (CC0, CC BY, CC BY-SA, GPL…) | Sprite, nhạc; kiểm tra từng file |
| itch.io (mục Game Assets, lọc Free) | Pack đủ loại | Do từng tác giả đặt | Pack chủ đề tiên hiệp/kiếm hiệp; đọc giấy phép từng pack |
| OpenMoji | Bộ emoji SVG thống nhất | CC BY-SA 4.0 (share-alike) | Giữ phong cách emoji nhưng giống nhau trên mọi máy; lưu ý điều khoản share-alike |
| Google Fonts | Font | SIL OFL | Be Vietnam Pro, Noto Serif |
| Lospec | Bảng màu | Miễn phí | Chốt bảng màu nếu làm pixel art |
| Freesound.org | Hiệu ứng âm thanh | Mỗi file một kiểu (CC0, CC BY, CC BY-NC) | Nếu thay oscillator bằng âm thật |

**Nguyên tắc dùng asset**
1. Tránh giấy phép NC (phi thương mại) nếu sau này có ý định kiếm tiền hoặc nhận ủng hộ.
2. ShareAlike (BY-SA) buộc phần phái sinh phải dùng cùng giấy phép; cân nhắc trước khi trộn với giấy phép của repo.
3. Mỗi asset ghi nguồn, tác giả và giấy phép vào `assets/CREDITS.md`.

**Đề xuất:** icon từ game-icons.net kết hợp khung và nền tự vẽ bằng SVG. Phong cách sẽ nhất quán, nhẹ, và sắc nét trên mọi màn hình.

---

## 6. Câu hỏi mở, cần chốt

| # | Câu hỏi | Ảnh hưởng tới |
|---|---|---|
| Q1 | ✅ **Đã chốt (14/12/2026): lấy bản v6.6.7.** Nhánh v6.7.0/v7.0.0 không dùng làm gốc; lộ trình 1.1.0 giữ nguyên. | 1.0.0, 1.1.0 |
| Q2 | ✅ **Đã chốt: mở hoàn toàn, giấy phép MIT.** | 4.1, việc chọn asset |
| Q3 | ✅ **Đã chốt (14/12/2026): bản phát hành offline là 1 file .exe.** Làm ở 1.1.0, vì trước hết phải gói React/Babel và font vào bản build thay vì tải từ CDN. Ứng viên: Neutralino (nhẹ, ~2–3 MB), Tauri (cần WebView2, ~3–6 MB), Electron (ổn định nhất nhưng ~80 MB). Bản web trên GitHub Pages vẫn giữ song song. | 4.3, 1.1.0 |
| Q4 | ✅ **Đã chốt:** tên đầy đủ viết bằng tiếng Việt; viết tắt giữ tiếng Anh (ATK, DEF, HP, SPD, CRT, CDM, EFF, RES). Trong cùng một khối giao diện phải đồng nhất: bảng trạng thái đã dùng viết tắt thì mọi dòng trong bảng đều viết tắt, không trộn với tên đầy đủ. | 4.4 |
| Q5 | ✅ **Đã chốt ở 1.0.3:** Spirit Severing = Hóa Thần, Undying = Bất Diệt, Martial Art = Công pháp, Mastery = Lĩnh ngộ (bảng thuật ngữ đầy đủ ở nhật ký v1.0.3). | 4.4 |
| Q6 | ✅ **Đã chốt (14/12/2026): kích hoạt.** Làm ở 1.0.2; chỉ số đang chạy tốt (CRT, CDM, EFF) giữ nguyên, Encyclopedia sửa cho khớp. | 1.0.2 |
| Q10 | **Hướng thị giác:** (A) Giấy – mực – ấn son, nền sáng, theme Đêm phụ *(đề xuất)*; (B) giữ nền tối nhưng đổi sang "mực đêm" với màu khoáng; (C) hướng khác. | 1.2.0 |
| Q11 | **Nguồn tranh minh hoạ** (nhân vật, quái, nền): tự vẽ / thuê hoạ sĩ / tự tạo bằng công cụ AI ngoài rồi đưa vào / chỉ dùng hình vector đơn giản (bóng người, ấn). Ảnh hưởng giấy phép và Credits. | 1.3.0 |
| Q12 | **Bản đồ thế giới** làm màn chính (như game tham khảo) hay giữ menu dạng danh sách? | 1.4.0 |
| Q9 | ✅ **Đã chốt: phương án B.** Công pháp T2 nâng cấp theo bảng nhánh T2 chung (`genBranches`); Bách khoa hiển thị bảng này. Làm ở 1.0.3. | 1.0.3 |
| Q7 | Có định kiếm tiền hoặc nhận ủng hộ không? | Chọn giấy phép asset (tránh NC) |
| Q8 | Có thêm tiếng Trung sau này không? | Chọn font từ 1.2.0 |

### 6.1 Giải thích Q9 — nâng cấp công pháp T2

**Hiện tại game làm gì.** Dung hợp Art A + Art B ra một công pháp T2, nhưng công pháp đó vẫn mang "môn" của **Art A**. Mỗi lần dùng sách kỹ năng lên mốc +5/+10/+15, game đưa ra 2 nhánh lấy từ **cây nhánh T1 của môn Art A**, ở đúng ô kỹ năng đó. Ví dụ Thunder Sword đặt ở ô A thì ô S1 sẽ có Surge/Chain, Voltage/Paralyze, Judgment/Overload, dù kỹ năng S1 lúc này có thể là kỹ năng lai.

**Trong code có sẵn một phương án khác chưa dùng.** Hàm `genBranches` dựng một bộ nhánh riêng cho T2, giống nhau cho mọi công pháp T2 và chia theo ô:

| Ô | +5 | +10 | +15 |
|---|---|---|---|
| S1 (đánh thường) | Sharpen +20% / Swift +8 SPD | Precision +30% / Lethal +18% CRT +10% CDM | Perfect S1 +50% / Dual Nature +20% đánh đôi |
| S2 (khống chế) | Expand +18% / Control +15% EFF | Dominate +28% và thành AoE / Lockdown CR Delay | Overwhelm +45% −2 CD / Cascade nhiều debuff |
| S3 (tối thượng) | Charge +15% / Recover +8% lifesteal | Unleash +35% / Harmony +15% CRT +20% CDM | Transcend +55% / Pinnacle +30% CDM −3 CD |

**So sánh**

| | A. Giữ như hiện tại | B. Dùng bảng nhánh T2 riêng |
|---|---|---|
| Người chơi thấy gì | Nhánh phụ thuộc môn đặt ở ô A, một quy tắc ẩn (từ 1.0.1 Encyclopedia đã ghi rõ) | Mọi T2 nâng cấp theo một bộ nhánh rõ ràng theo ô |
| Bản sắc | Giữ chất riêng của từng môn (Flame vẫn có nhánh burn…) | Mất chất riêng; T2 nào cũng chọn giữa sát thương / tốc / crit |
| Độ khớp | Có nhánh không hợp với kỹ năng lai (ví dụ "Ignition: nổ burn" trên một kỹ năng không gây burn) | Thiết kế riêng cho T2 nên luôn hợp |
| Chiến thuật | Chọn môn nào đặt ô A là một quyết định có ý nghĩa | Thứ tự A/B không còn quan trọng |
| Chi phí làm | Không cần làm gì thêm | Nối bảng vào sách kỹ năng; nhiều nhánh của bảng (Swift, Lethal, Dual Nature, Lockdown, Cascade, Recover, Harmony…) dùng đúng các trường đang "chết" ở lỗi #13, nên phải làm cùng 1.0.3 |
| Save | Không ảnh hưởng | Không ảnh hưởng (nhánh tra theo ô lúc dùng sách, không lưu hàm vào save) |

**Phương án lai C:** +5 và +10 lấy từ bảng T2 (rõ ràng, hợp với kỹ năng lai); +15 lấy nhánh cuối của môn Art A (giữ chất riêng ở mốc lớn nhất).

**Đề xuất:** B nếu ưu tiên dễ hiểu và cân bằng; C nếu muốn giữ bản sắc môn phái. Phương án nào cũng nên làm cùng 1.0.3, vì cả hai đều cần các hiệu ứng nhánh ở lỗi #13 chạy được.

---

## 7. Mẫu prompt chung và mẫu ghi chép phiên bản

**Khung prompt dùng cho mọi hành động**

```text
[VAI TRÒ]     Chuyên môn cần có (kỹ sư phát hành, dịch giả, UI/UX…)
[BỐI CẢNH]    Game, phiên bản hiện tại, file/nhánh liên quan, các quyết định đã chốt (dẫn tới mục dev note)
[MỤC TIÊU]    Một câu: người chơi hoặc nhà phát triển được gì sau khi xong
[PHẠM VI]     Làm: … / KHÔNG làm: …
[ĐẦU VÀO]     File, dòng code, dữ liệu, ảnh chụp
[RÀNG BUỘC]   Không đổi gameplay / không thêm thư viện / giữ save tương thích / …
[ĐẦU RA]      Định dạng, tên file, diff, ảnh chụp
[NGHIỆM THU]  Checklist đo được
[KIỂM THỬ]    Các bước tự kiểm, thiết bị, trình duyệt
[DEV NOTE]    Cập nhật mục nào, ghi quyết định và lý do
[HỎI LẠI]     Điều kiện phải dừng để hỏi trước khi làm
```

**Mẫu ghi chép một phiên bản (dán vào mục 8)**

```markdown
### vX.Y.Z — <tên> (<ngày>) · <trạng thái>
**Mục tiêu:**
**Thay đổi:**
- feat:
- fix:
- balance:
- refactor:
**Quyết định và lý do:**
**Ảnh hưởng save:** không / có (migration: …)
**Lỗi đã biết:**
**Kiểm thử:** thiết bị · trình duyệt · kết quả
**Prompt đã dùng:** (dán hoặc dẫn link)
```

---

## 8. Nhật ký phiên bản

### v1.0.3 — Hệ lượt, nhánh kỹ năng, giao diện, tiếng Việt (14/12/2026) · ✅
**Mục tiêu:** phương án B (Q9); gom giao diện thành từng màn theo icon, màn chiến đấu kiểu game tham khảo; chỉ HP dùng thanh; font Noto Serif; menu ngôn ngữ và dịch toàn bộ sang tiếng Việt.

**Liên kết:** Release https://github.com/dothienan245/homa-path-of-heroes/releases/tag/v1.0.3

**Câu hỏi đã hỏi lại và câu trả lời (logic game)**
- Khiêu khích → quái bị khiêu khích **chỉ được đánh thường** ở lượt tới. Taunt (Khiêu chiến) khiêu khích toàn bộ địch.
- Hồi sinh (Rebirth / Phoenix Blood) → **1 lần mỗi ải, 30% máu**.
- Hệ lượt → **giữ thanh CR, bỏ chia vòng.** SPD quyết định số lượt; Đẩy/Lùi CR cộng/trừ thẳng vào thanh. Khớp PvP vốn đã dùng thanh CR.
- Bố cục chiến đấu → phương án A (người chơi trái, quái phải). Hai thẻ máu dưới đấu trường: bên trái là nhân vật phe mình đang tới lượt, bên phải là quái đang bị nhắm (bấm quái để đổi).
- Q3 → bản offline là 1 file .exe (làm ở 1.1.0).

**Thay đổi**
- feat(combat): thanh CR (ATB) thay `buildRoundOrder`/`_roundAfter`. Tốc độ nạp = SPD/1000; đạt 100 thì hành động; hoà thì người chơi trước, rồi SPD cao hơn. Hiệu ứng đầu lượt (giảm CD, phân thân, tàn ảnh, hồi phục, thiêu đốt/độc, đếm lùi hiệu ứng) chạy ở đầu mỗi lượt người chơi; "Hiệp" = số lượt người chơi trong đợt. `predictTurns` dựng dãy icon lượt; GOAP dùng nó để biết boss có sắp ra tay không.
- balance: `capEnemySpd` — SPD quái vượt 100 chỉ tính 25% (gắn lúc tạo quái, tinh anh, boss Săn). Đẩy CR của quái = 30.
- feat(skills) #11: `martialBranches` — T2 dùng `T2_SKILL_LIB._branches`, T1 dùng bảng của môn. Bỏ `_t2Branches` (chứa hàm, không lưu được).
- feat(skills) #13: cài đủ 40 trường nhánh trong `executeSkill` (`branchOnHit`, `selfBranch`), `calcMoveDmg` (bonusCrit/CritD, echoCritBonus, execute, defIgnore, defScale, hpScale, atkUp) và `resolveEnemyPhase` (counterChance/dmgReduce/afterimageDmgReduce/revive qua `martialPassives`). Vampiric đổi thành hồi 20% HP mỗi lần hạ địch.
- feat(ai) #14: `chooseEnemySkill` — hồi máu khi <40%, dùng buff chưa có (DEF Up, ATK Up +10% 2 lượt không cộng dồn, Đẩy CR), ưu tiên AoE/đòn mạnh/có hiệu ứng.
- feat(hunt): boss Săn dùng special: revive 1 lần (30%), khiên khởi đầu 20% HP, đánh thêm 30% (70% sát thương), reflect và AoE resist vốn đã có.
- feat(ui): thanh icon trên cùng (SVG nét, cùng màu `currentColor`): Chiến đấu, Trang bị, Nhân vật, Công pháp, Bách khoa, Cài đặt, Menu. Mỗi icon mở một màn hình. `BattleView` thay `Arena`: đấu trường nền thuỷ mặc tự vẽ (SVG), tên chiêu giữa màn hình, thẻ nhân vật có nút (i), nút kỹ năng có phím 1/2/3, nhật ký bên phải. Bỏ mọi thanh trừ HP (EXP, cấp nâng, chỉ số, biểu đồ thống kê trận → bảng số).
- feat(i18n): font Noto Serif (Google Fonts, có subset tiếng Việt) → Times New Roman → serif; chọn ngôn ngữ lần đầu (`LangGate`), đổi trong Cài đặt, lưu `homa_lang`, đặt `<html lang>`.
- test: `1.0.3 branches`, `1.0.3 UI + language`; cập nhật selector cho giao diện mới; `sim.py` dùng thanh CR, lưu nhân vật cố định (`sim_players.json`, 4 nhân vật × 6 seed mỗi kịch bản).

**Kiến trúc dịch (lệch so với kế hoạch 4.4)**
Kế hoạch 4.4 dùng khoá i18n sau khi tách module (1.1.0). Vì 1.0.3 vẫn là một file, bản này dùng **lớp dịch ở tầng hiển thị**: `MutationObserver` dịch mọi đoạn chữ, `title`, `placeholder`, `aria-label` theo thứ tự (1) khớp nguyên câu `I18N_VI`, (2) khuôn số `I18N_VI_NUM` (số thay bằng `#`), (3) mẫu câu `I18N_VI_PAT` (nhật ký trận, tên đồ, tên T2 `A·B`, `X Mastery`), (4) tách theo dấu phân cách, (5) thay cụm từ trong `I18N_VI_PHRASE`. Đổi về tiếng Anh thì khôi phục chữ gốc đã ghi. Ưu: không phải sửa hàng nghìn chuỗi rải trong mã, game logic không đổi. Nhược: phụ thuộc chữ tiếng Anh nguyên bản; câu mới phải thêm vào từ điển. 1.2.0 sẽ chuyển sang khoá khi tách module.
- Độ phủ đo bằng script: gom 3.068 chuỗi (dữ liệu game + chữ thật sự hiện trên màn hình khi tự chơi) rồi cho qua bộ dịch; phần còn chữ tiếng Anh chỉ là viết tắt giữ nguyên theo Q4, tên ngôn ngữ "English" và lịch sử phát triển trước 1.0.0 (cố ý để tiếng Anh, có ghi chú trong bảng Change Logs).

**Bảng thuật ngữ chính**
| EN | VI | EN | VI |
|---|---|---|---|
| Qi Refining → Undying | Luyện Khí, Trúc Cơ, Kết Đan, Nguyên Anh, Hóa Thần, Luyện Hư, Hợp Thể, Đại Thừa, Độ Kiếp, Bất Diệt | Fire/Water/Wood/Metal/Earth | Hỏa/Thủy/Mộc/Kim/Thổ |
| Common → Mythic | Phổ thông, Ưu tú, Hiếm, Sử thi, Huyền thoại, Thần thoại | Helmet/Sword/Armor/Ring/Amulet/Boots | Mũ/Kiếm/Giáp/Nhẫn/Bùa hộ mệnh/Giày |
| Story / Endless / Hunt | Cốt truyện / Vô Tận / Săn | Stage / Wave / Round | Ải / Đợt / Hiệp |
| Martial Art / Fusion / Mastery | Công pháp / Dung hợp / Lĩnh ngộ | Breakthrough / Favor / Hatred | Đột phá / Thiện cảm / Thù hận |
| Burn / Poison / Stun | Thiêu đốt / Trúng độc / Choáng | CR Push / CR Delay | Đẩy CR / Lùi CR |
| Health … Effect Resistance | Sinh lực, Tấn công, Phòng thủ, Tốc độ, Tỉ lệ bạo kích, Sát thương bạo kích, Hiệu lực, Kháng hiệu ứng | Abbreviations | ATK, DEF, HP, SPD, CRT, CDM, EFF, RES (giữ nguyên) |

**Quyết định và lý do**
- Hệ lượt: chia vòng và thanh CR mâu thuẫn (CR Push/Delay vô nghĩa khi mỗi vòng ai cũng đi đúng 1 lần). Giữ thanh CR vì gắn với SPD và giống PvP.
- Dưới thanh CR, SPD quái (tăng theo ải) khiến quái có nhiều lượt hơn trước. Mô phỏng cho thấy SPD quái là đòn bẩy chính (giới hạn quá thấp: Endless 15 từ 35 lên 83 đợt). Chọn giới hạn mềm 100/25% vì cho kết quả sát 1.0.2 nhất.
- Đẩy CR của quái đặt 30 (không phải 50): kỹ năng này trước đây chưa từng được dùng; 50 làm quái gần như có thêm nửa lượt mỗi lần dùng.
- Vampiric "hồi đầy máu mỗi lần hạ địch" quá mạnh khi đi kèm AoE; đổi thành 20%.
- Font tải từ Google Fonts; khi offline dùng Times New Roman. Bản .exe ở 1.1.0 sẽ nhúng font.

**Ảnh hưởng save:** không đổi định dạng (`saveVersion` 1). Thêm khoá riêng `homa_lang` cho ngôn ngữ.

**Kiểm thử**
- 10/10 test e2e đạt (8 test cũ đã cập nhật selector + 2 test mới).
- Ảnh chụp kiểm tra mọi màn (Chiến đấu, Trang bị, Nhân vật, Công pháp, Bách khoa, Cài đặt) ở 1440×900 và 390×844, cả tiếng Anh lẫn tiếng Việt; không có lỗi JavaScript.
- Mô phỏng: cùng 4 nhân vật × 6 seed mỗi kịch bản trên hai bản (số đợt vượt qua, trung vị):

| Kịch bản | 1.0.2 | 1.0.3 |
|---|---|---|
| Story, đồ đầu game | 58 (về đích) | 58 (về đích) |
| Endless 15, đồ epic | 34,5 | 35,5 |
| Endless 22, kỹ năng pierce (Star Gate) | 1 | 1 |
| Endless 22, không pierce | 6,5 | 5,5 |
| Endless 15, buff dodge/counter/regen | 37,5 | 42,5 |

Ghi chú: các số này khác bảng 1.0.2 vì trang bị khi sinh nhân vật không theo seed (lần chạy trước mỗi lần một bộ đồ khác). Từ 1.0.3 nhân vật được lưu cố định để các lần đo so được với nhau.

**Lỗi đã biết / việc sau:** encyclopedia vẫn dùng cỡ chữ nhỏ của bản cũ; ảnh nhân vật vẫn là emoji (đồ hoạ ở 1.5.0); nhật ký phát triển trước 1.0.0 chỉ có tiếng Anh.

### v1.0.2 — Chỉ số và cân bằng (14/12/2026) · ✅
**Mục tiêu:** mọi chỉ số hiển thị đều có tác dụng (Q6 = kích hoạt); dọn các vấn đề nhỏ.

**Liên kết:** Release https://github.com/dothienan245/homa-path-of-heroes/releases/tag/v1.0.2

**Thay đổi**
- fix(menu): gộp Load vào Import (hai nút làm cùng một việc). fix(gear): Reforge sang chỉ số khác quy đổi giá trị theo thang của chỉ số mới (`ref = old × max_mới / max_cũ`), khoảng roll luôn hợp lệ.
- fix(gear) #12: `mainStatValue` là nguồn duy nhất cho main stat; đồ đã Enhance ×1.08 ở mọi chỗ tính và hiển thị.
- feat(stats): `combatStats` gom chỉ số phụ từ set + buff đột phá + mastery/Hatred, có giới hạn: pierce ≤50, lifesteal 20/25, giảm sát thương 40/50, dodge 30/40 (soft/hard; vượt soft tính một nửa), counter ≤100. `getMasteryBonuses` giữ đủ mọi khoá mốc (trước bị rơi mất highHpAtk, counter, dodge, regen, armorShred, dotSlow). `getBuffBonuses` thêm giảm sát thương, khiên, regen, counter, dodge. Bảng `HATRED_STATS` dạng số, áp vào mastery.
- feat(combat) #4: `enemyDefMult` — sát thương × (1 − DEF/(DEF+1200)), tối đa −50%; pierce trừ phần DEF; kỹ năng loại "pierce" bỏ qua DEF; DEF Up của quái ×1.5; armor shred của Metal mastery. PvP: pierce của set áp vào DEF đối thủ.
- feat(combat) #5: dodge bị động (+ Mirage 6 món né thêm đòn kế), counter bằng S1, regen cuối vòng (set/buff/mastery + Iron Skin), lifesteal và hồi máu nhân heal power, khiên đầu wave từ set/buff/Earth 100, mốc mastery: burn/DoT, element crit, DEF→ATK, ATK khi HP > 80%, DoT làm chậm quái.
- feat(combat) #16: hiệu ứng quái lên người chơi (stun mất lượt tối đa 2 lần liền, burn, poison, SPD Down, ATK Down, Heal Block, CR Delay) với tỉ lệ = tỉ lệ kỹ năng − RES (không dưới 15%); Fortify chặn. Hàm `applyEnemyEffect` dùng chung cho mọi kiểu đòn của người chơi. CR Push/Delay đổi thứ tự vòng sau. Badge trạng thái cho người chơi và quái.
- fix(combat) #15: lưu thứ tự vòng (`_roundAfter`) nên mỗi quái hành động đúng một lần mỗi vòng.
- docs(game): Encyclopedia ghi đúng công thức DEF/RES và các giới hạn; bỏ soft cap không có thật của CRT/CDM/EFF/RES; sửa mô tả set Mirage, Sage và hiệu ứng Nullify, Fortify. Bỏ dòng "armor shred resist" khỏi Hatred (không có gì để kháng).
- test: unit test công thức (`1.0.2 stat formulas`) và mô phỏng cân bằng `tests/e2e/sim.py`.

**Quyết định và lý do**
- Không đổi các chỉ số vốn đang chạy (CRT, CDM, EFF) để không làm yếu build cũ; Encyclopedia sửa theo hành vi thật.
- Hằng số DEF 1200 được chọn để Story gần như không đổi (≤5%), còn Endless khó dần (stage 20 ≈ 9–15%, stage 40 ≈ 21–32%).
- Lỗi #13 (40 hiệu ứng nhánh) để sang 1.0.3: số lượng lớn và mỗi nhánh là một cơ chế riêng, nên cần một vòng cân bằng riêng.

**Ảnh hưởng save:** không đổi định dạng (vẫn `saveVersion` 1). Nhân vật cũ mạnh hay yếu đi tuỳ build (xem mô phỏng).

**Kiểm thử**
- 8/8 test e2e đạt (7 test cũ + test công thức mới).
- Mô phỏng 20 seed mỗi kịch bản, cùng nhân vật và cùng seed trên hai bản (số wave vượt qua, trung vị):

| Kịch bản | 1.0.1 | 1.0.2 |
|---|---|---|
| Story, đồ đầu game | 58 (về đích) | 58 (về đích) |
| Endless 15, đồ epic | 37,5 | 39 |
| Endless 22, kỹ năng pierce (Star Gate) | 3 | 3 |
| Endless 22, không pierce (Fire mastery 60) | 4 | 7 |
| Endless 15, buff dodge/counter/regen | 9 | 29 |

Lượt quái đánh đôi: 1.0.1 có 2 lần ở một lượt chạy; 1.0.2 luôn bằng 0. Không có lỗi JavaScript.

**Lỗi đã biết:** #11 (chờ Q9), #13, #14 (kế hoạch 1.0.3); nợ kỹ thuật ở mục 1.4.

### v1.0.1 — Sửa lỗi (14/12/2026) · ✅
**Mục tiêu:** sửa các lỗi rõ ràng ở bản 1.0.0, không đổi cân bằng.

**Liên kết:** Release https://github.com/dothienan245/homa-path-of-heroes/releases/tag/v1.0.1

**Thay đổi** (mỗi lỗi một commit trên nhánh `dev`, gộp vào `main`)
- fix(ai) #1: AUTO dùng mục tiêu do GOAP chọn. Biến lưu mục tiêu được đưa ra ngoài khối chấm điểm; có kiểm tra mục tiêu còn sống.
- fix(save) #10: khoá save mới `homa_save`, không gắn số phiên bản; thêm trường `saveVersion` (= 1) và hàm `migrateSave` dùng chung cho đọc localStorage, Load và Import. Vẫn đọc được `homa_v640`, `homa_v630`, `homa_v626` và không xoá chúng. Export ghi kèm `saveVersion`.
- fix(menu) #2: Import truyền thẳng dữ liệu file vào `applyLoadedSave`. Load và Import chỉ nhận file save nhân vật (từ chối hồ sơ PvP) và xoá trận đang tạm dừng của nhân vật cũ.
- fix(gear) #3: một đường xử lý chung `doEnhanceAt` / `doReforgeAt` cho đồ đang mặc và đồ trong túi. Upgrade box bám theo món đồ bằng `id` (trước là vị trí trong túi, dễ lệch khi viên đá bị dùng hết).
- fix(hunt) #6: Retry Stage truyền `huntDiff`.
- fix(encyclopedia) #7: chi tiết kỹ năng T2 hiển thị nhánh thật (cây T1 của từng môn cha, ghi rõ "If Art A = …").
- refactor #8: một bảng `FACTION_HATRED` dùng chung. refactor #9: bỏ biến `goldGain`.
- test: thêm `tests/e2e` (Playwright, chạy offline với React/Babel cài qua npm).
- chore: số phiên bản hiển thị 1.0.1; thêm mục v1.0.1 vào Change Logs trong game.

**Quyết định và lý do**
- Đổi tên khoá save sang `homa_save`: khoá không còn phải đổi theo phiên bản; việc nâng cấp save do `saveVersion` đảm nhiệm.
- #7 sửa phần hiển thị cho đúng hành vi hiện tại thay vì đổi hành vi, vì đổi hành vi là thay đổi cân bằng (để lại Q9).
- #1 làm AUTO đổi cách chọn mục tiêu (ưu tiên boss/elite, mục tiêu dưới 30% máu) đúng như thiết kế GOAP. Đây là sửa lỗi, nhưng người chơi dùng AUTO sẽ thấy khác.

**Ảnh hưởng save:** có, tương thích ngược. Save cũ được tự chuyển sang khoá mới ở lần mở đầu tiên. Quay lại bản 1.0.0 sẽ không thấy tiến trình chơi ở 1.0.1 (1.0.0 chỉ đọc `homa_v640`).

**Kiểm thử** (Chrome headless, 1440×900): chạy cùng bộ test trên 1.0.0 và 1.0.1.

| Test | 1.0.0 | 1.0.1 |
|---|---|---|
| Smoke: tạo nhân vật, AUTO qua wave 1 | Đạt | Đạt |
| #1 Mục tiêu AUTO (150 lượt) | Sai: 28/28 lần lệch đi theo luật cũ | Đúng: 39/39 lần theo GOAP |
| #2 Import save Lv.37 | Sai: vẫn Lv.1, mở hộp chọn file lần 2 | Đúng: Lv.37 |
| #3 Enhance/Reforge đồ trong túi, đá nằm trước món đồ | Sai: không có tác dụng | Đúng; Upgrade box vẫn bám đúng món |
| #6 Retry Hunt Insane, máu quái TB wave 1 | Sai: 9.561 → 443 | Đúng: 6.374 → 5.828 |
| #7/#8 Encyclopedia | Sai: mô tả T2 sai | Đúng |
| #10 Save cũ `homa_v640` Lv.42 | Đọc được, chưa có `saveVersion` | Đọc được, chuyển sang `homa_save`, `saveVersion` = 1, giữ khoá cũ |

Không có lỗi JavaScript trong console ở mọi test.

**Lỗi đã biết:** #4, #5 (chờ Q6); #11 (chờ Q9); #12 (gộp vào Q6). Nợ kỹ thuật ở mục 1.4 vẫn còn, sẽ xử lý từ 1.1.0.

### v1.0.0 — Baseline public (14/12/2026) · ✅
**Mục tiêu:** chốt mốc gốc để mọi thay đổi sau này so sánh được, và cho mọi người chơi qua một đường link.

**Liên kết**
- Repo: https://github.com/dothienan245/homa-path-of-heroes
- Chơi: https://dothienan245.github.io/homa-path-of-heroes/
- Release: https://github.com/dothienan245/homa-path-of-heroes/releases/tag/v1.0.0

**Thay đổi**
- chore: nhập `HoMa_v667.html` làm `index.html` (commit gốc, giữ nguyên để so sánh).
- chore(release): đổi số phiên bản hiển thị thành v1.0.0 ở 5 chỗ (title, màn lỗi, màn loading, màn timeout, Main Menu); thêm mục v1.0.0 vào Change Logs trong game.
- docs: giấy phép MIT, README song ngữ, CHANGELOG, `.gitignore`, mẫu báo lỗi, dev note này.
- Bật GitHub Pages: nhánh `main`, thư mục gốc.

**Quyết định và lý do**
- Đánh số lại từ 1.0.0 khi public, để người chơi mới thấy số phiên bản gọn và có nghĩa.
- Gốc là v6.6.7 (Q1); mở hoàn toàn theo MIT (Q2); quy tắc viết tắt/tên đầy đủ (Q4) áp dụng từ bản 1.2.0.

**Ảnh hưởng save:** không; vẫn dùng khoá `homa_v640`. Save gắn theo tên miền, nên người chơi từ bản cũ cần Export rồi Load (đã ghi trong README và Release).

**Ghi chú quy trình:** tag `v1.0.0` được tạo trên web GitHub cùng lúc với Release (chỉ tới commit `690a1ff`), vì môi trường làm việc không cho đẩy tag bằng git. Các bản sau có thể tạo tag theo cùng cách.

**Kiểm thử (14/12/2026, trình duyệt Chromium trên máy tính):** link Pages tải được; tạo nhân vật (Fire + Flame Palm); vào Story, bật AUTO, qua wave 1, đồ rơi vào túi; console không có lỗi.

**Lỗi đã biết:** xem mục 1.3 (10 lỗi) và 1.4 (nợ kỹ thuật). Phát hiện thêm khi thử: một số emoji (icon Mountain Wall, các nút trên header) hiện thành ô vuông trên máy thử, minh chứng cho bản 1.5.0.

**Lịch sử nội bộ trước 1.0.0** (tóm tắt từ changelog trong game)
- v6.6.5: Phantom Severance và Phantom Clone, afterimage; seeded RNG thay toàn bộ `Math.random()`; sửa sách kỹ năng, nút đổi hệ.
- v6.6.6: hệ SPD tier T1–T4 theo vòng; GOAP AI tính điểm kỳ vọng (EV); seed combat ẩn; component EffectBadge.
- v6.6.7: turn order dạng băng chuyền có số vòng; thống kê trận 5 tab theo từng thực thể; `previewDmg` không làm lệch RNG; log Clone ghi rõ kẻ tấn công.

---

## 9. Bản sắc thị giác: đánh giá và định hướng (14/12/2026)

### 9.1 Vì sao game trông "chắp vá" — đo từ mã nguồn v1.0.3

| Chỉ số | HoMa 1.0.3 | Một hệ thống nhất quán thường có |
|---|---|---|
| Mã màu khác nhau viết trong code | **154 mã hex + 137 mã rgba** | 10–16 màu có tên, dùng theo vai trò |
| Cỡ chữ khác nhau | **22 cỡ, từ 6 px đến 48 px**; 173 chỗ dưới 11 px | 5–6 bậc, nhỏ nhất 12 px |
| Kiểu bo góc | 11 giá trị (1–12 px, tròn) | 1–2 giá trị |
| Khối style viết tay (`style={{…}}`) | 653 | Gần 0, dùng class/component |
| Emoji khác nhau | 109 (mỗi hệ điều hành vẽ một kiểu, màu riêng) | 0 ở giao diện; một bộ icon cùng nét |
| Gradient / glow | 28 / 17 | Rất ít, có chủ đích |

Ba nguồn gây chắp vá:
1. **Không có ẩn dụ chất liệu chung.** Nền xanh đen kiểu app hiện đại + chữ serif cổ + emoji hoạt hình + tranh núi thuỷ mặc (1.0.3) + cờ ngũ hành màu neon. Mỗi phần đẹp riêng nhưng thuộc bốn "thế giới" khác nhau.
2. **Màu không theo vai trò.** Mỗi hệ, mỗi độ hiếm, mỗi hiệu ứng, mỗi nút có màu riêng, độ bão hoà cao, nên không có màu nào nổi bật; mắt không biết nhìn vào đâu.
3. **Hình ảnh là emoji.** Emoji mang phong cách của Apple/Google/Microsoft, không phải của game, và khác nhau trên từng máy.

### 9.2 Game tham khảo nhất quán nhờ đâu (chỉ học nguyên tắc, không sao chép)

- **Một chất liệu cho mọi thứ:** giấy cũ (nền, khung), mực tàu (chữ, tranh), ấn son đỏ (nút, icon, điểm nhấn). Bản đồ, bảng trạng thái, nút đều như in trên cùng một tờ giấy.
- **Ít màu, mỗi màu một vai trò:** nâu mực cho chữ, đỏ son cho hành động chính và cảnh báo, vàng đất cho mục đã chọn. Thanh chỉ số dùng màu nhạt, không tranh chỗ với đỏ.
- **Icon cùng một khuôn:** ô vuông đỏ son, hình trắng, kèm chữ phím tắt.
- **Tranh cùng một bút pháp** (thuỷ mặc đơn sắc, một chút màu) cho bản đồ, nhân vật, quái.
- **Lời văn cùng giọng:** tên Hán Việt, câu gợi ý văn vẻ, nhật ký kể như truyện. Chữ cũng là một phần của theme.

### 9.3 Đề xuất cho HoMa — "Thủy Mặc · Ngũ Sắc"

Ẩn dụ: **giấy dó + mực tàu + ấn son + năm màu khoáng của ngũ hành.** Phần riêng của HoMa so với game tham khảo là **ngũ sắc khoáng** gắn với hệ thống ngũ hành vốn là trục chính của gameplay.

**Bảng màu (token đề xuất, theme Giấy):**

| Vai trò | Token | Màu |
|---|---|---|
| Nền giấy / giấy đậm | `--paper` / `--paper-2` | #F1E8D6 / #E4D7BC |
| Mực (chữ chính) / mực nhạt (chữ phụ) | `--ink` / `--ink-2` | #2B2522 / #6B5E52 |
| Đường kẻ khung | `--line` | #B9A888 |
| Ấn son (hành động chính, sát thương, cảnh báo) | `--seal` | #A3271E |
| Kim nhũ (đang chọn, hiếm cao) | `--gilt` | #A8803A |
| Hỏa — chu sa | `--el-fire` | #B5452E |
| Thủy — thanh đại | `--el-water` | #2F5D7C |
| Mộc — lục thạch | `--el-wood` | #4F7A4A |
| Kim — bạch ngân | `--el-metal` | #7C8288 |
| Thổ — hoàng thổ | `--el-earth` | #A67C3D |
| HP (thanh duy nhất) | `--hp` / `--hp-low` | #5E7D4E / #A3271E |

Theme Đêm dùng **cùng tên token**, chỉ đảo giấy ↔ mực (#1C1A17 nền, #E9DFCB chữ). Độ hiếm thể hiện bằng **khung** (viền đơn → kép → góc ấn → viền kim nhũ) thay vì sáu màu chói.

**Chữ:** Noto Serif (đã có) cho thân bài; tiêu đề dùng Noto Serif Display. Một chữ Hán trang trí (ví dụ 道 hoặc 五行) làm logo/ấn; chỉ trang trí, không dùng cho nội dung. Thang chữ: 12 / 14 / 16 / 20 / 28 / 40 px; nhỏ nhất 12 px.

**Khung và khoảng cách:** viền 1 px màu `--line`, thêm một đường chỉ trong (khung kép) cho panel quan trọng; bo góc 2 px (panel) và tròn (ấn tròn); khoảng cách bậc 4/8/12/16/24/32.

**Icon:** một khuôn duy nhất — ô ấn son vuông, hình màu giấy (thanh icon, nút hành động); icon nét mực đơn sắc cho chỗ nhỏ trong chữ. Nguồn: game-icons.net (CC BY 3.0, đổi màu được) hoặc tự vẽ SVG; ghi Credits. Bỏ emoji khỏi giao diện.

**Tranh:** một bút pháp thuỷ mặc đơn sắc + một màu điểm (màu hệ). Nền 10 vùng tương ứng 10 ải; chân dung nhân vật/quái cùng khung tranh. Nguồn chờ Q11.

**Chuyển động:** mực loang khi mở màn (200–300 ms), nét bút quét khi trúng đòn, số sát thương như viết bút lông; có tuỳ chọn giảm hiệu ứng.

**Âm thanh:** cổ cầm, sáo, chiêng nhỏ cho mở bảng/đột phá; nguồn CC0 (freesound).

**Lời văn:** tên Hán Việt (đã có ở 1.0.3); thêm một câu mô tả cho mỗi đồ, kỹ năng, quái; nhật ký trận viết như truyện ("Hung Lang vồ tới, Lôi Trảm chém trả 120").

### 9.4 Việc có thể làm sớm (trước khi có tranh)

1. Gom mọi màu, cỡ chữ, bo góc thành token CSS; đổi theme Giấy/Đêm chỉ bằng token (1.1.0).
2. Thay icon thanh điều hướng và nút hành động bằng ấn son (1.2.0, việc nhỏ, đổi cảm giác ngay).
3. Hạ độ bão hoà màu hệ/độ hiếm sang bảng khoáng sắc; độ hiếm chuyển sang kiểu khung.
4. Thay nền tối bằng nền giấy có vân nhẹ (SVG noise); giữ tranh núi 1.0.3, đổi sang mực đậm.
5. Bỏ cỡ chữ dưới 12 px; Bách khoa dùng thang chữ chung.

### 9.5 Prompt mẫu cho 1.2.0

```text
[VAI TRÒ] Bạn là art director kiêm front-end developer.
[BỐI CẢNH] HoMa 1.1.0 đã có token CSS và component dùng chung. Định hướng: dev note mục 9 (Thủy Mặc · Ngũ Sắc), Q10 = <A/B/C>.
[MỤC TIÊU] Toàn bộ giao diện dùng một chất liệu: giấy – mực – ấn son – ngũ sắc khoáng.
[PHẠM VI]
  Làm: bảng token theme Giấy và Đêm; thang chữ 12–40 px; khung panel đơn/kép; nút và icon dạng ấn son;
       độ hiếm bằng kiểu khung; thay emoji giao diện bằng bộ icon <game-icons.net | tự vẽ>;
       nền giấy có vân; hiệu ứng mực loang và nét bút; trang Credits.
  KHÔNG làm: sao chép hình ảnh, câu chữ hay mã của game tham khảo; dùng asset giấy phép NC hoặc không rõ nguồn.
[RÀNG BUỘC] Tương phản chữ ≥ 4.5:1; nhỏ nhất 12 px; không còn mã màu viết thẳng trong component.
[ĐẦU RA] tokens.css, bộ component, assets/icons, CREDITS.md, ảnh chụp trước/sau mọi màn ở máy tính và điện thoại.
[NGHIỆM THU] Script đo: số mã màu ngoài token = 0, số cỡ chữ ≤ 6, emoji ở giao diện = 0; mọi test e2e đạt.
[DEV NOTE] Ghi mục v1.2.0 với bảng chỉ số trước/sau như mục 9.1.
```
