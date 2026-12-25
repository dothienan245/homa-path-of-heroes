# Con đường Anh Hùng · Path of Heroes

Game nhập vai đánh theo lượt trên trình duyệt, thiên về chữ và số. Chủ dự án: Đỗ Thiên Ân. **Luôn trả lời bằng tiếng Việt**, ngắn, nói thẳng kết quả.

- Trang game **và máy chủ**: https://con-duong-anh-hung.do-thienan-contact.workers.dev — một Worker `con-duong-anh-hung`, Cloudflare tự dựng từ nhánh `main` theo `wrangler.jsonc`
- Trang cũ: https://dothienan245.github.io/homa-path-of-heroes/ — **không được tắt**, nó chuyển người chơi cũ sang trang mới
- Dữ liệu: D1 `homa-telemetry` (Bảng Anh Hùng, song đấu, boss mùa, mã khôi phục, dữ liệu chơi)
- Worker cũ `homa-telemetry` chỉ còn chuyển tiếp (`server/forward.js`) cho tab game cũ. **Không dán máy chủ thật vào đó nữa**: hai bản máy chủ cùng ghi một D1 có thể đặt lại bảng. Chỉ xoá khi Ân đồng ý.
- Kho mã này **công khai**. Không ghi mật khẩu, khoá, dữ liệu hay địa chỉ IP của người chơi vào bất cứ file nào.

## Cách làm việc với chủ dự án

- Ân chỉ đưa yêu cầu. **Claude tự gom yêu cầu và quyết định khi nào đủ cho một bản cập nhật.** Mỗi lần nhận yêu cầu, báo nó thuộc bản nào và danh sách đang chờ.
- **Đánh số phiên bản:** đuôi chữ (v1.1.5c) = không ảnh hưởng gameplay. Đuôi số (v1.1.6) = có tác động tới gameplay.
- Lỗi nặng (mất save, không vào được game, máy chủ sắp ngừng) thì sửa và ra bản ngay, không chờ gom.
- Chỉ hỏi khi thật sự cần. Còn lại chọn mặc định hợp lý rồi nói rõ đã chọn gì.
- Hỏi trước, nêu đúng tên việc, khi: xoá hoặc đổi dữ liệu người chơi không hoàn lại được, xoá release/thẻ/bảng, đổi luật đang có người dùng.
- Không bao giờ nhập mật khẩu thay Ân. Với D1 chỉ chạy lệnh đọc (`SELECT`), trừ khi được cho phép cụ thể.
- Từ v1.1.5d không còn dán tay `worker.js`: đẩy `main` là trang và máy chủ cùng lên. **Vì vậy test máy chủ phải đạt hết trước khi đẩy `main`.**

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
cd tests/server && for t in lean era reset retire restore duels season record devices verify board; do python3 $t.py; done
python3 joined.py                       # trang + máy chủ + Worker chuyển tiếp, chạy bằng wrangler như trên Cloudflare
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
| `wrangler.jsonc` | Khai báo Worker: tệp tĩnh, `server/worker.js`, D1, nhật ký. Sửa trên Cloudflare sẽ bị lần dựng sau ghi đè |
| `server/worker.src.js` | Mã máy chủ. `server/schema.sql` là lược đồ, `queries.sql` là các câu hỏi hay dùng |
| `index.html`, `server/worker.js` | **File sinh ra, không sửa tay**, nhưng có commit |
| `assets/lib/` | React 18.3.1 và phông Noto Serif. Trình duyệt giữ một năm: đổi nội dung thì **đổi tên tệp** |
| `assets/` | Ảnh, âm thanh, phông biểu tượng (`tools/icon_marks.py` dựng từ `tools/marks/`) |
| `docs/GAME_DEV_NOTES.md` | Sổ tay lịch sử. Mục 11 tả hiện trạng tại v1.1.4b; phần mới hơn xem nhật ký trong game và file này |

## Quy tắc kỹ thuật dễ vấp

**Engine phải ra cùng kết quả ở mọi nơi.** Máy chủ đánh lại trận từ thẻ nhân vật + hạt giống + chuỗi chiêu. Trong `src/engine/` không dùng `Date`, `document`, `localStorage`, `Math.random`, `Math.exp/log/sin…` (`tools/engine_bundle.js` sẽ báo lỗi).

**Đổi luật chiến đấu** (kết quả một trận có thể khác đi) thì:
1. tăng `ENGINE_VER` trong `src/engine/pvp.js` (game cũ sẽ bị từ chối ghi boss mùa và song đấu, trận dở bị bỏ);
2. cân nhắc làm trống bảng: `PVP_SEASON` (pvp.js) và `SEASON` (worker.src.js) phải giống nhau; cất bảng cũ sang bảng khác tên theo mẫu `resetReady`, không xoá;
3. đóng gói lại `server/worker.js`. Chỉ đổi giao diện thì không cần tăng `ENGINE_VER`.

**Bản lưu.** Mọi đường nạp save đều qua `migrateSave` (`src/state/save.js`). Cần đổi save thì thêm một dấu riêng như `bal` trong `rebalance.js` (nay là 2). **Không tăng `ERA`**: nó xoá toàn bộ nhân vật của người chơi. Phải thử với save cũ thật.

**Chữ mới** phải có bản tiếng Việt trong `src/i18n/vi-<phiên bản>.js` (nhớ thêm vào `files.json`). Chuỗi có số thì dùng `I18N_VI_NUM` với `#`. Mô tả chiêu và nhánh được sinh từ con số trong `ui/skill-text.js`, không viết tay.

**Hạn mức gói miễn phí của Cloudflare** (đặt lại lúc 07:00 giờ Việt Nam):
- 100.000 lượt gọi máy chủ mỗi ngày, D1 5 triệu dòng đọc và 100.000 dòng ghi mỗi ngày, 0,5 GB nhật ký Observability mỗi ngày.
- Mọi lệnh gọi máy chủ phải **có khoảng chờ khi bị từ chối**, gom nhiều việc vào một lần gọi, và không quét cả bảng. `tests/server/lean.py` canh việc này.
- Từ v1.1.5c game gửi kèm `g` (số phiên bản) khi gọi máy chủ. Nơi gọi không có `g` là trang cũ còn mở: máy chủ bắt nó chờ 15 phút sau 60 lần vượt ải hoặc 100 sự kiện trong một giờ.
- Tệp tĩnh miễn phí, không tính vào 100.000 lượt. Chỉ đường dẫn không trùng tệp nào mới gọi máy chủ.
- Mọi câu trả lời có `gv` (phiên bản game của máy chủ). Tab cũ hơn sẽ hiện nút "Có bản mới · Tải lại". Xem nhanh bản đang chạy: `/config`.
- Cloudflare dựng cả nhánh `dev` thành bản xem thử, cố ý **không nối D1** (`previews` trong `wrangler.jsonc`); máy chủ cũng chỉ trả lời ở các địa chỉ trong `HOSTS`. Khối `previews` phải có, thiếu thì `dev` dựng lỗi.
- Từng có hai sự cố: đếm sự kiện quét cả bảng (v1.1.4e), và vòng lặp gọi lại khi máy chủ không nhận ra sự đồng ý (v1.1.5c).

**Chống gian lận.** Không tin con số trình duyệt gửi lên. Thẻ nhân vật được kiểm ở `cardProblem`; để lên bảng, trang bị và công pháp phải từng xuất hiện trong một lần vượt ải đã ghi hoặc một trận boss mùa đã kiểm tra. Mã nhận dạng trang bị trong lượt vượt ải do trình duyệt gửi, nên quy tắc này không chặn được save bị sửa.

**Trang công khai** phục vụ cả thư mục gốc, trừ những gì có trong `.assetsignore`. Thêm thư mục không thuộc game thì phải ghi vào đó.

## Quy tắc thiết kế

- Đây là game chữ: **chỉ hiện thông tin thật sự quan trọng**, không thêm dòng giải thích điều người chơi tự hiểu.
- Bố cục phải dùng được trên máy tính và điện thoại; điện thoại **chỉ chơi ngang**. Kiểm tra bằng ảnh chụp cả hai, tối thiểu 1440×900 và 844×390, thêm 1024×768 cho máy tính bảng.
- **Không đổi tên công pháp và chiêu thức.** Hỏi trước khi tạo hiệu ứng mới.
- Game khác (Vạn Kiếp Tu Tiên, Epic Seven, Civilization VI…) chỉ để học nguyên tắc, không chép chữ, hình hay số.
- Hai giao diện màu: Giấy Dó (mặc định, sáng) và Kim Dạ (tối). Màu lấy từ biến trong `src/css/tokens.css` và `theme.css`.
- **Cửa sổ (từ v1.1.6b):** mọi cửa sổ dựng bằng `Win` (`src/ui/win.jsx`, `src/css/win.css`), không tự viết `.modal`. Bốn cỡ: `s` 440 (câu hỏi, ghi chú ngắn), `m` 600 (biểu mẫu, kết quả), `l` 840 (hai cột, danh sách dài), `xl` 1080 (cả một hệ thống). Trên điện thoại `s` và `m` giữ nguyên, `l` và `xl` rộng hết màn hình. Tiêu đề bên trái, nút ? cạnh nó, ✕ góc phải, nút bấm ở chân bên phải, nút chính đứng cuối. Ở 844×390 chỉ Nhật ký, Ghi công và Trợ giúp được phép cuộn.
- **Mô tả trên điện thoại:** bỏ bằng lớp `ph-x`, nhưng nội dung đó phải có trong Bách khoa.
- **Chữ tiếng Việt:** viết cho người chưa biết gì về game, câu ngắn, nói việc cần làm. Viết hoa đầu câu và tên riêng, không viết hoa giữa câu (Vô tận, boss, boss mùa, đá hoán hệ). Một từ cho một thứ: boss (không dùng trùm), phân rã, phúc tinh, chiêu, độ hiếm, chỉ số, màn chính. Không đặt biểu tượng cảm xúc ở tiêu đề, thông báo (`flash`) hay nút điều hướng.
- Phẩm chất chỉ thể hiện bằng màu và nhãn. Hệ số chất lượng của từng dòng trang bị là số ẩn, không hiện.
- Hình nhân vật và quái là ảnh tĩnh phong cách thuỷ mặc, không vẽ nét mặt. Chiều cao trên sân theo mét thật (`PERSON_M` trong `ui/field.jsx`).
- Phúc tinh chỉ đổi chỉ số và cơ chế riêng, không đổi chiêu. Không có yếu tố may rủi, nên dùng được trong song đấu.
- Cân bằng dựa trên mô phỏng bằng chính engine, và so với bản đang chạy. Thử cả nhân vật thường lẫn nhân vật chuyên một hướng (ví dụ sát thương theo lượt), vì thử một kiểu dễ bỏ sót chiêu quá mạnh.

## Phát hành

1. Đổi số phiên bản ở: `src/page.html` (tiêu đề), `src/ui/settings.jsx`, `src/ui/app.jsx`, `package.json` (đuôi chữ viết `1.1.5-c`), mục mới đầu `src/ui/changelog.jsx`, dòng đầu `server/worker.src.js` nếu máy chủ đổi, phiên bản trong `README.md`, và chỗ so `CHANGE_LOGS[0].ver` trong `tests/e2e/tests.py`.
2. Đóng gói cả hai file, chạy toàn bộ test.
3. Commit ở `dev`, gộp vào `main` bằng `git merge --no-ff dev -m "Release vX"`, đẩy cả hai, rồi quay lại `dev`.
4. Chờ bước dựng của Cloudflare xong, so SHA-256 của `index.html` trên trang thật với bản trong repo.
5. Mở `/config` trên trang thật: `gv` phải đúng phiên bản mới; `/b/board` phải trả lời.
6. Chuẩn bị release đầy đủ bằng tiếng Việt để **Ân chỉ bấm Publish** (ví dụ `gh release create vX --target main --draft --notes-file …`).
7. Kiểm tra lại: bảng, máy chủ, thẻ.

- Bản nhỏ **không commit file `.md`** trừ khi Ân yêu cầu (ngoại lệ: `CLAUDE.md` và số phiên bản trong `README.md`); nội dung cập nhật nằm trong Nhật ký cập nhật của game.
- Commit chỉ khi phát hành hoặc khi được yêu cầu.

## Hiện trạng (25/12/2026, v1.1.6c)

- Mùa 1 của boss mùa kết thúc lúc 23:59 ngày 15/01/2027 (`SEASON.end` trong `src/engine/season.js`). Ảnh hạng nhất chỉ mở sau đó, và chỉ được trao khi người thắng mở game sau hạn.
- v1.1.5b làm lại chiêu dung hợp: chiêu của công pháp chính + một hiệu ứng của công pháp phụ (`src/engine/fused.js`), bảng nhánh ở `src/engine/branches.js`. Bảng cũ cất ở các bảng `*_1_1_5`.
- v1.1.6: chọn ải Vô tận để đánh lại tối đa 20 lượt (`run.farm`, `farmRun` trong `src/engine/run.js`, màn chọn ở `src/ui/stage-pick.jsx`); tiến độ leo ải `endlessAt` không đổi theo chuỗi đánh lại. Bảng độ hiếm riêng cho trang bị và công pháp (`rarityRow` trong `gear.js`), món boss luôn rơi từ ải 50 (`lootMain` trong `loot.js`): Bách khoa và màn chọn ải đọc thẳng hai hàm này, đừng chép số. Chỉ còn một AI chiêu thức là `autoChoose`. Luật chiến đấu không đổi nên `ENGINE_VER` vẫn là 1.1.5b.
- v1.1.6b: boss mùa nhận mọi thẻ nhân vật đúng luật, không cần vượt ải trước; trận được ghi thì máy chủ nhớ luôn trang bị đó (`learn`, `promote` trong `worker.src.js`). Trận sẽ không được ghi thì hỏi trước khi vào (`askSea` trong `app.jsx`, lý do ở `SEASON_OFF`). Nút lá cờ để bỏ cuộc (`giveUp`). Chuỗi đánh lại ghi hai lượt thắng đầu của mỗi bộ trang bị, vì máy chủ bỏ qua lượt đầu sau khi chuỗi bị đứt (`brk`). Mọi cửa sổ dùng chung khung `Win`; Bách khoa thêm trang Từ hay gặp và Boss mùa.
- v1.1.6c: một nhân vật, nhiều thiết bị. Lấy bằng mã thì nối tiếp chuỗi vượt ải của máy chủ (`handOver` trong `worker.src.js`). Chỉ trình duyệt đang giữ nhân vật (`saves.pid`, nếu không có thì `heroes.pid`) mới ghi được `/b/log`. Game hỏi `/b/where` lúc mở và sau 5 phút vắng; bị chuyển đi thì hiện `MovedModal`. Bản lưu bị hoãn thì gửi bù (`hold` trong `board.js`), rời trang cũng gửi (`leave`). Nhãn do bản lưu cũ mất ở lần vượt ải Vô tận kế tiếp nối đúng chuỗi. `tests/server/devices.py` canh các việc này.
- v1.1.6c: tệp nhập được kiểm từng phần (`readFile`, `saveProblems` trong `src/state/check.js`), tệp sai thì hiện `FileReport`: sai cả nhân vật hay cả tệp thì từ chối, chỉ sai vài món thì cho nạp phần còn lại (`mendable`, `mendFile`; Ân duyệt 25/12). Chiêu được dựng lại từ bảng (`trueArt`), không tin số trong tệp. **Đổi bảng trang bị, công thức nâng cấp hay nhánh thì phải xem lại tệp này**, kẻo tệp cũ hợp lệ bị báo sai. Tệp xuất có dấu `sum`; mã công khai nên dấu này chỉ bắt được việc sửa tay đơn giản, máy chủ vẫn là nơi kiểm cuối.
- v1.1.6c: nhân vật từ tệp nhập (`imp`, nhãn cũ `imported save`) được **máy chủ tự kiểm** bằng `verdict` (`cardProblem` + `cardDoubt` trong `src/engine/check.js`, luật trang bị dùng chung với tệp nhập). `settle` kiểm các mục đang mang nhãn khi bảng hay trang nhân vật được đọc, ghi kết quả một lần. Đạt thì mất nhãn, không đạt thì `failed check`: nhãn ở lại tới khi thẻ mới đạt. `tests/server/verify.py` canh việc này.
- v1.1.6c: Cloudflare chạy nhiều bản sao của Worker cùng lúc, nên **không giữ danh sách bảng trong biến toàn cục**: mỗi bản sao từng nhớ riêng 5 phút, người chơi thấy bảng khác nhau. `/b/board` nay đọc D1 mỗi lần (20 dòng, theo chỉ mục `heroes_sea`); trình duyệt hỏi lại khi đồng hồ sang phút mới, bảng đang mở tự cập nhật tối đa 30 phút.
- v1.1.6c: trận boss mùa đã được kiểm tra **tự đưa nhân vật lên bảng** (`enter` trong `worker.src.js`), không cần có mục trước. Ải cao nhất vẫn chỉ tính ải đã ghi, chưa có thì hiện "—". Chỉ nhân vật bị gỡ bằng tay mới bị từ chối (`entry`). Chưa chia sẻ dữ liệu chơi thì game hỏi trước khi vào trận. `tests/server/board.py` canh hai việc này, với hai bản sao Worker.
- v1.1.6c: trang đang mở **tự lên bản mới** (`src/net/update.js`). `version.json` do `tools/build.js` ghi, là tệp tĩnh nên không tốn lượt gọi; hỏi mỗi 15 phút và khi quay lại tab. Chỉ nạp khi đang ở màn chính, không có cửa sổ mở, không gõ dở: để yên 1 phút ở Phiêu lưu, hoặc tab bị khuất 20 giây. Không bao giờ giữa trận. Mỗi bản thử một lần, không được thì còn nút "Có bản mới". **Commit cả `version.json`.**
- Nhật ký trong game chỉ mô tả bản mới nhất và các bản không có đuôi chữ (`ChangelogModal`); vẫn viết đủ mục cho bản đuôi chữ trong `CHANGE_LOGS`, nó tự thu gọn khi có bản mới hơn.

**Đang chờ, chưa làm khi chưa được yêu cầu:**
- v1.1.6d (tên cũ v1.1.5e): tách con số cân bằng ra `src/data/`, công cụ mô phỏng cố định, trận mẫu, engine nhận lệnh từ hai phía. v1.1.6e (tên cũ v1.1.5f): gộp các lệnh gửi thành một gói. v1.1.7: RES và EFF cho quái, tinh anh, boss, chống choáng liên tục (đã đề xuất, chưa duyệt). v1.1.8: trạm. Sau đó: chợ, xe hàng, bản đồ lục địa; quán trọ và truyện do Ân viết. v1.2.0: đấu trường PvP thời gian thực (luật đấu chờ Ân duyệt). Đã trao đổi hướng làm ngày 24/12, **chờ Ân duyệt từng bản**.
- Cần Ân quyết: đặt lịch dọn dữ liệu cũ (hàm `scheduled` có sẵn nhưng chưa bao giờ chạy; xoá hẳn song đấu quá 7 ngày, trận boss quá 60 ngày, dữ liệu quá 330 ngày).
- Đuôi chữ: 36 biểu tượng chiêu thức vẽ riêng; thay dần biểu tượng mượn.
- Sau khi mùa 1 kết thúc (15/01/2027), vì phải đổi luật đấu: AI đang chấm thấp công pháp phân thân ở boss mùa.
- Cần Ân quyết: chiêu Kích nổ không mạnh lên theo phẩm chất công pháp.
- Ý tưởng để sau: cốt truyện (ngày 24/12 Ân bỏ hết truyện cũ, dựng lại từ đầu; thế giới dựng từ bộ câu hỏi Ân trả lời, truyện riêng lẻ Ân tự viết, Claude không tự đặt thêm), huân chương và chân dung theo bậc, nhiệm vụ phe, tên miền riêng, tài khoản.

**Hạn chế đã biết:** chưa thử trên Safari và Firefox.

Khi một bản mới ra hoặc một quy tắc đổi, cập nhật lại mục Hiện trạng và quy tắc liên quan trong file này.
