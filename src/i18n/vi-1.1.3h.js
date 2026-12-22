// v1.1.3h
Object.assign(I18N_VI,{
  "Round pictures in the Encyclopedia lists have their proper size; those of the bosses were far too large since v1.1.3g":"Ảnh tròn trong danh sách Bách khoa về đúng cỡ; ảnh boss bị quá to từ v1.1.3g",
  "Enemies at the start of the turn bar no longer cover the stage and the wave":"Kẻ địch ở đầu thanh lượt không còn che số ải và số đợt",
  "Common monsters and elites are painted too, each in the colour of its element: 13 pictures in five colours, with round icons in the turn bar, the reports and the Encyclopedia":"Quái thường và tinh anh cũng đã có tranh vẽ, mỗi con mang màu của hệ mình: 13 hình, mỗi hình năm màu, kèm icon tròn ở thanh lượt, báo cáo và Bách khoa",
  "Every enemy has the size of its kind. Elites are people and stand as tall as your hero; bats, hawks, sprites and nightmares hover above their shadow":"Mỗi kẻ địch có kích thước đúng loài. Tinh anh là người nên cao ngang nhân vật; dơi, chim ưng, tinh linh và ác mộng bay phía trên bóng của mình",
  "Pictures of the coming waves load ahead while you fight":"Ảnh của các đợt sau được tải trước trong lúc bạn đang đánh",
  "Each faction has a painted portrait, ink on paper: on the main menu and in the hero details of the Hero Board. Battle, gear and icons keep the coloured figure":"Mỗi phe có một chân dung vẽ mực trên giấy dó: ở menu chính và phần hồ sơ chi tiết của Bảng Anh Hùng. Trận đấu, trang bị và icon vẫn dùng hình màu",
  "The opposing faction has its own box, always open: who it is and why, what it costs you now, the next step and the most it can cost, and how your hits change against both factions":"Phe đối lập có khối riêng luôn hiện: là phe nào và vì sao, đang trừ bạn bao nhiêu, mốc kế tiếp, mức trừ tối đa, và đòn của bạn thay đổi thế nào với cả hai phe",
  "After a change of faction the standings show the right opposing faction; before, the old one stayed below zero and the new one showed 0 although its losses already applied":"Sau khi đổi phe, điểm phe hiện đúng phe đối lập; trước đây phe cũ vẫn giữ điểm âm còn phe mới hiện 0 dù đã bị trừ chỉ số",
  "Filter the bag by main stat, for one type or for all gear, with the number of pieces for each stat; substats have their own filter":"Lọc túi đồ theo chỉ số chính, cho một loại hoặc mọi trang bị, kèm số món của từng chỉ số; chỉ số phụ có bộ lọc riêng",
  "Opposing":"Đối lập",
  "Your opposing faction":"Phe đối lập của bạn",
  "Opposing faction":"Phe đối lập",
  "Opposing faction if you join":"Phe đối lập nếu bạn gia nhập",
  "Opposing faction — no losses yet":"Phe đối lập — chưa bị trừ gì",
  "Most · Lv.50":"Tối đa · Cấp 50",
  "Damage reduction":"Giảm sát thương nhận",
  "Damage over time":"Sát thương theo lượt",
  "All damage":"Mọi sát thương",
  "Burn damage taken":"Sát thương thiêu đốt phải nhận",
  "Debuff duration":"Thời gian hiệu ứng xấu",
  "HP Regen":"Hồi HP mỗi lượt",
  "All five steps are reached; it will not get worse.":"Đã tới đủ năm mốc, không bị trừ thêm nữa.",
  "The losses count in every battle, not only against that faction. A stat that is already 0 cannot go lower.":"Phần bị trừ có hiệu lực trong mọi trận, không chỉ khi gặp phe đó. Chỉ số đang là 0 thì không giảm thêm.",
  "Your hits":"Đòn của bạn",
  ", CRT −20%":", CRT −20%",
  "Monsters hit you equally hard, whatever their faction.":"Quái đánh bạn mạnh như nhau, bất kể hệ nào.",
  "Substat":"Chỉ số phụ",
  "Any main stat":"Mọi chỉ số chính",
  "Any substat":"Mọi chỉ số phụ",
  "Filter by main stat":"Lọc theo chỉ số chính",
  "Filter by substat":"Lọc theo chỉ số phụ",
  "−1 turn":"−1 lượt",
});
_R(/^Now · Lv\.(\d+)$/,m=>`Hiện tại · Cấp ${m[1]}`);
_R(/^Next step at Lv\.(\d+):$/,m=>`Mốc kế tiếp ở Cấp ${m[1]}:`);
_R(/^on (Fire|Water|Wood|Metal|Earth)$/,m=>`vào hệ ${T(m[1])}`);
_R(/^(\w+) counters (\w+), so the two factions stand against each other\. As your proficiency with \w+ grows, some of your own stats go down, until Lv\.50\.$/,m=>`Hệ ${T(m[1])} khắc hệ ${T(m[2])} nên hai phe đối lập nhau. Thành thạo hệ ${T(m[1])} của bạn càng cao thì một số chỉ số của chính bạn càng giảm, dừng lại ở Cấp 50.`);
