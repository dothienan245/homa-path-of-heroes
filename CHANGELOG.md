# Changelog

All notable player-facing changes are listed here. Versions follow [Semantic Versioning](https://semver.org/).
Mọi thay đổi người chơi thấy được đều ghi ở đây. Phiên bản theo chuẩn Semantic Versioning.

Detailed development notes / ghi chú phát triển chi tiết: [`docs/GAME_DEV_NOTES.md`](docs/GAME_DEV_NOTES.md)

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
