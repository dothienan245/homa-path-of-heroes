// v1.1.3d: the new Character and battle screens
Object.assign(I18N_VI,{
  "Worn now":"Đang mặc","Worn":"Đang mặc","Empty — pick a piece in the bag":"Ô trống — chọn một món trong túi","No set pieces worn":"Chưa mặc món nào thuộc bộ","Gear sets":"Bộ trang bị",
  "If worn":"Nếu mặc món này","Power rating":"Lực chiến","No change":"Không đổi","Its next hit can defeat you":"Đòn kế tiếp của nó đủ hạ gục bạn","Next turn:":"Lượt tới:",
  "Next wave":"Đợt tiếp","Next stage":"Ải tiếp","Boss Wave":"Đợt trùm","Clone":"Phân thân",
  "Text size":"Cỡ chữ",
  "The six slots now show pictures only, large: the whole cell carries the rarity colour, the set icon stands bottom left, the level top right. The bag uses the same cells":"Sáu ô trang bị giờ chỉ còn hình, cỡ lớn: cả ô mang màu độ hiếm, icon bộ ở góc dưới trái, cấp cường hoá ở góc trên phải. Túi đồ dùng cùng kiểu ô",
  "Slots with a fixed main stat stand on the left (sword, helmet, armor), slots where it varies on the right (amulet, ring, boots)":"Các ô có chỉ số chính cố định đứng bên trái (kiếm, mũ, giáp), các ô có chỉ số chính thay đổi đứng bên phải (bùa hộ mệnh, nhẫn, giày)",
  "Choose a slot and the worn piece opens with all its substats while the bag shows only that slot. Choose a piece in the bag and the one you wear opens beside it":"Bấm một ô thì món đang mặc mở ra với mọi chỉ số phụ, còn túi chỉ hiện loại đó. Bấm một món trong túi thì món đang mặc cùng loại mở ra bên cạnh",
  "A fixed table shows what changes if you wear a piece: Power on top, then every stat always in the same place":"Bảng cố định cho biết điều gì thay đổi nếu mặc món đồ: Lực chiến ở trên, mỗi chỉ số luôn ở một chỗ",
  "The bonuses of your gear sets are listed under the hero":"Hiệu ứng các bộ đang mặc được liệt kê dưới nhân vật",
  "The battlefield fills the screen. HP and effects stand over each enemy: the target shows all of them, the others the three that matter most":"Sân đấu chiếm trọn màn hình. Máu và hiệu ứng nằm trên đầu từng kẻ địch: mục tiêu hiện đủ, các kẻ địch khác hiện ba hiệu ứng quan trọng nhất",
  "Bosses and rival heroes have their own bar at the top with their next move. Other enemies only warn you with a red mark when their next hit can defeat you; point at an enemy for its stats and next move":"Trùm và đối thủ song đấu có thanh riêng phía trên, kèm đòn kế tiếp. Kẻ địch khác chỉ báo bằng dấu đỏ khi đòn kế tiếp đủ hạ gục bạn; trỏ vào kẻ địch để xem chỉ số và đòn kế tiếp",
  "Skills are round buttons in the corner. A ready skill has a bright ring, a cooling one goes dark and shows the turns left":"Chiêu thức là nút tròn ở góc. Chiêu sẵn sàng có vòng sáng, chiêu đang hồi tối đi và hiện số lượt còn lại",
  "After a wave a round button takes the place of the skills and says what comes next: Next wave, Boss Wave (red) or Next stage":"Hết đợt, một nút tròn thay chỗ các chiêu và cho biết điều gì tới: Đợt tiếp, Đợt trùm (màu đỏ) hoặc Ải tiếp",
  "The Shadow Clone carries its own HP bar and turns left on the field":"Bóng phân thân có thanh máu và số lượt còn lại ngay trên sân",
  "Phones use one scale on every screen: one size for reading, one for names and main numbers, one for titles. The smallest text grew from 9 to 12 px; only the counters on icons are 11":"Điện thoại dùng một thang cỡ chữ cho mọi màn: một cỡ để đọc, một cỡ cho tên và số chính, một cỡ cho tiêu đề. Chữ nhỏ nhất tăng từ 9 lên 12 px; riêng số đếm trên icon là 11",
});
_R(/^(\d+) turns$/,m=>`${m[1]} lượt`);
