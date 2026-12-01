/* ==========================================================
   DANH SÁCH SẢN PHẨM – thêm/sửa sản phẩm và giá tại đây.
   GIÁ HIỆN TẠI LÀ GIÁ MẪU, cần thay bằng giá bán thật.
   Ảnh: đặt file vào assets/img/ rồi sửa trường "anh".
   ========================================================== */
window.TEAWAY_PRODUCTS = [
  {
    id: "tra-xanh",
    ten: "Trà Xanh",
    tenEn: "Green Tea",
    nhom: "tra",
    anh: "assets/img/tra-xanh.webp",
    mau: "#1f4d36",
    ngan: "Búp non sao khô, nước xanh vàng, chát dịu, hậu ngọt sâu.",
    moTa: "Trà xanh TEAWAY chọn búp một tôm hai lá, sao khô giữ trọn hương cốm non. Nước trà xanh ánh vàng, vị chát nhẹ mở đầu rồi chuyển ngọt ở cuống họng. Hợp uống buổi sáng và tiếp khách.",
    huongVi: ["Hương cốm", "Chát dịu", "Hậu ngọt"],
    pha: { nhiet: "75–80°C", luong: "5g / 150ml", thoiGian: "30–45 giây, pha 4–5 nước" },
    luaChon: [ { ten: "Lon 100g", gia: 180000 }, { ten: "Lon 200g", gia: 340000 } ]
  },
  {
    id: "tra-trang",
    ten: "Trà Trắng",
    tenEn: "White Tea",
    nhom: "tra",
    anh: "assets/img/tra-trang.webp",
    mau: "#e9dfc7",
    ngan: "Búp phủ lông tơ bạc, phơi héo tự nhiên, thanh và mát.",
    moTa: "Trà trắng làm từ búp non phủ lông tơ, chỉ làm héo và sấy nhẹ, gần như không qua chế biến. Nước trà vàng nhạt trong veo, hương hoa cỏ khô, vị thanh mát và ngọt dịu.",
    huongVi: ["Hương hoa", "Thanh mát", "Ngọt dịu"],
    pha: { nhiet: "80–85°C", luong: "5g / 150ml", thoiGian: "60–90 giây, pha 4–6 nước" },
    luaChon: [ { ten: "Lon 50g", gia: 220000 }, { ten: "Lon 100g", gia: 420000 } ]
  },
  {
    id: "tra-o-long",
    ten: "Trà Ô Long",
    tenEn: "Oolong Tea",
    nhom: "tra",
    anh: "assets/img/tra-o-long.webp",
    mau: "#8e1f24",
    ngan: "Lên men bán phần, viên chắc, hương hoa quả chín, vị tròn.",
    moTa: "Ô long TEAWAY được lên men bán phần và vò viên chắc. Lá trà nở dần qua từng nước, hương hoa lan xen trái chín, vị đậm tròn, hậu ngọt kéo dài. Pha được nhiều nước, hợp ngồi đàm đạo lâu.",
    huongVi: ["Hương hoa lan", "Vị tròn", "Bền nước"],
    pha: { nhiet: "90–95°C", luong: "7g / 150ml", thoiGian: "40–60 giây, pha 6–8 nước" },
    luaChon: [ { ten: "Lon 100g", gia: 250000 }, { ten: "Lon 200g", gia: 480000 } ]
  },
  {
    id: "hong-tra",
    ten: "Hồng Trà",
    tenEn: "Black Tea",
    nhom: "tra",
    anh: "assets/img/hong-tra.webp",
    mau: "#4a2614",
    ngan: "Lên men toàn phần, nước đỏ hổ phách, hương mật ong ấm.",
    moTa: "Hồng trà lên men toàn phần cho nước đỏ hổ phách sóng sánh. Hương mật ong và gỗ ấm, vị đượm, ít chát. Uống nóng vào buổi chiều, hoặc pha cùng sữa, chanh, mật ong đều hợp.",
    huongVi: ["Hương mật ong", "Đượm ấm", "Ít chát"],
    pha: { nhiet: "95°C", luong: "4g / 200ml", thoiGian: "2–3 phút, pha 2–3 nước" },
    luaChon: [ { ten: "Lon 100g", gia: 220000 }, { ten: "Lon 200g", gia: 420000 } ]
  },
  {
    id: "hop-qua-dao-tra",
    ten: "Hộp Quà Đạo Trà",
    tenEn: "Gift Box",
    nhom: "qua",
    anh: "assets/img/hop-qua.webp",
    mau: "#123c2b",
    ngan: "Hộp xanh trà ánh kim, bốn vị trà tuyển chọn, kèm thiệp viết tay.",
    moTa: "Hộp quà Đạo Trà gồm bốn lon trà xanh, trắng, ô long và hồng trà, đặt trong hộp cứng phủ xanh trà, viền hoa văn đồi chè ánh kim. Tặng kèm thiệp và túi giấy TEAWAY. Có bản kèm bộ ấm chén gốm cho dịp biếu tặng trang trọng.",
    huongVi: ["Bốn vị trà", "Thiệp viết tay", "Túi quà"],
    pha: { nhiet: "Theo hướng dẫn từng lon", luong: "", thoiGian: "" },
    luaChon: [ { ten: "Hộp 4 lon 50g", gia: 690000 }, { ten: "Hộp 4 lon + bộ ấm chén", gia: 1490000 } ]
  }
];
