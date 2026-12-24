# Con đường Anh Hùng · Path of Heroes

Game nhập vai đánh theo lượt trên trình duyệt, thiên về chữ và số. Chủ dự án: Đỗ Thiên Ân. **Luôn trả lời bằng tiếng Việt**, ngắn, nói thẳng kết quả.

- Trang game: https://con-duong-anh-hung.do-thienan-contact.workers.dev (Cloudflare tự dựng từ nhánh `main`)
- Trang cũ: https://dothienan245.github.io/homa-path-of-heroes/ — **không được tắt**, nó chuyển người chơi cũ sang trang mới
- Máy chủ: Worker `homa-telemetry` + cơ sở dữ liệu D1 `homa-telemetry` (Bảng Anh Hùng, song đấu, boss mùa, mã khôi phục, dữ liệu chơi)
- Kho mã này **công khai**. Không ghi mật khẩu, khoá, dữ liệu hay địa chỉ IP của người chơi vào bất cứ file nào.

## Cách làm việc với chủ dự án

- Ân chỉ đưa yêu cầu. **Claude tự gom yêu cầu và quyết định khi nào đủ cho một bản cập nhật.** Mỗi lần nhận yêu cầu, báo nó thuộc bản nào và danh sách đang chờ.
- **Đánh số phiên bản:** đuôi chữ (v1.1.5c) = không ảnh hưởng gameplay. Đuôi số (v1.1.6) = có tác động tới gameplay.
- Lỗi nặng (mất save, không vào được game, máy chủ sắp ngừng) thì sửa và ra bản ngay, không chờ gom.
- Chỉ hỏi khi thật sự cần. Còn lại chọn mặc định hợp lý rồi nói rõ đã chọn gì.
- Hỏi trước, nêu đúng tên việc, khi: xoá hoặc đổi dữ liệu người chơi không hoàn lại được, xoá release/thẻ/bảng, đổi luật đang có người dùng.
- Không bao giờ nhập mật khẩu thay Ân. Với D1 chỉ chạy lệnh đọc (`SELECT`), trừ khi được cho phép cụ thể.
- Luôn nói rõ bản đó **có cần dán lại `worker.js` hay không**.

## Lệnh

```bash
npm install                      # một lần: Babel cho bước đóng gói
node tools/build.js              # src/ → index.html
node tools/build_worker.js       # src/engine + server/worker.src.js → server/worker.js
python3 -m http.server 8765      # chạy thử tại http://localhost:8765

# chuẩn bị test, một lần
cd tests/e2e && npm install && pip install playwright && python3 -m playwright install chromium

python3 tests/e2e/tests.py              # toàn bộ, khoảng 15 phút: chạy nền, ghi ra file
python3 tests/e2e/tests.py "1.1.5b"     # chỉ các mục có tên chứa chuỗi này
python3 tests/e2e/move.py               # chuyển từ trang cũ sang trang mới
cd tests/server && for t in lean era reset retire restore duels season; do python3 $t.py; done
```

- Test đọc bản đã đóng gói, nên **đóng gói cả hai file trước khi test**. Test máy chủ cần Node 22 trở lên (`node:sqlite`).
- `localhost:8765` vẫn gọi **máy chủ thật**. Khi thử tay, đừng đồng ý chia sẻ dữ liệu chơi, kẻo nhân vật thử lên bảng.

## Cấu trúc

| Chỗ | Là gì |
|---|---|
| `src/files.json` | Thứ tự ghép file. Tạo file mới thì phải thêm vào đây. Mọi file dùng chung một phạm vi, không có `import` |
| `src/engine/` | Luật chiến đấu, dùng chung cho trình duyệt và máy chủ |
| `src/ui/`, `src/css/` | Giao diện React 18 (JSX, không có router hay thư viện khác). `ui/app.jsx` giữ trạng thái chung |
| `src/state/` | Bản lưu, túi đồ, chuyển đổi save cũ |
| `src/net/` | `telemetry.js` (dữ liệu chơi, sự đồng ý), `board.js` (bảng, boss mùa, bản sao save) |
| `src/i18n/` | Bản dịch. Chữ trong mã viết bằng tiếng Anh, tiếng Anh là khoá |
| `server/worker.src.js` | Mã máy chủ. `server/schema.sql` là lược đồ, `queries.sql` là các câu hỏi hay dùng |
| `index.html`, `server/worker.js` | **File sinh ra, không sửa tay**, nhưng có commit |
| `assets/` | Ảnh, âm thanh, phông biểu tượng (`tools/icon_marks.py` dựng từ `tools/marks/`) |
| `docs/GAME_DEV_NOTES.md` | Sổ tay lịch sử. Mục 11 tả hiện trạng tại v1.1.4b; phần mới hơn xem nhật ký trong game và file này |

## Quy tắc kỹ thuật dễ vấp

**Engine phải ra cùng kết quả ở mọi nơi.** Máy chủ đánh lại trận từ thẻ nhân vật + hạt giống + chuỗi chiêu. Trong `src/engine/` không dùng `Date`, `document`, `localStorage`, `Math.random`, `Math.exp/log/sin…` (`tools/engine_bundle.js` sẽ báo lỗi).

**Đổi luật chiến đấu** (kết quả một trận có thể khác đi) thì:
1. tăng `ENGINE_VER` trong `src/engine/pvp.js` (game cũ sẽ bị từ chối ghi boss mùa và song đấu, trận dở bị bỏ);
2. cân nhắc làm trống bảng: `PVP_SEASON` (pvp.js) và `SEASON` (worker.src.js) phải giống nhau; cất bảng cũ sang bảng khác tên theo mẫu `resetReady`, không xoá;
3. dán lại `worker.js`. Chỉ đổi giao diện thì không cần tăng hay dán.

**Bản lưu.** Mọi đường nạp save đều qua `migrateSave` (`src/state/save.js`). Cần đổi save thì thêm một dấu riêng như `bal` trong `rebalance.js`. **Không tăng `ERA`**: nó xoá toàn bộ nhân vật của người chơi. Phải thử với save cũ thật.

**Chữ mới** phải có bản tiếng Việt trong `src/i18n/vi-<phiên bản>.js` (nhớ thêm vào `files.json`). Chuỗi có số thì dùng `I18N_VI_NUM` với `#`. Mô tả chiêu và nhánh được sinh từ con số trong `ui/skill-text.js`, không viết tay.

**Hạn mức gói miễn phí của Cloudflare** (đặt lại lúc 07:00 giờ Việt Nam):
- 100.000 lượt gọi máy chủ mỗi ngày, D1 5 triệu dòng đọc và 100.000 dòng ghi mỗi ngày, 0,5 GB nhật ký Observability mỗi ngày.
- Mọi lệnh gọi máy chủ phải **có khoảng chờ khi bị từ chối**, gom nhiều việc vào một lần gọi, và không quét cả bảng. `tests/server/lean.py` canh việc này.
- Từ v1.1.5c game gửi kèm `g` (số phiên bản) khi gọi máy chủ. Nơi gọi không có `g` là trang cũ còn mở: máy chủ bắt nó chờ 15 phút sau 60 lần vượt ải hoặc 100 sự kiện trong một giờ.
- Từng có hai sự cố: đếm sự kiện quét cả bảng (v1.1.4e), và vòng lặp gọi lại khi máy chủ không nhận ra sự đồng ý (v1.1.5c).

**Chống gian lận.** Không tin con số trình duyệt gửi lên. Thẻ nhân vật được kiểm ở `cardProblem`; trang bị và công pháp phải từng xuất hiện trong một lần vượt ải đã ghi.

**Trang công khai** phục vụ cả thư mục gốc, trừ những gì có trong `.assetsignore`. Thêm thư mục không thuộc game thì phải ghi vào đó.

## Quy tắc thiết kế

- Đây là game chữ: **chỉ hiện thông tin thật sự quan trọng**, không thêm dòng giải thích điều người chơi tự hiểu.
- Bố cục phải dùng được trên máy tính và điện thoại; điện thoại **chỉ chơi ngang**. Kiểm tra bằng ảnh chụp cả hai, tối thiểu 1440×900 và 844×390, thêm 1024×768 cho máy tính bảng.
- **Không đổi tên công pháp và chiêu thức.** Hỏi trước khi tạo hiệu ứng mới.
- Game khác (Vạn Kiếp Tu Tiên, Epic Seven, Civilization VI…) chỉ để học nguyên tắc, không chép chữ, hình hay số.
- Hai giao diện màu: Giấy Dó (mặc định, sáng) và Kim Dạ (tối). Màu lấy từ biến trong `src/css/tokens.css` và `theme.css`.
- Phẩm chất chỉ thể hiện bằng màu và nhãn. Hệ số chất lượng của từng dòng trang bị là số ẩn, không hiện.
- Hình nhân vật và quái là ảnh tĩnh phong cách thuỷ mặc, không vẽ nét mặt. Chiều cao trên sân theo mét thật (`PERSON_M` trong `ui/field.jsx`).
- Phúc tinh chỉ đổi chỉ số và cơ chế riêng, không đổi chiêu. Không có yếu tố may rủi, nên dùng được trong song đấu.
- Cân bằng dựa trên mô phỏng bằng chính engine, và so với bản đang chạy. Thử cả nhân vật thường lẫn nhân vật chuyên một hướng (ví dụ sát thương theo lượt), vì thử một kiểu dễ bỏ sót chiêu quá mạnh.

## Phát hành

1. Đổi số phiên bản ở: `src/page.html` (tiêu đề), `src/ui/settings.jsx`, `src/ui/app.jsx`, `package.json` (đuôi chữ viết `1.1.5-c`), mục mới đầu `src/ui/changelog.jsx`, dòng đầu `server/worker.src.js` nếu máy chủ đổi, và chỗ so `CHANGE_LOGS[0].ver` trong `tests/e2e/tests.py`.
2. Đóng gói cả hai file, chạy toàn bộ test.
3. Commit ở `dev`, gộp vào `main` bằng `git merge --no-ff dev -m "Release vX"`, đẩy cả hai, rồi quay lại `dev`.
4. Chờ bước dựng của Cloudflare xong, so SHA-256 của `index.html` trên trang thật với bản trong repo.
5. Nếu cần: đưa Ân `server/worker.js` để dán vào Worker `homa-telemetry` rồi bấm Deploy, ngay sau bước 3.
6. Chuẩn bị release đầy đủ bằng tiếng Việt để **Ân chỉ bấm Publish** (ví dụ `gh release create vX --target main --draft --notes-file …`).
7. Kiểm tra lại: bảng, máy chủ, thẻ.

- Bản nhỏ **không commit file `.md`** trừ khi Ân yêu cầu; nội dung cập nhật nằm trong Nhật ký cập nhật của game.
- Commit chỉ khi phát hành hoặc khi được yêu cầu.

## Hiện trạng (24/12/2026, v1.1.5c)

- Mùa 1 của boss mùa kết thúc lúc 23:59 ngày 15/01/2027 (`SEASON.end` trong `src/engine/season.js`). Ảnh hạng nhất chỉ mở sau đó, và chỉ được trao khi người thắng mở game sau hạn.
- v1.1.5b làm lại chiêu dung hợp: chiêu của công pháp chính + một hiệu ứng của công pháp phụ (`src/engine/fused.js`), bảng nhánh ở `src/engine/branches.js`. Bảng cũ cất ở các bảng `*_1_1_5`.

**Đang chờ, chưa làm khi chưa được yêu cầu:**
- Đuôi chữ: 36 biểu tượng chiêu thức vẽ riêng; thay dần biểu tượng mượn.
- Đuôi số: tẩy luyện từ lần hai chỉ chọn giữa thuộc tính ban đầu và thuộc tính của lần đầu, cách tính số giữ nguyên.
- Cần Ân quyết: chiêu Kích nổ không mạnh lên theo phẩm chất công pháp.
- Ý tưởng để sau: truyện theo nhân vật (mới duyệt truyện hệ Hoả), huân chương và chân dung theo bậc, nhiệm vụ phe, tên miền riêng, tài khoản.

**Hạn chế đã biết:** chưa thử trên Safari và Firefox; React tải từ unpkg nên lần mở đầu cần mạng; README còn ghi phiên bản 1.1.4b.

Khi một bản mới ra hoặc một quy tắc đổi, cập nhật lại mục Hiện trạng và quy tắc liên quan trong file này.
