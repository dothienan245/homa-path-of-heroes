# Path of Heroes · Con đường Anh Hùng

**▶ Play / Chơi ngay:** https://con-duong-anh-hung.do-thienan-contact.workers.dev

[English](#english) · [Tiếng Việt](#tiếng-việt)

---

## English

Path of Heroes (earlier called HoMa) is a turn-based RPG that runs in the browser. Join one of the five factions, learn a martial art, then fight through waves of enemies while you gather gear, fuse martial arts, climb the ranks and pick blessings on the way.

Current version: **1.1.6e** (26 December 2026).

### Features
- **Modes:** Story (10 stages), Endless, 4 Hunt zones with 4 difficulties each, duels against heroes from the Hero Board, and the season boss.
- **Season boss:** the Primal Hollow, until the end of 15 January 2027 (Vietnam time). It cannot fall; the damage you deal before you do is your score. First place wins a profile picture made for them.
- **Hero Board:** one ranking, by damage to the season boss; Endless progress stands beside it. Open a hero to see their build in outline and watch their best boss battle.
- **Opens at Endless stage 20:** the Hero Board, duels and the season boss. A place on the board and duels also need shared play data; without it, battles with the season boss are only practice.
- **Five factions:** Fire, Water, Wood, Metal and Earth. You deal 12% more to the one you counter and 8% less to the one that counters you.
- **Martial arts:** 12 arts with upgrade branches, and fusion into Tier 2 skills.
- **Equipment:** 6 slots, 6 rarities, 13 sets, enhancing, reforging to a stat you choose, and a Gear Advisor.
- **Blessings:** a tree; every rank-up offers one blessing out of three, and picks can be changed for free.
- **Also:** an Encyclopedia with tables worked out from the game itself, an Auto mode you can set up, battle reports, music on Vietnamese instruments, English and Vietnamese.

### How to play
- Open the link above. Nothing to install; you need to be online when the page loads.
- The game is made for computers and for phones held sideways.
- Pick English or Vietnamese on the first visit; change it later in **Settings**.
- Keys: **1 2 3** use skills, **Space** goes to the next wave, **Q W E R T Y U** open the seven tabs.

### Your hero and your save
- Your progress is kept in your browser, for this address only. **Export save** and **Import save** in Settings on the main menu save it to a file and bring it back.
- If you share play data, the server also keeps a copy of your save, and your **recovery code** brings the hero back on another device. Nothing is sent unless you agree; you can stop, or delete everything you sent, in **Settings → Play data**.
- **The game has moved.** The old address (`dothienan245.github.io/homa-path-of-heroes`) opens the new one by itself and takes your 1.1.4 hero and settings along. Use the same browser as before.
- **1.1.4 is a new start.** Heroes from before 1.1.4, with their names and achievements, are deleted from your browser; your settings stay. If you shared play data, the server keeps it to balance the game, and you can delete it in **Settings → Play data**.

### Report a bug
Use **Feedback** in the game, or open an [Issue](https://github.com/dothienan245/homa-path-of-heroes/issues/new/choose) with the game version, your device and browser, and the steps to see the problem again.

### Development
The game is one built `index.html` and the folder `assets/`. The source is in `src/`.

```bash
npm install                    # once: Babel, used by the build
node tools/build.js            # src/ → index.html
node tools/build_worker.js     # src/engine + server/worker.src.js → server/worker.js
python3 -m http.server 8765    # then open http://localhost:8765
```

- Development notes: [`docs/GAME_DEV_NOTES.md`](docs/GAME_DEV_NOTES.md) (Vietnamese)
- Tests: [`tests/e2e/README.md`](tests/e2e/README.md)
- Changes: [`CHANGELOG.md`](CHANGELOG.md), and **Change Logs** in the game for every version in full

### License
© 2026 Đỗ Thiên Ân. All rights reserved — see [LICENSE](LICENSE).

---

## Tiếng Việt

Con đường Anh Hùng (tên cũ: HoMa) là game nhập vai đánh theo lượt, chơi ngay trên trình duyệt. Bạn gia nhập một trong năm phe, học một môn công pháp, rồi vượt qua từng đợt quái; trên đường đi bạn nhặt trang bị, dung hợp công pháp, thăng bậc và chọn phúc lành.

Phiên bản hiện tại: **1.1.6e** (26/12/2026).

### Tính năng
- **Chế độ chơi:** Cốt truyện (10 ải), Vô Tận, 4 vùng Săn với 4 độ khó mỗi vùng, song đấu với anh hùng trên Bảng Anh Hùng, và boss mùa.
- **Boss mùa:** Thái Hư, tới hết ngày 15/01/2027 (giờ Việt Nam). Nó bất tử; điểm của bạn là sát thương gây ra trước khi ngã. Người đứng đầu nhận một ảnh hồ sơ vẽ riêng.
- **Bảng Anh Hùng:** một bảng duy nhất, xếp theo sát thương lên boss mùa, có ghi kèm ải Vô Tận. Mở một anh hùng để xem sơ lược cách họ xây dựng nhân vật và xem lại trận đánh boss tốt nhất.
- **Mở ở ải Vô Tận 20:** Bảng Anh Hùng, song đấu và boss mùa. Riêng ghi danh và song đấu cần chia sẻ dữ liệu chơi; nếu không, trận boss mùa chỉ là đánh tập.
- **Năm phe:** Hỏa, Thủy, Mộc, Kim, Thổ. Bạn gây thêm 12% sát thương lên phe mình khắc và giảm 8% với phe khắc mình.
- **Công pháp:** 12 môn có nhánh nâng cấp, dung hợp được thành chiêu bậc 2.
- **Trang bị:** 6 ô, 6 phẩm, 13 bộ, cường hóa, tẩy luyện ra chỉ số bạn chọn, và Cố vấn trang bị.
- **Phúc lành:** một cây phúc tinh; mỗi lần thăng bậc chọn một trong ba, đổi lại miễn phí.
- **Ngoài ra:** Bách khoa có bảng tính thẳng từ game, chế độ Tự động chỉnh được, báo cáo trận đấu, nhạc trên nhạc cụ Việt Nam, tiếng Anh và tiếng Việt.

### Cách chơi
- Mở đường link ở đầu trang. Không cần cài đặt; cần có mạng khi tải trang.
- Game dành cho máy tính và điện thoại cầm ngang.
- Chọn tiếng Anh hoặc tiếng Việt khi mở lần đầu, đổi lại trong **Cài đặt**.
- Phím tắt: **1 2 3** dùng chiêu, **Space** sang đợt kế, **Q W E R T Y U** mở bảy thẻ.

### Nhân vật và bản lưu
- Tiến trình nằm trong trình duyệt của bạn, riêng cho địa chỉ này. **Xuất tệp lưu** và **Nhập tệp lưu** trong Cài đặt ở màn chính để lưu ra tệp và lấy lại.
- Nếu bạn chia sẻ dữ liệu chơi, máy chủ giữ thêm một bản lưu, và **mã khôi phục** đưa nhân vật về trên máy khác. Không có gì được gửi khi bạn chưa đồng ý; muốn dừng hoặc xóa hết dữ liệu đã gửi thì vào **Cài đặt → Dữ liệu chơi**.
- **Game đã chuyển nhà.** Địa chỉ cũ (`dothienan245.github.io/homa-path-of-heroes`) tự mở địa chỉ mới và mang nhân vật 1.1.4 cùng cài đặt của bạn theo. Hãy dùng đúng trình duyệt bạn vẫn chơi.
- **Bản 1.1.4 là một khởi đầu mới.** Nhân vật từ trước 1.1.4, cùng tên và thành tựu, được xóa khỏi trình duyệt của bạn; cài đặt được giữ nguyên. Nếu bạn từng chia sẻ dữ liệu chơi, máy chủ giữ lại để cân bằng game, và bạn xóa được trong **Cài đặt → Dữ liệu chơi**.

### Báo lỗi
Dùng mục **Góp ý** trong game, hoặc tạo một [Issue](https://github.com/dothienan245/homa-path-of-heroes/issues/new/choose), ghi rõ phiên bản game, thiết bị, trình duyệt và các bước để gặp lại lỗi.

### Phát triển
Game gồm một file `index.html` đã đóng gói và thư mục `assets/`. Mã nguồn nằm trong `src/`; các lệnh đóng gói và chạy thử ở phần tiếng Anh phía trên.

- Sổ tay phát triển: [`docs/GAME_DEV_NOTES.md`](docs/GAME_DEV_NOTES.md)
- Kiểm thử: [`tests/e2e/README.md`](tests/e2e/README.md) (tiếng Anh)
- Thay đổi: [`CHANGELOG.md`](CHANGELOG.md), và **Nhật ký cập nhật** trong game cho mọi phiên bản

### Giấy phép
© 2026 Đỗ Thiên Ân. Bảo lưu mọi quyền — xem [LICENSE](LICENSE).
