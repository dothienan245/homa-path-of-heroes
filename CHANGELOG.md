# Changelog

All notable player-facing changes are listed here. Versions follow [Semantic Versioning](https://semver.org/).
Mọi thay đổi người chơi thấy được đều ghi ở đây. Phiên bản theo chuẩn Semantic Versioning.

Detailed development notes / ghi chú phát triển chi tiết: [`docs/GAME_DEV_NOTES.md`](docs/GAME_DEV_NOTES.md)

## [1.0.2] — 2026-12-14

Stats that were shown but had no effect now work. This changes balance: read before updating a long Endless run.
Các chỉ số trước đây chỉ hiển thị nay đã có tác dụng. Bản này thay đổi cân bằng.

### Stats now work / Chỉ số nay có tác dụng
- **Enemy DEF** lowers your damage: × (1 − DEF/(DEF+1200)), at most −50%. Story is barely affected (≤5%); Endless 20 ≈ 9–15%, Endless 40 ≈ 21–32%. **Pierce** ignores part of it; skills with "pierce" ignore all of it. / **DEF của quái** giảm sát thương bạn gây ra (tối đa −50%). Story gần như không đổi; Endless càng sâu càng rõ. **Pierce** xuyên một phần; kỹ năng "pierce" xuyên toàn bộ.
- **Dodge, Counter, Regen, Lifesteal, Damage Reduction, starting Shield** now count from sets, Breakthrough buffs and mastery, with the caps shown in the Encyclopedia. / **Dodge, Counter, Regen, Lifesteal, giảm sát thương, khiên đầu wave** nay tính từ set, buff đột phá và mastery, có giới hạn như Encyclopedia ghi.
- Every **mastery milestone** applies (burn/DoT/heal power, element crit, DEF→ATK, HP shield, armor shred, DoT slow, ATK at high HP). / Mọi **mốc mastery** đều có tác dụng.
- **Faction Hatred** penalties apply. / Penalty **Hatred** của phe có tác dụng.
- **Enhance** raises the main stat by 8%. / **Enhance** tăng main stat 8%.

### Combat / Chiến đấu
- **Enemy debuffs affect you**: stun skips your turn; burn, poison, SPD Down, ATK Down, Heal Block, CR Delay. **RES** lowers their chance (never below 15%); **Fortify** blocks them. / **Hiệu ứng của quái tác động lên bạn**; **RES** giảm tỉ lệ (không dưới 15%); **Fortify** chặn.
- Your own RES no longer lowers your AoE debuff chance. / RES của bạn không còn làm giảm tỉ lệ hiệu ứng AoE của chính bạn.
- Single-target skills apply all their effects (not only stun). / Kỹ năng đánh đơn áp đủ mọi hiệu ứng.
- **CR Push / CR Delay** change the next round's order. / **CR Push / CR Delay** đổi thứ tự vòng sau.
- An enemy can no longer act twice in one round after its speed changes. / Quái không còn đánh hai lần trong một vòng khi tốc độ thay đổi.
- Enemy DEF Up and Heal Block work; status badges show on you and on enemies. / DEF Up và Heal Block của quái có tác dụng; có badge trạng thái trên bạn và trên quái.

### Other / Khác
- **Load** merged into **Import**. / Gộp **Load** vào **Import**.
- Reforging into a different stat converts the value to that stat's scale (no more odd values between flat and % stats). / Reforge sang chỉ số khác quy đổi giá trị theo thang của chỉ số mới.

## [1.0.1] — 2026-12-14

Bug-fix release. No balance changes. / Bản sửa lỗi, không thay đổi cân bằng.

### Fixed / Đã sửa
- AUTO now attacks the target chosen by the GOAP AI. / AUTO đánh đúng mục tiêu do AI GOAP chọn.
- Main-menu **Import** loads the selected save file. / Nút **Import** ở menu chính nạp đúng file save đã chọn.
- **Enhance** and **Reforge** work on gear in the inventory. / **Enhance** và **Reforge** dùng được cho đồ trong túi.
- **Retry Stage** in Hunt keeps the chosen difficulty. / **Retry Stage** ở chế độ Hunt giữ nguyên độ khó đã chọn.
- Encyclopedia shows the T2 upgrade branches the game really uses. / Encyclopedia hiển thị đúng nhánh nâng cấp T2 mà game thực sự dùng.

### Saves / Lưu game
- Saves now use the key `homa_save` and carry a version number. Saves from v1.0.0 and older are read and migrated automatically; the old data is not deleted. / Save dùng khoá `homa_save` và có số phiên bản. Save từ v1.0.0 trở về trước được đọc và chuyển đổi tự động; dữ liệu cũ không bị xoá.
- Load and Import now reject files that are not character saves (for example PvP profiles). / Load và Import từ chối file không phải save nhân vật (ví dụ hồ sơ PvP).

## [1.0.0] — 2026-12-14

First public release (internal build v6.6.7). No gameplay changes.
Bản công khai đầu tiên (bản nội bộ v6.6.7). Không thay đổi lối chơi.

- Published on GitHub with GitHub Pages hosting. / Đưa lên GitHub, chơi qua GitHub Pages.
- In-game version label changed from v6.6.7 to v1.0.0. / Số phiên bản trong game đổi từ v6.6.7 thành v1.0.0.
- Save data is still stored under the same key, so exported saves from v6.6.7 load as before. / Save vẫn dùng khoá cũ; file save export từ v6.6.7 nạp được như trước.
