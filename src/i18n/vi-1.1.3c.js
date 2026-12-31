// v1.1.3c: strings that were still shown in English
Object.assign(I18N_VI,{
  "Auto is on":"Tự động đang bật","Auto is off":"Tự động đang tắt","Battle controls":"Điều khiển trận đấu",
  "Not now":"Để sau",
  "Main stat":"Chỉ số chính","Any":"Bất kỳ","Clear the search":"Xóa ô tìm kiếm","Make the log large":"Phóng to nhật ký","Make the log small":"Thu nhỏ nhật ký",
  "Filter by school":"Lọc theo lưu phái","Filter by tier":"Lọc theo bậc","Filter by rarity":"Lọc theo độ hiếm","Filter by type":"Lọc theo loại","Filter by set":"Lọc theo bộ",
  "See my code":"Xem mã của tôi","The copy is off":"Đã tắt bản lưu máy chủ",
  "Equip":"Trang bị","Reforge to:":"Rèn lại thành:","Reroll":"Quay lại chỉ số","Also:":"Thêm:","Immortality Achieved":"Chứng thành Bất tử",
  "☰ Menu":"☰ Màn chính","This skill is at +15":"Chiêu này đã đạt +15","No martial art":"Chưa có công pháp",
  "Choose a language. You can change it later from the ⚙ icon at the top right.":"Chọn ngôn ngữ. Có thể đổi lại ở biểu tượng ⚙ góc trên bên phải.",
  "Neutral faction":"Phe trung lập","Favor — no milestones reached yet":"Thiện cảm — chưa đạt mốc nào",
  "School to dismantle":"Lưu phái cần phân rã","Tier to dismantle":"Bậc cần phân rã","Gear type to sell":"Loại trang bị cần dọn","Set to sell":"Bộ cần dọn","Highest rarity to remove":"Độ hiếm cao nhất sẽ dọn",
  "Replay Hunt":"Săn lại","→ Random Manual":"→ Sách võ ngẫu nhiên","🔮 Change Element Path":"🔮 Đổi phe phái","Confirm":"Xác nhận",
  "Hero Board (U)":"Bảng Anh Hùng (U)","your art":"công pháp của bạn","Buffs":"Hiệu ứng có lợi","T1 skills":"Chiêu bậc 1","T2 skills (fusion)":"Chiêu bậc 2 (dung hợp)","Clear Hard":"Vượt mức Khó","Clear Insane":"Vượt mức Địa ngục",
  "🔓 Art unlocked":"🔓 Đã mở khóa công pháp","🔒 Art locked":"🔒 Đã khóa công pháp","Need 2 arts":"Cần 2 công pháp","⚗ Fusion failed! Both arts consumed.":"⚗ Dung hợp thất bại! Cả hai công pháp đã mất.",
  "Arts":"Công pháp","Codex":"Bách khoa","Various artists":"Nhiều tác giả","· Dust:":"· Bụi:","✦ Enhanced":"✦ Đã cường hóa","and":"và",
  "Now wearing":"Đang mặc","Suggested":"Đề xuất","Nothing worn":"Chưa mặc gì","Item details":"Chi tiết vật phẩm",
  "Recovery code":"Mã khôi phục","This hero":"Nhân vật này","Bring a hero back":"Khôi phục nhân vật","Restore a hero with a code":"Khôi phục nhân vật bằng mã",
  "Turn on the copy":"Bật bản lưu máy chủ","Copy":"Sao chép","Write this code down. Anyone who has it can take this hero.":"Hãy ghi lại mã này. Ai có mã đều lấy được nhân vật này.","No copy yet":"Chưa có bản lưu","Save a copy now":"Lưu ngay",
  "Find":"Tìm","Searching…":"Đang tìm…","Bring this hero back":"Lấy lại nhân vật này","The hero in this browser goes back to that copy.":"Nhân vật trong trình duyệt này sẽ quay về bản lưu đó.",
  "No hero matches this code. Check each letter.":"Không có nhân vật nào khớp mã này. Hãy kiểm tra từng ký tự.",
  "The code is right, but the server has no copy of this hero yet. Open the game once on the old device, then try again.":"Mã đúng, nhưng máy chủ chưa có bản lưu của nhân vật này. Hãy mở game một lần trên thiết bị cũ rồi thử lại.",
  "The server cannot be reached. Try again later.":"Không kết nối được máy chủ. Hãy thử lại sau.","The server is not ready for this yet. Try again later.":"Máy chủ chưa hỗ trợ chức năng này. Hãy thử lại sau.",
  "✅ Your hero is back":"✅ Đã lấy lại nhân vật","📋 Code copied":"📋 Đã sao chép mã",
});
Object.assign(I18N_VI_NUM,{
  "→ # Dust":"→ # bụi","Step # of #":"Bước # trên #","reached #!":"đạt #!",
});
_R(/^(.+) volume$/,m=>`Âm lượng ${T(m[1]).toLowerCase()}`);
_R(/^Suits (.+)$/,m=>`Hợp với ${T(m[1])}`);
_R(/^☠ (.+) poison (\d+) \((\d+)x\)$/,m=>`☠ ${T(m[1])} trúng độc ${m[2]} (${m[3]} tầng)`);
_R(/^☠ Poison (\d+) \((\d+)x\)$/,m=>`☠ Trúng độc ${m[1]} (${m[2]} tầng)`);
_R(/^⬇ (.+) ATK Down from Clone$/,m=>`⬇ ${T(m[1])} bị Phân thân làm Giảm ATK`);
_R(/^· (\d+) turns?$/,m=>`· ${m[1]} lượt`);
_R(/^Power ×([\d.]+) · Cooldown (\d+) · (.+)$/,m=>`Sức mạnh ×${m[1]} · Hồi chiêu ${m[2]} · ${T(m[3])}`);
_R(/^Last copy: (.+)$/,m=>`Lưu lần cuối: ${m[1]}`);
_R(/^Saved: (.+)$/,m=>`Đã lưu: ${m[1]}`);
// change log
Object.assign(I18N_VI,{
  "Recovery":"Khôi phục",
  "Vietnamese":"Tiếng Việt",
  "Heroes are drawn by faction: Metal, Wood, Water, Fire and Earth each have their own figure in battle, on the main menu and between the gear slots":"Nhân vật được vẽ riêng theo phe: Kim, Mộc, Thủy, Hỏa, Thổ có dáng riêng trong trận, ở menu chính và giữa các ô trang bị",
  "The battlefield has depth: fighters stand on the same ground, staggered from front to back, so a full wave takes less width on phones":"Sân đấu có chiều sâu: các bên đứng trên cùng một mặt đất, so le từ trước ra sau, nên cả đợt quái chiếm ít bề ngang hơn trên điện thoại",
  "The info boxes and HP bars stay in line when a Shadow Clone is summoned or effects are added":"Hộp thông tin và thanh máu không còn lệch khi triệu hồi Bóng phân thân hoặc khi có thêm hiệu ứng",
  "Gear Advisor shows pictures: the piece you wear → the piece suggested, with its gains; hover or tap a picture to compare":"Cố vấn trang bị dùng hình: món đang mặc → món đề xuất, kèm mức tăng; rê chuột hoặc chạm vào hình để so sánh",
  "The details of a bag item stay docked at the bottom of the view, however full the bag is":"Cửa sổ chi tiết món đồ luôn nằm ở đáy khung nhìn, dù túi có nhiều đồ đến đâu",
  "Every chosen button looks the same again: no shadow line under 1×, 2× and Skills":"Mọi nút đang bật lại có cùng một kiểu: bỏ vạch bóng dưới 1×, 2× và Kỹ năng",
  "Martial arts carry a rarity tag like gear, in Martial Arts, Fusion, the main menu, tips and the Hero Board":"Công pháp có tag độ hiếm như trang bị ở tab Công pháp, khung Dung hợp, menu chính, ô thông tin và Bảng Anh Hùng",
  "Hero Board details no longer repeat the level: under the name are the rank and the title":"Chi tiết ở Bảng Anh Hùng không còn lặp lại cấp: dưới tên chỉ còn mốc đột phá và danh hiệu",
  "A recovery code now brings the whole hero back on a new device: enter it on the first screen or under Recovery code on the main menu":"Mã khôi phục nay lấy lại được trọn vẹn nhân vật trên thiết bị mới: nhập ở màn hình đầu hoặc ở nút Mã khôi phục trên menu chính",
  "For this the server keeps a copy of your save if you share play data. You can turn the copy off under Recovery code; deleting your shared data deletes it too":"Để làm được vậy, máy chủ giữ một bản lưu nếu bạn chia sẻ dữ liệu chơi. Bạn có thể tắt bản lưu ở mục Mã khôi phục; khi xóa dữ liệu đã chia sẻ, bản này cũng bị xóa",
  "Texts that were still in English are translated: the Equip button, the end of the Story, dust and fusion notes and many battle-log lines":"Đã dịch các chỗ còn tiếng Anh: nút Trang bị, màn kết Cốt truyện, ghi chú bụi và dung hợp, cùng nhiều dòng nhật ký trận đấu",
});
_R(/^Main stat of (.+)$/,m=>`Chỉ số chính của ${T(m[1])}`);
_R(/^No (.+) with (\S+) in the bag$/,m=>`Không có ${T(m[1])} nào có ${T(m[2])} trong túi`);
Object.assign(I18N_VI,{
  "The battlefield takes the whole width and is taller, with smaller fighters. Under it, in one row: your card, the target, the skills, the log (a button on phones)":"Khung chiến đấu trải hết chiều ngang và cao hơn, các nhân vật nhỏ lại. Bên dưới là một hàng theo thứ tự: thẻ của bạn, mục tiêu, chiêu thức, nhật ký (trên điện thoại là một nút)",
  "Skills are compact tiles: icon, effect icons and damage. Point at a tile (or hold it on a phone) for its name and text; Skill Settings stands beside them":"Chiêu thức là ô nhỏ gọn: icon, icon hiệu ứng và sát thương. Trỏ vào ô (hoặc giữ trên điện thoại) để đọc tên và mô tả; nút Cài đặt kỹ năng nằm ngay cạnh",
  "Auto is a ring that turns while it is on; it sits with 1× and 2× in the top right corner of the battlefield":"Tự động là một vòng xoay, quay khi đang bật; nằm cùng 1× và 2× ở góc trên bên phải khung chiến đấu",
  "The Hero Board shows your current faction at your next Endless clear, even without a new best; a paused battle no longer brings the old faction back":"Bảng Anh Hùng hiện đúng hệ hiện tại sau lần vượt ải Vô Tận kế tiếp, kể cả khi không lập kỷ lục mới; trận đang tạm dừng cũng không còn đưa hệ cũ trở lại",
  "Rank-up can wait: Not now closes the window and keeps the same three blessings":"Có thể hoãn thăng bậc: bấm Để sau để rời cửa sổ, ba phúc lành được giữ nguyên",
  "Gear Advisor: fix the main stat of boots, necklace and ring":"Cố vấn trang bị: cố định được chỉ số chính của giày, bùa hộ mệnh và nhẫn",
  "Filters and clean-up of the bag and the art library show set and school icons and rarity colours":"Phần lọc và dọn túi đồ, kho công pháp có icon bộ, icon lưu phái và màu độ hiếm",
  "Encyclopedia: ↺ Reset filters, and ✕ clears the search":"Bách khoa: thêm ↺ Đặt lại bộ lọc, và ✕ để xoá ô tìm kiếm",
  "The hero on the main menu stands in an upright frame":"Nhân vật ở menu chính đứng trong khung dọc",
});
