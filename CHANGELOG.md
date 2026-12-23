# Changelog

Player-facing changes, newest first. **The full list of every version, in English and Vietnamese, is in the game: Settings → 📋 Change Logs.** This file has the large versions in detail and a short line for the rest.
Thay đổi người chơi thấy được, mới nhất ở trên. **Danh sách đầy đủ của mọi phiên bản, bằng tiếng Anh và tiếng Việt, nằm trong game: Cài đặt → 📋 Nhật ký cập nhật.** File này ghi chi tiết các bản lớn và tóm tắt các bản còn lại.

Development notes / ghi chú phát triển: [`docs/GAME_DEV_NOTES.md`](docs/GAME_DEV_NOTES.md)

## [1.1.4b] — 2026-12-23

Fixes and clearer screens. Heroes, the season and its scores stay as they are.
Sửa lỗi và màn hình rõ hơn. Nhân vật, mùa giải và điểm giữ nguyên.

- **Battle / Chiến đấu:** the hero and every creature keep one size in all stages and modes; the bar of a boss stands on the left. / Nhân vật và quái giữ một kích thước ở mọi ải và chế độ; thanh máu trùm nằm bên trái.
- **Hero Board / Bảng Anh Hùng:** one table instead of three, ranked by damage to the season boss. The season boss and duels are locked while another battle is unfinished. The texts say what opens at Endless stage 20. Columns are in place again on small phones. / Một bảng thay cho ba, xếp theo sát thương lên boss mùa. Boss mùa và song đấu tạm khóa khi còn trận dở. Mô tả ghi rõ những gì mở ở ải Vô Tận 20. Các cột đúng chỗ trở lại trên điện thoại nhỏ.
- **Martial Arts / Công pháp:** only the two branches of the next milestone are shown, each with the skill as it would be then. The ? button is round again. / Chỉ hiện hai nhánh của mốc kế tiếp, kèm chiêu sẽ ra sao khi chọn. Nút ? tròn trở lại.
- **Encyclopedia / Bách khoa:** the page of the blessing tree is laid out anew; index buttons have one size. / Trang Cây phúc tinh sắp xếp lại; các nút chỉ mục cùng kích thước.
- **Equipment / Trang bị:** set bonuses have name and pieces on the left, effect on the right. The item window closes when you change tabs with a key. / Hiệu ứng bộ: tên và số món bên trái, hiệu ứng bên phải. Khung thông tin trang bị tự đóng khi chuyển thẻ bằng phím.

## [1.1.4] — 2026-12-23

A new start for everyone, a season boss, rebuilt combat, and a new address. Saves from before 1.1.4 cannot be continued.
Khởi đầu mới cho mọi người, boss mùa, luật chiến đấu làm lại và địa chỉ mới. Bản lưu từ trước 1.1.4 không chơi tiếp được.

### New address / Địa chỉ mới
- The game moved to https://con-duong-anh-hung.do-thienan-contact.workers.dev. The old address opens it by itself and takes your 1.1.4 hero and settings along, in the browser you already play in. / Game chuyển sang địa chỉ trên. Địa chỉ cũ tự mở trang mới và mang nhân vật 1.1.4 cùng cài đặt theo, trong đúng trình duyệt bạn vẫn chơi.

### A new start / Khởi đầu mới
- Every hero begins again, this one time. Heroes from earlier versions, with their names and achievements, are deleted from your browser; settings stay. / Mọi nhân vật bắt đầu lại, chỉ một lần này. Nhân vật từ các bản trước, cùng tên và thành tựu, được xóa khỏi trình duyệt; cài đặt giữ nguyên.

### Season boss / Boss mùa
- The Primal Hollow waits on the Hero Board until the end of 15 January 2027 (Vietnam time). It cannot fall: what counts is the damage you deal before you do. / Thái Hư chờ trên Bảng Anh Hùng tới hết ngày 15/01/2027. Nó bất tử: điều được tính là sát thương gây ra trước khi bạn ngã.
- First place wins a profile picture made for them, given when the season ends. / Người đứng đầu nhận một ảnh hồ sơ vẽ riêng, trao khi mùa kết thúc.
- The server fights every battle again and records its own result. Anyone can watch a hero's best battle. / Máy chủ tự đánh lại mọi trận và chỉ ghi kết quả của chính nó. Ai cũng xem lại được trận tốt nhất của một anh hùng.

### Combat / Chiến đấu
- Factions weigh less: +12% against the one you counter, −8% against the one that counters you (was +28% and −20%). / Khắc hệ nhẹ đi: +12% và −8% (trước là +28% và −20%).
- DEF works by ratio; ATK, SPD, DEF and HP arts share one yardstick; Endless has 5 heavier waves a stage. / DEF tính theo tỉ lệ; công pháp theo ATK, SPD, DEF và HP dùng chung một thước đo; Vô Tận còn 5 đợt nặng hơn mỗi ải.
- One set of skill numbers for Endless, the season boss and duels. Auto is rewritten. / Một bộ số chiêu dùng chung cho Vô Tận, boss mùa và song đấu. Tự động được viết lại.
- Duels follow the ordinary rules; only HP is larger, for both. / Song đấu theo luật thường; chỉ có HP hai bên tăng lên.

### Growth and gear / Phát triển và trang bị
- Blessings are a tree: one of three at every rank-up, changed for free. / Phúc lành là một cây: chọn một trong ba mỗi lần thăng bậc, đổi lại miễn phí.
- Rarity decides the main stat, enhancing adds 8% to every line, reforging lets you choose the new stat. / Phẩm quyết định chỉ số chính, cường hóa cộng 8% mọi dòng, tẩy luyện cho chọn chỉ số mới.
- The bag holds 500 pieces of gear and 150 martial arts. / Túi chứa 500 trang bị và 150 công pháp.

### Interface / Giao diện
- Painted grounds for every mode, and one ruler for every size on the field. / Nền tranh mực cho từng chế độ, và một thước đo chung cho mọi kích thước trên sân.
- A new Martial Arts screen, a Basics section in the Encyclopedia, and a choice of profile pictures. / Màn Công pháp mới, mục Cơ bản trong Bách khoa, và ảnh hồ sơ chọn được.

## 1.0.4 – 1.1.3h — 2026-12-14 to 2026-12-23

| Version | In short | Tóm tắt |
|---|---|---|
| 1.1.3, b–h | Duels fought again by the server; painted gear, monsters and bosses; new battle screen; recovery code | Máy chủ đánh lại mọi trận song đấu; tranh vẽ cho trang bị, quái và boss; màn chiến đấu mới; mã khôi phục |
| 1.1.2, b–f | The Hero Board gets its own tab; first painted sets; play in landscape on phones | Bảng Anh Hùng có thẻ riêng; những bộ trang bị vẽ đầu tiên; chơi màn hình ngang trên điện thoại |
| 1.1.1, b | New name and world (the Five Reaches), hero names, Power, Hero Board and duels | Tên game và thế giới mới (Ngũ Vực), tên anh hùng, Lực chiến, Bảng Anh Hùng và song đấu |
| 1.1.0, b–d | Music and sounds on Vietnamese instruments; optional play data and feedback | Nhạc và âm thanh trên nhạc cụ Việt Nam; dữ liệu chơi tự nguyện và góp ý |
| 1.0.7 – 1.0.9b | Main menu, factions, shop, Hunt systems, enemy intent | Menu chính, các phe, cửa hàng, hệ thống Săn, ý định của quái |
| 1.0.4 – 1.0.6 | One look for the whole game, one Character screen, one table of effects | Một phong cách chung, một màn Nhân vật, một bảng hiệu ứng |

## [1.0.3] — 2026-12-14

New turn system, all skill branches working, a rebuilt interface and a Vietnamese translation. Saves from 1.0.2 load unchanged.
Hệ lượt mới, mọi nhánh kỹ năng có tác dụng, giao diện dựng lại và bản dịch tiếng Việt. Save từ 1.0.2 dùng tiếp bình thường.

### Turn system / Hệ lượt
- **CR gauge replaces rounds.** Every unit fills CR by its SPD; at 100 it acts and drops to 0. Twice the SPD = twice the turns. / **Thanh CR thay cho chia vòng.** SPD nạp CR, đạt 100 thì tới lượt. SPD gấp đôi = số lượt gấp đôi.
- **CR Push / CR Delay** add or remove CR directly (CR can go down to −50). / **Đẩy CR / Lùi CR** cộng hoặc trừ thẳng vào thanh CR (thấp nhất −50).
- **Enemy SPD soft cap**: above 100 only 25% counts. Tuned by simulation so Story and Endless play as hard as in 1.0.2. / **SPD quái có giới hạn mềm**: vượt 100 chỉ tính 25%, cân chỉnh bằng mô phỏng để độ khó giữ như 1.0.2.

### Skills / Kỹ năng
- **Fused (T2) arts** take skill-book upgrades from the shared T2 branch table (option B); the Encyclopedia shows that table. / **Công pháp T2** nâng cấp theo bảng nhánh T2 chung (phương án B); Bách khoa hiển thị đúng bảng này.
- **All 40 upgrade-branch effects work**: extra crit, SPD, dual attack, lifesteal, CR Delay/Push, DEF ignore/shred, Execute, Necrosis, burn/poison duration, Pandemic, multi-debuff, ATK Down, Cleanse, Taunt, Provoke, buff strength/duration, Fortify/Colossus scaling, reflect, heals, Regen, Vampiric, HP cost, **Rebirth/Phoenix Blood (revive once per stage at 30% HP)**, double dodge, Counter, Unbreakable, Phantom branches. / **Cả 40 hiệu ứng nhánh** đều có tác dụng, kể cả **Tái sinh/Phượng Huyết (hồi sinh 1 lần mỗi ải, 30% HP)**.
- Vampiric heals 20% HP per kill (was "full heal", never implemented). / Hấp Huyết hồi 20% HP mỗi lần hạ địch.

### Enemies / Kẻ địch
- Enemies heal when low and raise buffs that are not active (DEF Up; ATK Up +10% for 2 turns; CR Push +30). / Quái hồi máu khi yếu và dùng buff khi chưa có.
- **Provoked** enemies may only basic attack on their next turn. **Taunt** provokes every enemy. / Quái **bị khiêu khích** chỉ được đánh thường ở lượt tới; **Khiêu chiến** khiêu khích toàn bộ địch.
- Hunt bosses use their specials: revive once at 30%, starting shield, second strike, reflect. / Boss Săn dùng kỹ năng đặc biệt: hồi sinh 1 lần, khiên khởi đầu, đánh thêm, phản sát thương.

### Interface / Giao diện
- One row of icons at the top opens **one view at a time**: Battle, Gear (equipment + upgrade + inventory), Character, Martial Arts, Encyclopedia, Settings, Menu. / Một hàng icon trên cùng, mỗi icon mở **một màn hình**.
- New battle screen: large arena (player left, enemies right), turn-order icons, round counter, skill name in the centre, cards for the acting unit and its target with an (i) stat popup, skill buttons, battle log on the right. / Màn chiến đấu mới theo bố cục tham khảo.
- Only HP uses bars; every other stat is a number. Works on phones (icons only, log under the arena). / Chỉ HP dùng thanh; chỉ số khác hiển thị bằng số. Có bố cục điện thoại.
- Keyboard: **1/2/3** cast skills, **Space** goes to the next wave. / Phím **1/2/3** dùng kỹ năng, **Space** sang đợt kế.

### Language / Ngôn ngữ
- Font **Noto Serif** (falls back to Times New Roman). / Font **Noto Serif** (dự phòng Times New Roman).
- **English / Tiếng Việt**, picked on first launch and changeable in Settings. Full names in Vietnamese, stat abbreviations in English (ATK, DEF, HP, SPD, CRT, CDM, EFF, RES). The developer history before 1.0.0 in Change Logs stays English. / **Tiếng Anh / Tiếng Việt**, chọn khi mở lần đầu, đổi trong Cài đặt. Tên đầy đủ tiếng Việt, viết tắt chỉ số giữ tiếng Anh.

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
