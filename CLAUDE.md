# Con đường Anh Hùng · Path of Heroes

Game nhập vai đánh theo lượt trên trình duyệt, thiên về chữ và số. Chủ dự án: Đỗ Thiên Ân. **Luôn trả lời bằng tiếng Việt**, ngắn, nói thẳng kết quả.

- Trang game **và máy chủ**: https://con-duong-anh-hung.do-thienan-contact.workers.dev — một Worker `con-duong-anh-hung`, Cloudflare tự dựng từ nhánh `main` theo `wrangler.jsonc`
- Trang cũ: https://dothienan245.github.io/homa-path-of-heroes/ — **không được tắt**, nó chuyển người chơi cũ sang trang mới
- Dữ liệu: D1 `homa-telemetry` (Bảng Anh Hùng, song đấu, boss mùa, mã khôi phục, dữ liệu chơi)
- Worker cũ `homa-telemetry` chỉ còn chuyển tiếp (`server/forward.js`) cho tab game cũ. **Không dán máy chủ thật vào đó nữa**: hai bản máy chủ cùng ghi một D1 có thể đặt lại bảng. Chỉ xoá khi Ân đồng ý.
- Kho mã này **công khai**. Không ghi mật khẩu, khoá, dữ liệu hay địa chỉ IP của người chơi vào bất cứ file nào.

## Bắt đầu ở cuộc trò chuyện mới

1. Đọc hết file này, rồi xem `git log -5` và `git status`. Nhánh `dev` là nơi làm việc, `main` là bản đang chạy. Bản đang chạy thật: mở `/config` trên trang game, xem `gv`.
2. Chuẩn bị máy một lần theo mục Lệnh (`npm install`, Playwright). Mọi thứ cần để làm tiếp đều nằm trong kho này; bản mô phỏng, ảnh và video thử nằm ngoài kho và có thể đã mất.
3. Skill của Ân cho dự án này, nạp đúng cái cần trước khi làm: `homa-hinh-chieu` (hình, biểu tượng, tiếng và rung của chiêu), `homa-soat-giao-dien` (soát tab), `homa-can-bang` (cân bằng, mô phỏng), `homa-the-gioi` (thế giới, phe, truyện; có nội dung **chưa công bố**, không chép vào kho), `homa-phat-hanh` (phát hành), `van-viet-co-hon` (văn tiếng Việt). Thiếu skill nào thì các mục bên dưới vẫn đủ để làm.
4. Xem mục "Đang chờ" ở cuối file: những việc đó không tự làm khi Ân chưa yêu cầu.

## Cách làm việc với chủ dự án

- Ân chỉ đưa yêu cầu. **Claude tự gom yêu cầu và quyết định khi nào đủ cho một bản cập nhật.** Mỗi lần nhận yêu cầu, báo nó thuộc bản nào và danh sách đang chờ.
- **Đánh số phiên bản:** đuôi chữ (v1.1.5c) = không ảnh hưởng gameplay. Đuôi số (v1.1.6) = có tác động tới gameplay.
- **Nội dung mùa 2 và mọi thay đổi gameplay: trình ý tưởng kèm số liệu trước, Ân duyệt rồi mới dựng bản mẫu** (Ân dặn 28/12). Số liệu gồm: hiện trạng, con số đề xuất, kết quả mô phỏng trước và sau, ai được lợi, ai bị thiệt. Chưa duyệt thì không viết mã vào `src/`, chỉ chạy mô phỏng ở ngoài kho.
- Lỗi nặng (mất save, không vào được game, máy chủ sắp ngừng) thì sửa và ra bản ngay, không chờ gom.
- Chỉ hỏi khi thật sự cần. Còn lại chọn mặc định hợp lý rồi nói rõ đã chọn gì.
- Hỏi trước, nêu đúng tên việc, khi: xoá hoặc đổi dữ liệu người chơi không hoàn lại được, xoá release/thẻ/bảng, đổi luật đang có người dùng.
- Không bao giờ nhập mật khẩu thay Ân. Với D1 chỉ chạy lệnh đọc (`SELECT`), trừ khi được cho phép cụ thể.
- **Việc nhỏ thì không chạy e2e** (Ân dặn 30/12): chỉ kiểm tra phần vừa đổi. Chạy toàn bộ trước khi phát hành, trừ khi Ân nói khác.
- Mọi thay đổi lên hệ thống thật đều giải thích trước và chờ Ân duyệt. Khi xin duyệt thì kết thúc bằng đúng một câu hỏi, nêu rõ việc và nơi thay đổi. Ân nói "phát hành" là đã duyệt bản đang chờ.
- Ân thích câu trọn vẹn, kết quả trước. Thay đổi về hình thì gửi ảnh trước và sau; về chuyển động hay tiếng thì gửi video ngắn.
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
python3 tests/e2e/press.py              # bấm và nhấn giữ mọi thứ ở mọi màn hình, khoảng 12 phút: chạy trước mỗi lần phát hành
python3 tests/e2e/fit.py                # đo xem có gì rời khung, bị cắt, bị che: 19 cỡ màn hình, mọi tab, cửa sổ, sân đấu; chọn bớt bằng: fit.py tabs 1366x625 vi full
python3 tests/e2e/move.py               # chuyển từ trang cũ sang trang mới
npm run test:engine                     # trận mẫu, trận hai người, đánh lại từng phần: khoảng 1 phút, chạy sau mọi lần sửa src/engine hay src/data
node tools/art_table.js 24              # bảng thắng thua giữa các công pháp (thêm --fused --foes=8 cho công pháp dung hợp)

cd tests/server && for t in lean retire restore duels season record devices verify board clock source forged fresh nightly; do python3 $t.py; done
node honest.mjs 30 40                    # bot chơi thật: không được bắt nhầm lần nào
node midnight.mjs                       # tự kiểm lúc 00:00
node proof.mjs                          # đánh lại mọi trận, giấy biên nhận
node cases.mjs                          # dấu gian lận: đủ để chặn tái phạm, không chạm người khác
node rules.mjs 16 120                   # khung phạt ba mức; bot chơi thật từ cấp 1 không được dính lần nào
python3 best.py                         # leo ải trên trang thật, thông báo cho người bị phạt
node ../../tools/build_room.js && node room.mjs   # phòng đấu thử, chạy bằng wrangler
python3 joined.py                       # trang + máy chủ + Worker chuyển tiếp, chạy bằng wrangler như trên Cloudflare
```

- Test đọc bản đã đóng gói, nên **đóng gói cả hai file trước khi test**. Test máy chủ cần Node 22 trở lên (`node:sqlite`).
- `localhost:8765` vẫn gọi **máy chủ thật**, và từ v1.1.6h phải đồng ý chia sẻ dữ liệu mới vào được game. Vì vậy thử tay bằng `Game` trong `tests/e2e/harness.py` (chặn máy chủ), đừng mở thẳng localhost.

## Cấu trúc

| Chỗ | Là gì |
|---|---|
| `src/files.json` | Thứ tự ghép file. Tạo file mới thì phải thêm vào đây. Mọi file dùng chung một phạm vi, không có `import`: hai hàm trùng tên thì cái sau đè cái trước (từng làm sập game trên điện thoại ở v1.1.6i), nay `tools/build.js` báo lỗi khi trùng |
| `src/engine/` | Luật chiến đấu, dùng chung cho trình duyệt và máy chủ |
| `src/data/` | **Mọi con số cân bằng** và bảng (trang bị, bộ, quái, rơi đồ, trạng thái, mùa); `data/arts/` mỗi công pháp một file: chiêu, nhánh, phần dung hợp. Thứ tự công pháp trong `files.json` nằm trong save, không được đổi |
| `src/engine/match.js` | Trận giữa hai người: lệnh từ hai phía, mỗi lệnh có xúc xắc riêng do máy chủ rút sau khi ra lệnh. Game chưa dùng |
| `server/room/` | Phòng đấu thử, một Worker riêng, **chưa đưa lên Cloudflare**. `room.js` là file sinh ra, không commit |
| `tools/lab.js` | Phòng thử nghiệm: engine thật với nhân vật ngẫu nhiên đúng luật |
| `tests/engine/golden.json` | 1.297 dấu kết quả mẫu lấy từ mã v1.1.6d |
| `src/ui/`, `src/css/` | Giao diện React 18 (JSX, không có router hay thư viện khác). `ui/app.jsx` giữ trạng thái chung |
| `src/state/` | Bản lưu, túi đồ, chuyển đổi save cũ |
| `src/engine/source.js` | Vé: máy chủ cấp hạt giống, mọi trận và món rơi suy ra từ đó; máy chủ rút lại món đồ và đánh lại trận |
| `src/ui/series.jsx` | Chuỗi đánh lại chạy ngầm: cửa sổ nhỏ, dòng thu gọn, thông báo bị gỡ khỏi bảng |
| `src/ui/px-*.js(x)`, `src/css/px-*.css` | **Toàn bộ hình pixel, vẽ bằng mã, không có tệp ảnh** (từ v1.1.7g). `px-kit` bộ vẽ và bảng màu; `px-foes`, `px-bosses`, `px-hollow`, `px-lords`, `px-bodies` thân quái, boss, nhân vật; `px-portraits` sáu ảnh hồ sơ; `px-gear` trang bị; `px-fx` 36 chiêu và hiệu ứng; `px-skills`, `px-icons` biểu tượng; `px-field` sân đấu; `px-ui` khung, đường ải, nơi chốn. CSS: `px-battle`, `px-ui`, `px-layout` (bố cục), `px-low` (màn thấp, nạp sau cùng) |
| `src/ui/battle-fx.jsx` | So hai trạng thái của trận để biết ai vừa làm gì (`battleMarks`), dùng cho cả hình lẫn tiếng |
| `tools/pixel/` | Phông biểu tượng: vẽ trong `marks.txt`, dựng bằng `python3 tools/pixel/font.py` ra `assets/lib/homa-pixel*.woff2` và `px-font.css` |
| `tools/music/` | Bản phối nhạc (`player.js`) và tiếng nhạc cụ. `python3 tools/music_render.py` dựng ra `assets/audio/music/*.mp3`; game chỉ phát tệp đã dựng |
| `src/net/` | `telemetry.js` (dữ liệu chơi, sự đồng ý), `board.js` (bảng, boss mùa, bản sao save) |
| `src/i18n/` | Bản dịch. Chữ trong mã viết bằng tiếng Anh, tiếng Anh là khoá |
| `wrangler.jsonc` | Khai báo Worker: tệp tĩnh, `server/worker.js`, D1, nhật ký. Sửa trên Cloudflare sẽ bị lần dựng sau ghi đè |
| `server/worker.src.js` | Mã máy chủ. `server/schema.sql` là lược đồ, `queries.sql` là các câu hỏi hay dùng |
| `index.html`, `server/worker.js` | **File sinh ra, không sửa tay**, nhưng có commit |
| `assets/lib/` | React 18.3.1, phông Be Vietnam Pro và phông biểu tượng pixel (Handjet cho tiêu đề nằm sẵn trong `px-battle.css`). Noto Serif chỉ còn cho tab v1.1.7f. Trình duyệt giữ một năm: đổi nội dung thì **đổi tên tệp** |
| `assets/` | Âm thanh, phông chữ và phông biểu tượng, biểu tượng ứng dụng. Không còn ảnh nào của game |
| `docs/GAME_DEV_NOTES.md` | Sổ tay lịch sử. Mục 11 tả hiện trạng tại v1.1.4b; phần mới hơn xem nhật ký trong game và file này |

## Quy tắc kỹ thuật dễ vấp

**Engine phải ra cùng kết quả ở mọi nơi.** Máy chủ đánh lại trận từ thẻ nhân vật + hạt giống + chuỗi chiêu. Trong `src/engine/` không dùng `Date`, `document`, `localStorage`, `Math.random`, `Math.exp/log/sin…` (`tools/engine_bundle.js` sẽ báo lỗi).

**Trận mẫu.** `golden.js` báo sai nghĩa là kết quả chiến đấu, vật phẩm rơi hay bảng số đã đổi. Nếu không cố ý thì sửa mã; nếu cố ý thì làm các bước dưới đây rồi mới `node tests/engine/golden.js --write`.

**Đổi luật chiến đấu** (kết quả một trận có thể khác đi) thì:
1. tăng `ENGINE_VER` trong `src/engine/pvp.js` (game cũ sẽ bị từ chối ghi boss mùa và song đấu, trận dở bị bỏ);
2. cân nhắc làm trống bảng: `PVP_SEASON` (pvp.js) và `SEASON` (worker.src.js) phải giống nhau; cất bảng cũ sang bảng khác tên theo mẫu `resetReady`, không xoá;
3. đóng gói lại `server/worker.js`. Chỉ đổi giao diện thì không cần tăng `ENGINE_VER`.

**Đổi vật phẩm rơi, nâng cấp, tẩy dòng, dung hợp hay số lượt quái** thì tăng `SRC_VER` trong `src/engine/source.js`. Tăng `SRC_VER` hoặc `ENGINE_VER` thì phải ghi `ticketVer()` cũ vào `OLD_RULES` trong `worker.src.js`, nếu không vé đang dở của nhân vật mới bị bỏ. Quên tăng thì máy chủ rút lại ra món khác và đánh dấu nhầm người chơi thật. Vé đang dở qua bản mới mang dấu `mix`: chỉ tra có trong sổ, không rút lại.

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

**Chống gian lận.** Không tin con số trình duyệt gửi lên. Thẻ nhân vật được kiểm ở `cardProblem`. Từ v1.1.6d mỗi món mới mang `o` (vé.lượt rơi.vị trí) và `q` (hạt giống nâng cấp); máy chủ rút lại từ vé để biết món đó có thật rơi trong game không. Đồ có trước vé đầu tiên được ghi nhận một lần là đồ cũ, không chứng minh được nguồn. Khoá sinh hạt giống nằm ở bảng `vault` trong D1: **không in ra, không chép đi đâu**.

**Trang công khai** phục vụ cả thư mục gốc, trừ những gì có trong `.assetsignore`. Thêm thư mục không thuộc game thì phải ghi vào đó.

## Quy tắc thiết kế

- Đây là game chữ: **chỉ hiện thông tin thật sự quan trọng**, không thêm dòng giải thích điều người chơi tự hiểu.
- Bố cục phải dùng được trên máy tính và điện thoại; điện thoại **chỉ chơi ngang**. Kiểm tra bằng ảnh chụp cả hai, tối thiểu 1440×900, **1366×625** và 844×390, thêm 1024×768 cho máy tính bảng. Laptop 1366×768 chỉ còn cao khoảng 625 khi trừ thanh trình duyệt; v1.1.7g từng để nút Cửa hàng và nút Mặc rơi khỏi khung vì chỉ thử 1440×900. Đo bằng `tests/e2e/fit.py`.
- **Không đổi tên công pháp và chiêu thức.** Hỏi trước khi tạo hiệu ứng mới.
- Game khác (Vạn Kiếp Tu Tiên, Epic Seven, Civilization VI…) chỉ để học nguyên tắc, không chép chữ, hình hay số.
- Hai giao diện màu: Giấy Dó (mặc định, sáng) và Kim Dạ (tối). Màu lấy từ biến trong `src/css/tokens.css` và `theme.css`.
- **Cửa sổ (từ v1.1.6b):** mọi cửa sổ dựng bằng `Win` (`src/ui/win.jsx`, `src/css/win.css`), không tự viết `.modal`. Bốn cỡ: `s` 440 (câu hỏi, ghi chú ngắn), `m` 600 (biểu mẫu, kết quả), `l` 840 (hai cột, danh sách dài), `xl` 1080 (cả một hệ thống). Trên điện thoại `s` và `m` giữ nguyên, `l` và `xl` rộng hết màn hình. Tiêu đề bên trái, nút ? cạnh nó, ✕ góc phải, nút bấm ở chân bên phải, nút chính đứng cuối. Ở 844×390 chỉ Nhật ký, Ghi công và Trợ giúp được phép cuộn.
- **Mô tả trên điện thoại:** bỏ bằng lớp `ph-x`, nhưng nội dung đó phải có trong Bách khoa.
- **Chữ tiếng Việt:** viết cho người chưa biết gì về game, câu ngắn, nói việc cần làm. Viết hoa đầu câu và tên riêng, không viết hoa giữa câu (Vô tận, boss, boss mùa, đá hoán hệ). Một từ cho một thứ: boss (không dùng trùm), phân rã, phúc tinh, chiêu, độ hiếm, chỉ số, màn chính. Không đặt biểu tượng cảm xúc ở tiêu đề, thông báo (`flash`) hay nút điều hướng.
- **Quy tắc UI/UX (v1.1.6e, chọn từ web-interface-guidelines của Vercel, oil-ux và ui-ux-pro-max cho hợp game này):**
  1. Một câu hỏi, một thước đo. "Mạnh hơn" luôn là Lực chiến (`gearUps`, `wearGain` trong `state/inventory.js`): dấu ▲, dấu trên tab và ô chi tiết phải nói giống nhau.
  2. Dấu đỏ trên tab chỉ cho việc người chơi làm được ngay, kèm số (`newsSigs`, `TabMark`). Tin suông không được có dấu.
  3. **Nút trên điện thoại** (Ân yêu cầu 30/12, từ v1.1.7f) đều khai báo ở `src/css/phone-buttons.css`, nạp sau cùng: `--bh` 26 px cho lựa chọn, `--bl` 30 px cho nút quyết định, danh sách xổ xuống và mục của Bách khoa; lề hai bên chữ 9 và 14 px. Nút rộng theo chữ, không kéo dài hết cột. Vùng chạm nới bằng vòng `::after`, các hàng nút cách nhau 34 px. Vòng này tính vào chiều cao cuộn: hàng cuối trong cửa sổ dùng vòng 4 px. Đừng đặt chiều cao nút ở tệp khác. Nút trong trận vẽ 34 px, chạm được 40. Đo ở chế độ cảm ứng (`has_touch`, `is_mobile`): cửa sổ cỡ điện thoại trên máy tính không bật các luật `pointer:coarse`.
  4. Chữ trên điện thoại nhỏ nhất 11 px, ba cỡ 11, 13 và 16 (từ v1.1.7g), khai báo ở đầu `px-ui.css`. Dùng biến `--fs-*`, không viết số. Câu nào điện thoại cần bản ngắn thì dùng `Ph` (`l` cho màn lớn, `s` cho điện thoại, ở `ui/win.jsx`), bỏ hẳn thì `ph-x`. Chữ không được tràn khỏi nút ở cả hai ngôn ngữ. `text-size-adjust:100%` trong `base.css` phải giữ, thiếu nó iPhone tự phóng chữ.
  5. Tương phản chữ từ 4,5, đo ở cả Giấy Dó và Kim Dạ. Cảnh báo càng quan trọng càng phải dễ đọc.
  6. Bấm được bằng chuột thì bấm được bằng bàn phím: dùng `button`, hoặc `keyPick` (`ui/gear.jsx`) khi buộc phải dùng `div`.
  7. Không truyền ý chỉ bằng màu: kèm số, chữ hoặc biểu tượng.
  8. Phải chọn giữa nhiều thứ thì đánh dấu một gợi ý. Gợi ý lấy từ mô phỏng, không theo cảm tính.
  9. Lỗi phải nói rõ và có đường đi tiếp (nút Thử lại, có khoảng chờ).
  10. Mỗi màn hình một nút chính. Không liệt kê cùng một thứ hai lần, không vẽ thứ không có tác dụng.
  11. Xoá hay mất đồ thì hỏi trước hoặc cho hoàn tác.
  12. Chữ không đè lên hình; hai nhãn của hai thứ khác nhau không được dính nhau.
- Phẩm chất chỉ thể hiện bằng màu và nhãn. Hệ số chất lượng của từng dòng trang bị là số ẩn, không hiện.
- **Phong cách pixel** (Ân quyết 31/12, từ v1.1.7g; thuỷ mặc đã bỏ hẳn). Không vẽ nét mặt, không làm bóng bẩy hay hoạt hình. Mọi hình đứng trên lưới ô vuông và phóng theo số nguyên điểm màn hình (`pxCell`), không để nhoè. Trên sân: 16 điểm ảnh mỗi mét, chỗ đứng cố định ở `PX_FIELD`, không ai che ai; độ nổi từ thấp tới cao: nền, hiệu ứng bị động, thân, chiêu 1, chiêu 2, chiêu 3; hiệu ứng không đè tên, thanh máu, trạng thái. Không thêm chi tiết của hệ lên tay nhân vật.
- **Hình của chiêu thể hiện lực và khí, không vẽ vật theo mặt chữ** (Ân dặn 01/01/2027, từ v1.1.7j). Tên chiêu thường là ẩn dụ: "Thiên Khẩu" là cửa trời, không phải cái miệng. Không mặt, mắt, miệng, răng, đầu lâu, bàn tay, nắm đấm, con thú, gạch, dao, ống tiêm. Áp dụng cho hình trong trận (`px-fx.js`), dấu của công pháp phụ (`SEAL`), biểu tượng (`px-skills.js`) và tiếng (`tools/sfx_skills.py`). **Chỉ áp dụng cho công pháp**: Ân đã xem trang bị vẽ theo luật này và không chọn, giữ hình trang bị của v1.1.7i. Đòn của quái (cắn, cào) là hành động thật nên được giữ.
- **Chiêu 3 của mười hai công pháp phải ấn tượng ngang nhau** (Ân dặn 01/01/2027). Mỗi chiêu một hình riêng, nhưng cùng độ tối nền (`dark:.6`), đúng một lần chớp (`fl`, đặt ở cú chính) và một sóng đất (`wave`). Đo bằng chênh màu trên cả sân: lúc mạnh nhất, chiêu cao nhất không quá khoảng 1,7 lần chiêu thấp nhất, và S1 < S2 < S3 trong mọi công pháp.
- **Bố cục pixel** (`px-layout.css`): khe là bội số của 4 (`--g` 12, máy tính bảng 8, điện thoại 4), mỗi khung lớn có một thanh tiêu đề đặc màu, khung cao hết màn. Chữ: Be Vietnam Pro cho chữ đọc, Handjet chỉ cho tiêu đề; bốn bậc 24, 20, 14, 12 trên máy tính và 16, 13, 11, 11 trên điện thoại. Từ một nghìn trở lên có dấu phẩy ở mọi ngôn ngữ. Nền sau chữ trong trận phải đặc, không trong suốt.
- Phúc tinh chỉ đổi chỉ số và cơ chế riêng, không đổi chiêu. Không có yếu tố may rủi, nên dùng được trong song đấu.
- Cân bằng dựa trên mô phỏng bằng chính engine, và so với bản đang chạy. Thử cả nhân vật thường lẫn nhân vật chuyên một hướng (ví dụ sát thương theo lượt), vì thử một kiểu dễ bỏ sót chiêu quá mạnh.

## Phát hành

1. Đổi số phiên bản ở: `src/page.html` (tiêu đề), `src/ui/settings.jsx`, `src/ui/app.jsx`, `package.json` (đuôi chữ viết `1.1.5-c`), mục mới đầu `src/ui/changelog.jsx`, dòng đầu `server/worker.src.js` nếu máy chủ đổi, phiên bản trong `README.md`, và chỗ so `CHANGE_LOGS[0].ver` trong `tests/e2e/tests.py`.
2. Đóng gói cả hai file, chạy toàn bộ test.
3. Commit ở `dev`, gộp vào `main` bằng `git merge --no-ff dev -m "Release vX"`, đẩy cả hai, rồi quay lại `dev`.
4. Chờ bước dựng của Cloudflare xong, so SHA-256 của `index.html` trên trang thật với bản trong repo.
5. Mở `/config` trên trang thật: `gv` phải đúng phiên bản mới; `/b/board` phải trả lời.
6. Chuẩn bị release đầy đủ bằng tiếng Việt để **Ân chỉ bấm Publish**. Từ phiên trên mây, GitHub không cho tạo release hay thẻ (HTTP 403), đừng tìm đường vòng: mở sẵn trang `releases/new?tag=vX&target=main&title=…&body=…` đã điền nội dung trong trình duyệt của Ân và gửi kèm đường dẫn đó.
7. Kiểm tra lại: bảng, máy chủ, thẻ.

- Bản nhỏ **không commit file `.md`** trừ khi Ân yêu cầu (ngoại lệ: `CLAUDE.md` và số phiên bản trong `README.md`); nội dung cập nhật nằm trong Nhật ký cập nhật của game.
- Commit chỉ khi phát hành hoặc khi được yêu cầu.

## Hiện trạng (01/01/2027, v1.1.7k)

- v1.1.7k: **mua nhiều, nâng nhiều, hỏi trước khi tháo hết** (Ân yêu cầu 01/01). Mọi lượt mua đi qua `BuyWin` (`shop.jsx`, tối đa `BUY_MAX` 99); trang bị mua n món phải giống hệt mua n lần một món, kể cả sổ trong vé, vì máy chủ rút lại từng món. `bagPlan` (`state/inventory.js`) cho biết món nào sẽ bị phân rã và phải khớp với `capBag`: đổi một hàm thì đổi cả hai. Nâng nhiều là `BulkUpModal` (`upgrade.jsx`) với `bulkPlan`, `bulkUpgrade`, tối đa `BULK_MAX` 20 món, mỗi bước là `upGear` như nâng từng món. Mục test “1.1.7k many at once” canh các việc này; test cần mua hay tháo hết thì gọi `buy`, `take_off`.
- v1.1.7k: **đòn của quái theo đúng luật hình chiêu** (Ân yêu cầu 01/01/2027). `PXF.FOE` trong `px-fx.js` có 29 kiểu lực, mỗi chiêu của quái là `[ô hình, kiểu, bậc]` trong `skills` của thân (`px-bodies.js`, đầu `px-field.jsx`). Bậc 0 là đòn thường, 1 là đòn có hồi chiêu, 2 là đòn lớn nhất của boss: chỉ bậc 2 làm tối nền (0,26) và có sóng đất, rung nhẹ hơn chiêu cùng bậc của người chơi. Màu luôn lấy từ hệ của con quái. Chiêu không đánh ai (`mult` 0) dùng kiểu `gather`. Thêm quái thì điền đủ số chiêu, mục test “1.1.7k” canh.
- v1.1.7k: quái vừa dùng chiêu nào thì hỏi `foeSkillOf` (`frames.jsx`). Boss mùa không có hồi chiêu nên trước đó lượt nào cũng vẽ thành chiêu đầu.
- v1.1.7k: **túi đồ và kho công pháp ở máy tính, máy tính bảng sắp như điện thoại**: thanh đầu có hai trang và nút Lọc (`FilterBtn`), hàng sáu loại trang bị (`.bag-qs`), lưới, chân ghi bụi. Chỉ lưới cuộn. Bộ lọc, đặt lại và Dọn túi nằm sau nút Lọc; test phải gọi `open_filters(P)` trước. Kiểu nằm cuối `px-cell.css`.
- v1.1.7k: màu độ hiếm ở Giấy Dó có bộ `--rf` riêng (cuối `px-cell.css`), tương phản với giấy từ 3 trở lên.
- v1.1.7k: lề phía không có tai thỏ là 32 px trở lên (`safe.css`), vì góc bo của màn hình iPhone cắt mất góc khung khi lề 20 px.

- v1.1.7j: **công pháp dung hợp có hình và tiếng của cả hai công pháp** (Ân duyệt mức đầy đủ 01/01). Chiêu giữ nguyên hình của công pháp chính; công pháp phụ hiện ở hai màu sáng nhất (`two`), một dấu trên mỗi kẻ bị trúng (`SEAL`, tự dung hợp thì `MASTER`), tụ lực trước chiêu 3 (`CHARGE`) và một lớp tiếng (`touch` trong `audio.js`). `skillSub(m)` cho biết công pháp phụ. Thêm công pháp mới thì thêm một `SEAL`, mọi cặp dùng chung. Hình chính đổi thì T2 tự đổi theo, nhưng **phải xem lại `SEAL`** cho cùng một ý.
- v1.1.7j: trang Dung hợp có ô xem thử ba chiêu (`FusionTry` trong `arts.jsx`, sân nhỏ `data-bare`).
- v1.1.7j: **chiêu của đối thủ trong song đấu được vẽ soi gương** (`riv`, `flipX`, `PXF.with` với fl = 1), đối thủ quay mặt về phía người chơi. Từ v1.1.7g tới v1.1.7i chỉ có tiếng. Hình chiêu mới phải dùng `R`, `L`, `disc`… hoặc qua `mx`, `my`, nếu không sẽ sai bên khi soi gương.
- v1.1.7j: **cả khung sân rung nhẹ khi chiêu trúng** (`jolt` trong `px-field.jsx`, Ân yêu cầu 01/01): S1 1 px, S2 2 px, S3 3 px ở cú chính, Auto nhẹ hơn, 2× chỉ 1 px, giảm chuyển động thì không. Rung bằng `translate` trên `.arena2`; nút chiêu và thẻ nhân vật đứng yên. Không còn trường `shake` ở từng chiêu.
- v1.1.7j: chiêu trúng hai kẻ gần nhau thì những kẻ không bị trúng được vẽ lại phía trước hình (cuối `draw`), vì sóng đất rộng dễ làm người chơi tưởng chúng cũng bị đánh. Mục test "whom a skill hits" canh việc này.
- v1.1.7j: **cảnh nền đi theo ải** (`ground()` gọi từ `place()`). Trước đây chỉ vẽ lại khi sân đổi cỡ, nên chơi liền nhiều ải thì cảnh của ải đầu còn nguyên. Lỗi loại này chỉ thấy khi chơi qua nhiều ải thật, không thấy khi đặt thẳng trạng thái.
- v1.1.7j: dòng báo chiêu của địch nằm sát mép trên sân (`.flash.small` trong `px-battle.css`), trận có `.boss-bar` thì nằm dưới thanh. Mua đồ khi túi đủ 500 món thì thông báo nói rõ món bị phân rã (`shopSay` trong `app.jsx`).
- v1.1.7j: tiếng của `h3`, `b1`, `b3` dựng lại (bỏ tiếng hàm và tiếng cắn). `heaven(3)` và `blood(1)`, `blood(3)` không cần gói âm thanh Kenney.
- v1.1.7j: đã soát cả sáu tab, Bách khoa (256 trang) và Cài đặt bằng cách bấm mọi nút ở ba cỡ màn hình.
- v1.1.7i: **hình trang bị 32 × 32** (`px-gear.js`), vẽ lại từ đầu. Sáu khuôn dáng riêng cho sáu loại (kiếm chéo, mũ hở cằm, giáp có tay và tà, nhẫn nghiêng, dây chuyền, **một chiếc giày**), và trong một bộ mỗi loại có chất liệu chính riêng. Hình vẽ trên nền rộng hơn rồi được cắt lại quanh món đồ, nên luôn đứng giữa ô. Ân đã xem và **không chọn hướng tối giản 16 × 16** (01/01/2027), đừng đề xuất lại. Ô được đo theo hình (`px-cell.css`, `--g32`): điểm ảnh luôn là số nguyên điểm màn hình ở mọi mức phóng.
- v1.1.7i: **ô trang bị đo theo hình, không đặt cỡ cố định** (`src/css/px-cell.css`, `--g32`, `pxFit` trong `gear.jsx`): mỗi điểm luôn là số nguyên điểm ảnh, thử cả màn phóng 125% và 150%. `--sl`, `--sr`, `--st`, `--sb` là lề tai thỏ, đừng đặt biến khác trùng tên.
- v1.1.7i: ảnh hạng nhất là thẻ nghiêng được (`TiltCard` trong `season.jsx`, bốn lớp từ `PXV.card`): chuột, kéo ngón tay, phím mũi tên. Ánh sáng chỉ chạy trên khung vàng. Đứng yên thì không vẽ lại.
- v1.1.7i: ở chế độ sáng, chữ trong `.arena2` là màu kem. Thứ gì trong sân đấu **có nền riêng** thì phải thêm vào danh sách trả lại chữ sẫm trong `px-ui.css` (ô hành động của boss từng bị chìm vì thiếu dòng này).
- v1.1.7i: cửa sổ nổi bám theo nút (`SkillTip`, `FoeTip`, `EffectChip`) lấy chỗ qua `anchorBox` (`effects.jsx`): nút bị ẩn hoặc mất thì cửa sổ đóng, không được nhảy về góc trên bên trái. Cửa sổ nổi mới cũng phải dùng hàm này. Lỗi chỉ hiện vài khung hình nên test phải soi từng khung.
- v1.1.7i: trên điện thoại, cửa sổ món đang mặc nằm giữa hai cột ô và lấy lề theo cỡ ô thật (`--gcp` trong `px-cell.css`): đổi cỡ ô thì thử lại ở 740×360.
- v1.1.7i: món đã khoá luôn đứng đầu Túi đồ, ở mọi cách xếp và bộ lọc.
- v1.1.7i: **hình chiêu theo đúng những ai bị trúng**, không theo chiêu gốc. Nhánh biến chiêu một mục tiêu thành đánh tất cả thì `PXF.wide` lặp lại đúng hình đó trên từng quái; nhánh lan sang quái kế bên thì vẽ bằng `PXF.JUMP` (dấu `jump` trong `battleMarks`); Thiết Bì khi đã dung hợp có đánh thật thì có thêm `PXF.knock`. Ai bị trúng và chữ “Mục tiêu” đều hỏi `reachOf`, `reachText` (`battle-fx.jsx`), đừng tự xét `m.aoe`. Thêm chiêu hay nhánh đổi số mục tiêu thì mục test “1.1.7i whom a skill hits” phải đạt: nó so engine, hình và chữ của 1.311 cách nâng và dung hợp.
- v1.1.7i: di chuột lên chiêu thì phần HP sắp mất hiện trên **mọi** quái sẽ trúng, chiêu đánh tất cả đã nhân 70%.
- v1.1.7i: **Auto tính lại cho mọi công pháp** (`autoScorer` trong `auto.js`, trọng số ở `AUTO` trong `data/battle.js`): càng gần thua càng coi trọng sống sót (`top`), hạ một quái tính trọn một lượt, HP hồi và HP hiến tính theo phần có ích thật, phân thân được truyền sinh lực trước khi cho nổ, né ở boss mùa tính theo thứ tự đòn của boss (`seasonDodge`). Thêm hiệu ứng mới cho chiêu hay nhánh thì **phải dạy cho `autoScorer`**, nếu không Auto coi như không có: trước bản này nó không biết 11 hiệu ứng.
- v1.1.7i: phần đổi của Auto nằm sau `live` (`mode !== "pvp"`). **Trong song đấu máy chủ để người giữ hạng tự chọn chiêu bằng chính hàm này**, nên chỗ đó giữ nguyên tới khi tăng `ENGINE_VER`. Trận khác được đánh lại từ chuỗi chiêu đã ghi, nên không bị ảnh hưởng; trận mẫu đã ghi lại vì Auto chọn khác. Đo hai bản Auto thì phải dùng **cùng một nhân vật trong cùng một engine** và chỉ thay hàm chọn: `makeEquip` mỗi lần gọi ra món khác.
- v1.1.7h: **tab mở giữa trận dùng chung đúng một cấu trúc với màn chính** (`.hub-view.hv-<tab>`, không bọc thêm `.view`; chỉ sân đấu có `.view`). Ở v1.1.7g lớp bọc thừa làm tab Nhân vật dài quá màn điện thoại. Mục test "1.1.7h mid battle" canh việc này.
- v1.1.7h: chuỗi lặp ải đã xong thì mọi tab đều mở được, kết quả chờ ở tab Phiêu lưu (`lastRun`, `leaveOver` trong `app.jsx`). `.px-draw` nằm tuyệt đối, nên **khung chứa nó phải có `position:relative`**: thiếu nó, nền của cửa sổ lặp ải từng phủ kín thanh tab.
- v1.1.7h: góp ý của người chơi mang đúng phiên bản game; các góp ý cũ hơn đều ghi `1.1.6h` (số của chữ đồng ý), đừng dựa vào đó.
- v1.1.7h: **khung luôn ôm trọn nội dung** (`src/css/px-low.css`). Màn thấp (501 tới 800 px) thì hình nhỏ lại trước, rồi tới khoảng cách, vẫn thiếu thì cả tab cuộn; không dùng `minmax(0,1fr)` cho hàng chứa nút mà khung không cuộn được.
- v1.1.7h: sân đấu đo mặt đất theo nút chiêu và thẻ nhân vật. Nút chiêu ẩn khi hết đợt nên đo ra 0: `topOf` trong `px-field.jsx` lấy chỗ nó sẽ đứng. Thêm bảng nào ẩn hiện trên sân thì đi qua hàm đó.
- v1.1.7h: đã xoá ảnh thuỷ mặc, Noto Serif, phông biểu tượng cũ (`font.css`), nhạc `story`, `endless`, `hunt`, `pvp`, các công cụ nhập ảnh, ba tệp `migrate_1.1.2*`, cùng hàm, lớp CSS và bản dịch không còn ai gọi.
- v1.1.7g: **cả game chuyển sang pixel, bỏ thuỷ mặc** (Ân quyết 31/12). `data-style="pixel"` nằm sẵn trong `page.html` và chỉ là tiền tố của các luật CSS, không còn công tắc.
- v1.1.7g: sân đấu là một khung vẽ (`canvas.px-field`), `place()` trong `px-field.jsx` ghi chỗ đứng ra `.unit[data-u]`, nên ô bấm và thẻ tên luôn khớp với hình. `FIELD`, `foeSpot` trong `field.jsx` chỉ còn cho thứ tự lớp. Nhịp hình ở `PX_PACE`; tiếng lấy cùng bảng đó (`blowIn`, `fxLate`).
- v1.1.7g: thêm quái, chiêu hay bộ trang bị mới thì phải có hình ở `PX_BODY`, `PXF.ART` cùng `PXSK`, hoặc `PXG`; các mục test 1.1.3g, 1.1.3h, 1.1.4, 1.1.7e và 1.1.2d báo khi thiếu.
- v1.1.7g: đã soát cả sáu tab, gồm Cửa hàng, ở máy tính, máy tính bảng cả hai chiều và điện thoại.
- Mùa 1 của boss mùa kết thúc lúc 23:59 ngày 15/01/2027 (`SEASON.end` trong `src/engine/season.js`). Ảnh hạng nhất chỉ mở sau đó, và chỉ được trao khi người thắng mở game sau hạn.
- v1.1.5b làm lại chiêu dung hợp: chiêu của công pháp chính + một hiệu ứng của công pháp phụ (`src/engine/fused.js`), bảng nhánh ở `src/engine/branches.js`. Bảng cũ cất ở các bảng `*_1_1_5`.
- v1.1.6: chọn ải Vô tận để đánh lại tối đa 20 lượt (`run.farm`, `farmRun` trong `src/engine/run.js`, màn chọn ở `src/ui/stage-pick.jsx`); tiến độ leo ải `endlessAt` không đổi theo chuỗi đánh lại. Bảng độ hiếm riêng cho trang bị và công pháp (`rarityRow` trong `gear.js`), món boss luôn rơi từ ải 50 (`lootMain` trong `loot.js`): Bách khoa và màn chọn ải đọc thẳng hai hàm này, đừng chép số. Chỉ còn một AI chiêu thức là `autoChoose`. Luật chiến đấu không đổi nên `ENGINE_VER` vẫn là 1.1.5b.
- v1.1.6b: boss mùa nhận mọi thẻ nhân vật đúng luật, không cần vượt ải trước; trận được ghi thì máy chủ nhớ luôn trang bị đó (`learn`, `promote` trong `worker.src.js`). Trận sẽ không được ghi thì hỏi trước khi vào (`askSea` trong `app.jsx`, lý do ở `SEASON_OFF`). Nút lá cờ để bỏ cuộc (`giveUp`). Chuỗi đánh lại ghi hai lượt thắng đầu của mỗi bộ trang bị, vì máy chủ bỏ qua lượt đầu sau khi chuỗi bị đứt (`brk`). Mọi cửa sổ dùng chung khung `Win`; Bách khoa thêm trang Từ hay gặp và Boss mùa.
- v1.1.6c: một nhân vật, nhiều thiết bị. Lấy bằng mã thì nối tiếp chuỗi vượt ải của máy chủ (`handOver` trong `worker.src.js`). Chỉ trình duyệt đang giữ nhân vật (`saves.pid`, nếu không có thì `heroes.pid`) mới ghi được `/b/log`. Game hỏi `/b/where` lúc mở và sau 5 phút vắng; bị chuyển đi thì hiện `MovedModal`. Bản lưu bị hoãn thì gửi bù (`hold` trong `board.js`), rời trang cũng gửi (`leave`). Nhãn do bản lưu cũ mất ở lần vượt ải Vô tận kế tiếp nối đúng chuỗi. `tests/server/devices.py` canh các việc này.
- v1.1.7f: **sáu khung hình** (`src/ui/frames.jsx`, Ân duyệt 30/12). Mỗi hình trên sân thuộc đúng một khung theo cấp bậc rồi theo cỡ: thường nhỏ 1,26×1,2 m, thường lớn 1,83×1,7, nhân vật 1,35×1,8, tinh anh 1,47×2, boss hẹp 3,15×4,2, boss rộng 4,03×4,2. Boss cốt truyện, boss săn và boss mùa là một bậc. Không thêm khung thứ bảy, không đặt cỡ riêng cho từng hình.
- v1.1.7f: **cửa sổ nhỏ khi lặp ải nằm trên thanh tab**, thay chỗ tab Chiến đấu (`SeriesTab` trong `series.jsx`, Ân yêu cầu 30/12: một chỗ cố định ở mọi tab). Không đặt lại thành ô nổi: nó từng che nút ở bốn tab. Nút “Xem … món mới” (`SeriesNew`) ở hàng bụi của Túi đồ và đầu Kho công pháp.
- v1.1.7f: **tai thỏ** (`safe.css`, `viewport-fit=cover`). Trang vẽ tới mép; lề lấy từ `--sl`, `--sr`, `--st`, `--sb`, chiều cao dùng `--dvh`, bề ngang dùng `--dvw`: **không viết `100dvh` hay `vw` trong mã mới**. iOS báo lề bằng nhau ở cả hai bên, `data-notch` (`page.html`) cho biết tai thỏ ở bên nào, bên kia chỉ chừa 20 px. Thử bằng CDP `Emulation.setSafeAreaInsetsOverride`; Safari còn thanh địa chỉ thì chỉ cao 320 tới 345 px, phải thử cả cỡ đó.
- v1.1.7f: **mật độ điện thoại** ở `phone-tight.css`, nạp sau cùng: tab Trang bị là chuẩn, các tab khác theo cùng khoảng cách. Sân đấu (`.rv-battle`) giữ cỡ riêng. Chỉ Túi đồ, Bách khoa và danh sách dài được cuộn. Mục test “1.1.7f places” canh các việc này.
- v1.1.7f: đã soát tab Phe phái. Đổi phe thì hỏi trước, vì tốn đá và mất điểm đang dồn.
- v1.1.7f: **mỗi chiêu một tiếng riêng** (`assets/audio/sfx/art/`, Ân yêu cầu 30/12), dựng bằng `tools/sfx_skills.py`. Mỗi công pháp một chất liệu âm thanh, không dùng chung giữa hai công pháp. Giới hạn đo được: dải 2 tới 5 kHz dưới 15% năng lượng, trên 5 kHz gần như không có, độ to chênh nhau khoảng 4,5 dB. Tiếng nhận chiêu bằng `skillPic` như hình vẽ, và chờ đúng lúc hình mạnh nhất (`SFX_BLOW`, `PX_PACE`): **đổi nhịp hình thì tiếng đi theo, đừng đặt giờ riêng**. Trong song đấu, tiếng của đối thủ chỉ đi qua `SFX.rival`, vì engine đánh cả lượt đối thủ trong cùng một bước.
- v1.1.7e: tab Công pháp: kết quả dung hợp hiện ngay trong khung bên phải (`FusionPage`, `fu-out`); công pháp đang khoá vẫn dung hợp được nhưng có lời nhắc trước. Trong tab này công pháp thì “dùng”, không “mặc”; chênh lệch khi đổi công pháp là “Lực chiến”, còn “Sức mạnh” chỉ dành cho chiêu. Máy tính bảng từ 961 px có hai cột.
- v1.1.7c: **mỗi bản đuôi chữ soát nội dung và tương tác của một tab trên nhiều thiết bị rồi sửa lỗi tìm thấy** (Ân dặn 28/12), theo thứ tự thanh tab. Đã soát: Phiêu lưu, Nhân vật, Bảng Anh Hùng, Công pháp (v1.1.7e), Phe phái (v1.1.7f), Cửa hàng (v1.1.7g). Hết một vòng.
- v1.1.7d: **khi lặp ải, mọi tab khác vẽ từ `seenRun`** (ảnh chụp của `run` lúc rời màn lặp ải, trong `app.jsx`), không vẽ từ `run`. Đồ mới hiện khi bấm nút hoặc mở lại tab. Việc được phép đổi giữa chuỗi thì bọc bằng `onLive`; mọi việc đổi trang bị bị khoá qua `inCombat`. Thêm tab hay cửa sổ đọc nhân vật trong trận thì phải dùng `seenRun`.
- v1.1.7d: **ải đã thắng là xong** (`settleRun`, `notBegun` trong `src/state/save.js`): ải kế tiếp chưa đánh lượt nào không phải trận dở, nên không khoá tab Nhân vật, Công pháp, song đấu và boss mùa. Test cần trận dở thì gọi `begun(g)`.
- v1.1.7d: báo cáo của đợt thua mang theo nhật ký (`keepLog`, `LogLines` trong `reports.jsx`), chỉ giữ cho lần thua mới nhất.
- v1.1.7d: **boss mùa không còn dừng ở 80 lượt của boss** (Ân quyết 29/12), chỉ còn 400 lượt của nhân vật. `SEASON.pastTurns` chỉ để đánh lại trận cũ từng dừng ở đó (`seasonPart`): không xoá trước hết mùa. Không tăng `ENGINE_VER` vì mọi trận khác ra kết quả như cũ.
- v1.1.7d: mọi bộ đều rơi ở Cốt truyện và Vô tận (trước đó Chiến Vương bị bỏ sót), nên `SRC_VER` là 2 và `OLD_RULES` có `1.1.5b/1`.
- v1.1.7d: hạn mùa tính theo giờ máy chủ (`BOARD.now()`), không dùng `Date.now()`. Mốc mùa cạnh tiêu đề Bảng Anh Hùng là `SeasonDates` (`board.jsx`), lấy từ `SEASON.start` và `SEASON.end`: “Mùa 1” và hai ngày cùng phông cùng màu, thanh mảnh ở giữa; điện thoại chỉ có hai ngày; không ghi ngày trao thưởng (Ân yêu cầu 29/12).
- v1.1.7c: hai bài nhạc (`SONGS` trong `src/audio/audio.js`): “Đường Anh Hùng” và “Trước Giờ Khép Gông” (`gong.mp3`, soạn bằng `tools/music_gong.py`). **Bài đã chọn phát xuyên suốt mọi màn chơi** (Ân yêu cầu 28/12), không còn bài riêng cho từng chế độ. Không bao giờ có hai bài cùng kêu: bài cũ tắt ngay lúc đổi, bài mới chờ đĩa đứng yên 0,26 giây. Đổi bài bằng đĩa nhạc trong Cài đặt (`SongDisc`): xoay quá 75°, chạm, hoặc phím mũi tên. Thêm bài mới thì thêm vào `SONGS`, `MUS.SECS` và `CREDITS.txt`.
- v1.1.7c: Cài đặt chỉ có **một cỡ chữ** (trừ tiêu đề); “Độ sáng” là công tắc (`DaySwitch`). Không dùng `btn--sm` trong cửa sổ này.
- v1.1.7c: số lớn đi qua `tellNum` (đủ số tới dưới 10 triệu, sau đó M, B, T) hoặc `fmtDmg` trong `src/ui/season.jsx`. Điểm trận boss mùa vẫn ghi đủ từng số.
- v1.1.7c: bỏ trận đang đánh dở phải hỏi trước (`askDrop` trong `app.jsx`; test dùng `drop_battle`). `Win` tự nhận tiêu điểm bàn phím, giữ phím Tab bên trong và trả về nút đã mở nó. Kiểu của tab Phiêu lưu nằm ở `src/css/adventure.css`.
- v1.1.7: **boss mùa tối đa 400 lượt của nhân vật** (`SEASON.maxActs`, Ân duyệt 27/12), đủ lượt thì trận kết thúc và được ghi. Lý do: công pháp Hư Không cùng phúc tinh đẩy lượt giữ được boss hàng nghìn lượt. Trận dài hơn, từ tab cũ hoặc trong hàng `todo`, được tính 400 lượt đầu (`seasonCut`). Điểm ghi trước đó mà quá 400 lượt được tính lại ở v1.1.7b theo 400 lượt đầu (Ân duyệt 28/12): dấu `eras` 12 đưa trận vào `todo`, `again` tính lại, bản cũ nằm ở bảng `trims` tới hết mùa, cách khôi phục ở cuối `queries.sql`. Không tăng `ENGINE_VER` vì trận trong 400 lượt ra kết quả như cũ.
- v1.1.7: **Bách khoa là biểu tượng cạnh Cài đặt** (`.nav-book`, Ân duyệt 27/12), còn 6 tab; `HUB_TABS` vẫn giữ mục `book` với `sign:1` vì phím và thứ tự dùng chung.
- v1.1.6j: **khung phạt ba mức, dừng ở hết mùa** (Ân quyết 27/12), tất cả qua `punish` trong `worker.src.js`. Mức 1 chưa rõ: chỉ không tính, không bao giờ cộng dồn lên mức trên. Mức 2 sai lặp lại (`SOFT`: 3 vé liền sai): xoá thành tích mùa, rời bảng 7 ngày (`heroes.why = "pause:<tới khi nào>"`, hỏi bằng `barred()`), tái phạm thì trình duyệt bị chặn tới hết mùa. Mức 3 không thể có (sửa bản lưu, cấp tăng quá mức thời gian cho phép, tăng tốc, đồ của người bị phạt): trình duyệt bị chặn tới hết mùa, **xoá nhân vật không mở khoá nữa**, tái phạm trên cùng mạng thì mạng bị chặn thêm 7 ngày. Không xoá nhân vật; số cũ nằm trong `cases.ev`, trận boss giữ 3 ngày (`st = 4`), cách gỡ ở cuối `queries.sql`. Ai bị phạt trước bản này giữ luật cũ (dấu `eras` 11).
- v1.1.6j: **ải cao nhất từ 20 trở lên phải nộp trận thắng ải đó** (`bestGo`, `/b/proof` với `best: 1`; game giữ trận trong `st.best` của `board.js`), không có trận thì ải không được ghi và bảng nói rõ (`redo`). Xin lại vé thì nhận **đúng vé đang mở**. `spentDoubt` và `progressNeed` (`src/engine/check.js`) so cấp, sách, bụi, đá với số đợt đã thắng: **đổi tỉ lệ rơi, giá Cửa hàng, giá nâng cấp hay kinh nghiệm thì phải xem lại hai hàm này**, rồi chạy `rules.mjs`. `tooFast` so hai bản lưu theo đồng hồ máy chủ: lần đầu chỉ từ chối, lần sau vẫn sai mới phạt; chưa có bản lưu trước thì không phạt.
- v1.1.6j: **đánh nhanh không phải là gian lận.** Giữ phím 1, 2, 3 ra một chiêu mỗi 13 đến 30 ms (Auto là 180 ms). Mốc 120 ms cũ từng từ chối oan trận thật nên đã bỏ; tốc độ không làm tăng sát thương, vì máy chủ đánh lại từng chiêu. Tăng tốc trang vẫn bị bắt bằng đồng hồ (`fastClock`) và tốc độ vượt đợt (`WAVE_MS`). Muốn đặt mốc thời gian mới thì đo bằng cả giữ phím trên trang thật trước.
- v1.1.6j: trận boss mùa được đánh tới tám giờ (`RUN_LIFE`), trận dài được đánh lại từng phần (`seasonPart`). Trận bị từ chối oan nằm ở bảng `todo`, máy chủ tự chấm lại (`again`).
- v1.1.6i: **hai phối đồ** (`swapKit`, `kitIds`, `kitNo` trong `src/state/inventory.js`). Phối đồ đang mặc chính là `equips` + `martial`; `kit` trong bản lưu giữ phối đồ còn lại bằng id: `{on, eq, art}`. Món của phối đồ kia vẫn nằm trong túi, dùng chung được, và **mọi đường phân rã phải bỏ qua `kitIds`**. Chữ trong game là “phối đồ”, vì “bộ” đã dùng cho bộ trang bị.
- v1.1.6i: **tự kiểm lúc 00:00** (`nightCheck`, bảng `checks`, cùng lượt với dọn): so thẻ mọi nhân vật trên bảng với bảng số; ai mang nhãn thì được theo dõi từ nửa đêm đầu, nửa đêm sau gỡ nhãn nếu đã có ít nhất 5 trận đánh lại đúng và không có dấu gian lận nào. Tối đa 40 nhân vật mỗi đêm. `tests/server/midnight.mjs` canh việc này.
- v1.1.6i: **không còn thanh đầu trang** (Ân yêu cầu 27/12). **Cài đặt không phải một tab** (Ân yêu cầu 27/12): biểu tượng không khung (`.nav-set`, `data-menu-btn`), màn nào cũng có, ở mép phải trên máy tính và chân cột tab trên điện thoại. Nút "Có bản mới" đứng sau tab cuối; trên điện thoại chỉ có ở màn chính (`rail` trong `app.jsx`, `.rd-new`). Điện thoại từ 800 px hiện tên tab, tiếng Anh dùng tên ngắn (`HUB_TABS.s`). Tất cả ở `src/css/no-header.css`, mục test "1.1.6i settings and bar" canh. Chiến tích chỉ hiện ở Cửa hàng; tên chế độ ở hàng lượt đánh. Đừng thêm lại đoạn mô tả đã bỏ: để ở `title` hoặc nhấn giữ, nút ? và Bách khoa.
- v1.1.6i: **Bách khoa tám chương** (`CODEX_CATS` trong `ui/codex.jsx`, `p` là các trang hướng dẫn của chương; khoá trang không đổi, khoá chương cũ dịch qua `CX_OLD`). Công thức nằm ở `ui/formulas.jsx` (`CODEX_FX`), số lấy từ engine: **đổi luật chiến đấu thì xem lại khung đó**, mục test "1.1.6i encyclopedia" so từng công thức với engine. Quy cách: chữ căn trái, số căn phải, đầu cột theo cột; bảng dưới bốn cột gom về bên trái; mọi khung chung một mép trái; dùng `CxFrame`, `CxTable`, `CxFacts`, không viết bảng tay.
- v1.1.6i: chữ bớt trên điện thoại nằm ở `src/css/phone-less.css`; chữ mẫu đồng ý 8pt chỉ trên điện thoại.
- v1.1.6i: sổ `agreed` ghi mọi lần đồng ý chữ mới (trước đây chỉ ghi khi gặp mạng mới), dấu `eras` 10 ghi bù từ dữ liệu chơi. Đồng hồ hạn mức ghi từng bước nhỏ khi ngày còn vắng (`tell`).
- v1.1.6h: **không còn xuất, nhập tệp lưu.** Mã khôi phục là đường duy nhất: một nhân vật, một mã, một bản ghi. `saveProblems` (`src/engine/check.js`) nay chạy ở máy chủ cho mọi bản lưu gửi lên: con số không thể có thì phạt ngay (`saveForged`), sai bảng thì nhân vật mới bị từ chối bản đó (giữ bản tốt trước), nhân vật cũ vẫn được nhận. **Đổi bảng trang bị, công thức nâng cấp hay nhánh thì phải xem lại hàm này**, kẻo bản lưu hợp lệ bị từ chối. Máy chủ giữ ba bản (`saves`, `copies` k = d, w). Đổi mã: `/b/code`. Thiết bị cũ lấy lại nhân vật trong 7 ngày không cần mã (`moves`, `back: 1`), lấy lại thì mã đổi luôn.
- v1.1.6h: **phải đồng ý chia sẻ dữ liệu mới chơi được** (Ân quyết 26/12, mẫu A; đã được báo rủi ro với Luật 91/2025/QH15 về tự nguyện). `TelGate` trong `ui/play-data.jsx` đứng trước mọi màn hình. Đã đồng ý thì game vẫn mở khi máy chủ mất. Danh sách đầy đủ (`TEL_TXT.full`) ghi từng loại dữ liệu và thời gian giữ: **thêm loại dữ liệu hay đổi thời gian giữ thì sửa ở đó và tăng `NET_VER`**.
- v1.1.6h: **dấu gian lận.** Mọi hình phạt đi qua `punish` (`worker.src.js`) và để lại một dòng ngắn trong `cases` (khoảng 250 byte: lý do, thứ tìm thấy, vài con số) cùng dấu một chiều của trang bị đã nâng (`marks`). Trình duyệt bị phạt gửi gì lên cũng bị trả về sau một lần đọc, không ghi gì. Ba ngày sau, vé, bản cũ, trận và dữ liệu chơi của nhân vật đó bị dọn; dấu ở lại tới hết mùa, kể cả khi người chơi xoá dữ liệu. Nhân vật mới mang từ 3 món của người bị phạt thì bị nhận ra (`carried`). Dùng mã lấy nhân vật bị phạt thì trình duyệt mới cũng bị phạt. Tái phạm trong mùa (bản lưu sửa **hoặc** tăng tốc) là `locked`. Cách gỡ khi phạt nhầm ở cuối `queries.sql`.
- v1.1.6h: **đánh lại mọi trận.** Mỗi vé: một trận ngắn ngẫu nhiên đánh lại ngay; các trận còn lại máy chủ trả về danh sách có chữ ký (`owes`), game nộp dần qua `/b/proof` và nhận biên nhận, trình ở vé sau (`done`). Không ghi D1 khi mọi thứ đúng. Thiếu biên nhận thì vé đó bị nợ (`proofs.s`), nợ 5 vé thì không tính nữa (`unproven`). Trận sai được giữ nguyên trong `proofs` (st = 2) để xem.
- v1.1.6h: **đồng hồ hạn mức** (`gauge`, `loadOf`): dùng quá nhanh so với giờ trong ngày thì chỉ đánh lại một trận ngẫu nhiên và trận lập kỷ lục mỗi vé (20 hạng đầu vẫn đủ); quá 90% thì game gửi thưa gấp đôi (`ease`). Xem ở `/config` → `day`.
- v1.1.6h: lỗi của game tự gửi về `/x`, bảng `faults` gộp lỗi giống nhau. Bản lưu bị từ chối cũng đếm ở đó (br = `save`). **Xem bảng này sau mỗi lần phát hành.**
- v1.1.6h: nhạc dựng sẵn thành tệp. Bản cũ tổng hợp trực tiếp làm khựng lần chạm đầu và thỉnh thoảng làm sập trang trên Safari (khoảng 3 trong 70 phiên dài; bản mới 0 trong 140).
- v1.1.6c: nhân vật từ tệp nhập (`imp`, nhãn cũ `imported save`) được **máy chủ tự kiểm** bằng `verdict` (`cardProblem` + `cardDoubt` trong `src/engine/check.js`). `settle` kiểm các mục đang mang nhãn khi bảng hay trang nhân vật được đọc, ghi kết quả một lần. Đạt thì mất nhãn, không đạt thì `failed check`: nhãn ở lại tới khi thẻ mới đạt. `tests/server/verify.py` canh việc này.
- v1.1.6d: **một bảng cho mỗi 5 phút, giống nhau với mọi người.** Cloudflare chạy nhiều bản sao của Worker cùng lúc; bản sao nào được hỏi đầu tiên trong lượt thì lập danh sách và ghi vào bảng `boards`, các bản sao khác đọc lại đúng dòng đó (`boardList`). Cùng giờ cập nhật phải là cùng nội dung: **không nhớ danh sách quá một lượt cập nhật, không trộn số của máy người xem vào hàng trên bảng**. Trình duyệt canh giờ theo đồng hồ máy chủ (`skew` trong `board.js`, máy chủ gửi `now`), bảng đang mở tự lấy bản mới mỗi lượt, nghỉ sau 30 phút không ai chạm. Danh sách cũ thì có dấu `late` và bảng nói rõ. Mọi cỡ màn hình hiện cùng các cột. `tests/server/board.py` đặt năm thiết bị lệch giờ cạnh nhau và so từng ô.
- v1.1.6d: **chặn nhân vật cày bằng công cụ tăng tốc trang.** Mỗi lệnh gửi kèm giờ của trình duyệt (`n`); `fastClock` trong `worker.src.js` so với giờ máy chủ, nhớ ở bảng `clocks`. Chỉ tính khi độ lệch **tăng liên tục** (4 lần liền, tổng từ 10 phút): đồng hồ sai cố định, chỉnh giờ một lần, máy ngủ dậy đều không bị. Bị bắt thì nhân vật thành `removed` với lý do `clock` (không xoá gì, cách gỡ ở cuối `queries.sql`), và trình duyệt đó không ghi được ải hay trận boss nữa. `progressDoubt` (`src/engine/check.js`) so cấp và tinh thông với số quái đã hạ, dùng cho bảng lẫn tệp nhập: **đổi công thức kinh nghiệm thì phải xem lại hàm này**. Lên bảng nhờ trận boss mà chưa có ải ghi nhận từ 20 trở lên thì mang nhãn `no clears`. `tests/server/clock.py` canh các việc này.
- v1.1.6c: trận boss mùa đã được kiểm tra **tự đưa nhân vật lên bảng** (`enter` trong `worker.src.js`), không cần có mục trước. Ải cao nhất vẫn chỉ tính ải đã ghi, chưa có thì hiện "—". Chỉ nhân vật bị gỡ bằng tay mới bị từ chối (`entry`). Chưa chia sẻ dữ liệu chơi thì game hỏi trước khi vào trận. `tests/server/board.py` canh hai việc này, với hai bản sao Worker.
- v1.1.6d: **vé** (`ticket` trong `worker.src.js`, bảng `sources`, `tickets`). Mỗi lần gửi gói, game báo đã thắng gì; máy chủ kiểm thời gian, ải nhảy cóc, và đánh lại ngẫu nhiên một trận. Sai 3 lần **liền** thì gỡ khỏi bảng (`replay`), đúng một lần là xoá đếm. Trận có kỹ năng khác bảng (`x: 2`) không bị tính là sai. Món không rõ nguồn chỉ mang nhãn `source`, không bị chặn. Không tự xoá nhân vật: người bị gỡ thấy lý do ở `BarredModal`, tự chọn chơi tiếp hoặc xoá làm lại.
- v1.1.6d: **một gói mỗi 15 phút** (10 phút trước v1.1.6h; dữ liệu chơi đi kèm nửa giờ một lần) (`/sync`, `sync` trong `board.js`) thay cho bốn, năm lệnh rời. Bản lưu nén gzip (`z:`). Lượt vượt ải không lưu từng dòng nữa, chỉ còn `heads`. Dữ liệu chơi gộp thành sự kiện `run`; xem qua `events_all` và `stages`.
- v1.1.6d: **dọn hằng đêm** (03:17; từ v1.1.6i là 00:00) (`scheduled`, `triggers` trong `wrangler.jsonc`). Đêm đầu xoá hẳn các bảng cũ trong `OLD_TABLES` và dữ liệu chơi trước v1.1.5b. `tests/server/nightly.py` canh việc này.
- v1.1.6d: bảng đổi mỗi **5 phút** (`MINUTE`, `MIN` ở trình duyệt phải khớp) và hiện nhân vật **như trong trận boss mùa tốt nhất**, không phải trang bị đang mặc.
- Ở 844×390 cửa sổ Cài đặt đã đầy, thêm dòng mới là phải cuộn.
- v1.1.6d: chuỗi đánh lại (Vô tận và màn săn đã thắng) **chạy ngầm** qua `stepRun`, không vẽ sân đấu.
- v1.1.6c: trang đang mở **tự lên bản mới** (`src/net/update.js`). `version.json` do `tools/build.js` ghi, là tệp tĩnh nên không tốn lượt gọi; hỏi mỗi 15 phút và khi quay lại tab. Chỉ nạp khi đang ở màn chính, không có cửa sổ mở, không gõ dở: để yên 1 phút ở Phiêu lưu, hoặc tab bị khuất 20 giây. Không bao giờ giữa trận. Mỗi bản thử một lần, không được thì còn nút "Có bản mới". **Commit cả `version.json`.**
- v1.1.6e: trận dài đánh lại được theo từng phần (`replayPart`, `replayPack` trong `source.js`).
- v1.1.6e: ba hạng đầu của bảng nổi bật (Ân chọn 26/12): máy tính từ 1101 px có bục danh dự (`Podium` trong `src/ui/board.jsx`, `.pod` trong `src/css/board.css`), điện thoại và máy tính bảng giữ hàng cùng cột (`hb-top3`, `hb-r1..3`). Chưa đủ 3 người thì chỉ có hàng. Công pháp gợi ý cho người mới là `START_ART` (`src/ui/create.jsx`), chọn theo mô phỏng Cốt truyện.
- v1.1.6e: cách tính chi phí PvP trên gói miễn phí: phòng thức suốt trận, mỗi trận 7 phút tốn khoảng 52 trong 13.000 GB-giây mỗi ngày. **Phải gom mọi phòng vào một Durable Object**, đừng mỗi phòng một cái như phòng thử.
- v1.1.6f: **chặn bản lưu bị sửa tay**, phạt giống tăng tốc đồng hồ. Thẻ mang con số không món đồ nào mang nổi (`cardForged` trong `src/engine/check.js`, từ gấp rưỡi mức tối đa) thì cả trình duyệt bị gỡ khỏi bảng ngay với lý do `forged` (`barForged`, `clocks.bad = 2`; cách gỡ lệnh phạt ở `queries.sql`); xoá nhân vật thì trình duyệt sạch lại. Ải không được tính khi: Lực chiến quá `POWER_MAX` (500.000, nhân vật đúng luật mạnh nhất tìm được là 419.950), chưa có vé, hoặc đang có trận đánh lại sai chưa được một trận đúng xoá đi. Trong một gói, vé được xét trước nhật ký ải. Vé mang dấu `jump` vẫn bị đánh lại. **Tăng chỉ số trang bị, công pháp hay phúc tinh thì phải tính lại `POWER_MAX`.** `tests/server/forged.py` canh việc này.
- v1.1.6g: **nhân vật tạo từ bản này chỉ lên bảng với đồ có nguồn.** Lần chạy đầu, máy chủ ghi các nhân vật cũ vào `elders`: họ vẫn chỉ bị gắn nhãn. Nhân vật khác nằm ở `fresh`, gồm cả những ai chưa lên bảng mà máy chủ đã biết từ phút đầu (trước vé đầu chỉ có công pháp khởi đầu): trang bị hoặc công pháp từ Sử thi trở lên mà không có trên vé thì ải và trận boss không được tính (`worn`, `barFresh`), đồ rơi trong vé đó cũng thành không rõ nguồn (vé mang `source`). Không gỡ nhân vật, thay món là được tính lại; game báo món nào qua `odd` (`OddModal`). Món từ Hiếm trở xuống được miễn vì có thể rơi trước khi có vé.
- v1.1.6g: `fresh` còn giữ số Chiến tích kiếm được và đã tiêu (`purse`, `trophies` trong `source.js`), mua quá số kiếm được thì món đó không rõ nguồn; và số đợt thắng để so với cấp (`grownBy`). **Đổi cách kiếm Chiến tích, giá Cửa hàng hay kinh nghiệm thì phải xem lại hai hàm này**, rồi chạy `honest.mjs`.
- v1.1.6g: `pardons` nhớ ai đã bị phạt trong mùa; bị lần nữa thì trình duyệt mang `clocks.bad = 3`, lý do `locked`, tới khi `SEASON` đổi. (Từ v1.1.6j xoá nhân vật không còn mở khoá trình duyệt.)
- v1.1.6g: chữ của biểu mẫu mang số `NET_VER` (`telemetry.js`); ai đồng ý bản cũ thì được hỏi lại. Dữ liệu của người chưa đồng ý bản mới không được gắn với mạng (`nt`).
- v1.1.6g: **mạng** (`netOf`, bảng `nets`, `netbars`, `agreed`). Không lưu địa chỉ IP, chỉ lưu mã một chiều làm bằng khoá trong `vault`, xoá sau 30 ngày. Mạng nhớ lần sửa bản lưu đầu tiên (`pardons` dạng `n:mã`), nên xoá dữ liệu trình duyệt không xoá được tiền sự. Lần sau thì mạng bị chặn 7 ngày: chỉ áp dụng cho trình duyệt mới xuất hiện sau đó, vì nhiều người dùng chung một địa chỉ (trường học, mạng di động).
- v1.1.6g: vé mang thêm `rate`, máy chủ đối chiếu khi vé quay về: giữ nguyên trường này ở mọi chỗ chép vé. Tổng thời gian tối thiểu của mọi thứ đã thắng không được vượt thời gian thật (`busy`, dấu `rush`): **tăng tốc độ chơi thì phải tính lại**. Câu trả lời của máy chủ chỉ nói phần nào bị từ chối, không nói luật nào; lý do đầy đủ nằm trong `tickets.st`.
- v1.1.6g: test máy chủ coi nhân vật thử là nhân vật cũ (trigger trong `serve.mjs`); đặt `FRESH=1` để thử nhân vật mới, `BATTLES=1` để ải cao nhất phải có trận như trên máy chủ thật.
- v1.1.6g: thông báo năm phe mùa 2 (`src/ui/new-factions.jsx`, chỉ xem) hiện một lần ở màn chính (`homa_s2`), mở lại từ tab Phe phái. Ảnh hạng nhất trao ở màn chính sau hạn (`BOARD.finale`). Hết hạn thì nút là "Đánh thử" (`seaVerb`).
- Nhật ký trong game chỉ mô tả bản mới nhất và các bản không có đuôi chữ (`ChangelogModal`); vẫn viết đủ mục cho bản đuôi chữ trong `CHANGE_LOGS`, nó tự thu gọn khi có bản mới hơn.

**Đang chờ, chưa làm khi chưa được yêu cầu:**
- **Giữ 6 tab** (Ân huỷ phương án 5 tab ngày 27/12, rồi duyệt đưa Bách khoa thành biểu tượng): đừng đề xuất bớt thêm khi chưa được hỏi.
- Chưa làm từ đợt rà UI/UX 26/12: Auto tự sang đợt (để sang mùa 2, vì làm người chơi cày nhanh hơn).
- Bản sau: huân chương trên khung chân dung (không gọi là huy hiệu, vì đó là vật phẩm thăng bậc).
- v1.1.8 (sau 15/01/2027): RES và EFF cho quái, tinh anh, boss, chống choáng liên tục; giấu xúc xắc boss mùa bằng cách của `match.js`. v1.2.0: đấu trường PvP thời gian thực, dựng từ `server/room/`. **Chờ Ân duyệt từng bản**.
- Reset sang mùa mới (Ân quyết 26/12): **làm lại tất cả, chỉ giữ thứ trang trí**: tên và hình ảnh, gồm cả ảnh trao cho hạng nhất boss mùa. **Chưa đưa vào bản nào, chờ Ân yêu cầu.** Khi làm phải: ghi riêng các ảnh phe đã mở (nay mở theo tinh thông 10), giữ mã nhân vật và mã khôi phục, đặt lại mốc tiến độ trên máy chủ. Khi đó cân nhắc chặn hẳn đồ không rõ nguồn thay vì chỉ gắn nhãn.
- Mở game khi mất mạng (chưa làm được vì chưa có service worker). Bảng nhân vật mang nhãn `file` ghi "Nhập từ tệp", không phải cảnh báo.
- **Một bộ chỉ số cho mọi chế độ, không đặt số riêng cho PvE hay PvP** (Ân dặn 28/12).
- Bản cân bằng đầu tiên (mười bốn mục, trình lại 28/12, **chờ Ân duyệt**, chỉ ra sau 15/01/2027 vì đổi luật đấu). Đã đo: ở boss mùa Auto dùng công pháp phân thân không kém đánh tay, nó yếu vì các nhánh không cộng sức mạnh; trong song đấu thì Auto ước lượng sai đòn của đối thủ nên không gọi phân thân. Thử bộ trang bị trong song đấu phải cho mọi bộ cùng chỉ số chính bạo kích, nếu không kết quả sai.
- Mùa 2: đã trình ý tưởng và số liệu 28/12 trong tài liệu riêng của Ân, **chờ Ân duyệt**, chưa viết mã. Không ghi nội dung chưa công bố vào kho này vì kho công khai.
- Cần Ân quyết: chiêu Kích nổ không mạnh lên theo phẩm chất công pháp.
- Cốt truyện: chữ đang có trong game ở v1.1.6e vẫn là mốc cho tới khi Ân cho đưa thế giới mới vào. Không tự đặt thêm, hỏi trước.
- Bộ phe mới, **đã duyệt 26/12, mới chỉ có trong thông báo xem trước từ v1.1.6g**: Cựu Lịch (Elder Calendar), Nhát Cuối (Last Cut), Còn Thức (Still Awake), Ngàn Vết (Thousand Scars), Đe Lặng (Quiet Anvil); 25 danh hiệu, mỗi cái hai chữ; màn chọn phe bằng lá cờ. Năm biểu tượng dùng chung hình khe hở của Vết Nứt, mỗi phe một kiểu hình khối. Chữ về phe không nhắc hệ, không nhắc nhân vật đại diện.
- Ý tưởng để sau: huân chương và chân dung theo bậc, nhiệm vụ phe, tên miền riêng, tài khoản.

**Hạn chế đã biết:** Safari và Firefox mới thử bằng Playwright trên Linux (1.297 trận mẫu ra cùng kết quả), chưa thử trên iPhone thật.

Khi một bản mới ra hoặc một quy tắc đổi, cập nhật lại mục Hiện trạng và quy tắc liên quan trong file này.
