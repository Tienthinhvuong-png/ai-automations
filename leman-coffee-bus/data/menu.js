/*
 * MENU & ĐIỂM BÁN – LÉMAN COFFEE BUS
 * Sửa giá, thêm/bớt món, thêm điểm bán ngay trong file này.
 * Giá tính bằng đồng (VD 29000 = 29.000đ).
 * TOÀN BỘ MÓN, GIÁ VÀ ĐỊA CHỈ DƯỚI ĐÂY LÀ DỮ LIỆU MẪU – thay bằng menu thật.
 *
 * Trường "art" quyết định hình minh họa món:
 *   type: 'iced' (ly đá), 'hot' (ly nóng), 'blend' (đá xay), 'pastry' (bánh sừng bò), 'bread' (bánh mì)
 *   c1, c2: màu nước phía trên / phía dưới ly
 * Khi có ảnh thật, thêm trường img: 'images/ten-anh.webp' – app sẽ dùng ảnh thay hình vẽ.
 */
window.LEMAN_DATA = {
  categories: [
    { id: 'signature', name: 'Đặc biệt' },
    { id: 'coffee', name: 'Cà phê Việt' },
    { id: 'espresso', name: 'Espresso' },
    { id: 'tea', name: 'Trà trái cây' },
    { id: 'blend', name: 'Đá xay' },
    { id: 'bakery', name: 'Bánh' }
  ],

  // Size cộng thêm tiền (áp dụng cho đồ uống có sizes: true)
  sizes: [
    { id: 'M', name: 'Vừa (M)', add: 0 },
    { id: 'L', name: 'Lớn (L)', add: 8000 }
  ],
  ice: ['Bình thường', 'Ít đá', 'Không đá'],
  sugar: ['100% đường', '70% đường', '50% đường', 'Không đường'],

  toppings: [
    { id: 'shot', name: 'Thêm shot espresso', price: 10000 },
    { id: 'kemmuoi', name: 'Kem muối', price: 8000 },
    { id: 'tranchau', name: 'Trân châu trắng', price: 7000 },
    { id: 'thachcf', name: 'Thạch cà phê', price: 7000 }
  ],

  products: [
    { id: 'bus-coldbrew', cat: 'signature', name: 'Cold brew cam sả', price: 49000, desc: 'Cà phê ủ lạnh 16 giờ, cam vàng và sả tươi. Thanh, thơm, ít đắng.', sizes: true, ice: true, sugar: true, topping: false, tag: 'Món của xe', art: { type: 'iced', c1: '#f2a541', c2: '#5a3220' } },
    { id: 'caphe-muoi', cat: 'signature', name: 'Cà phê muối Léman', price: 35000, desc: 'Phin đậm, lớp kem muối béo mặn phủ trên.', sizes: true, ice: true, sugar: true, topping: true, art: { type: 'iced', c1: '#efe1c6', c2: '#4a2a18', top: '#f7efdf' } },
    { id: 'kem-trung', cat: 'signature', name: 'Cà phê kem trứng', price: 45000, desc: 'Kem trứng đánh bông kiểu Hà Nội trên nền cà phê nóng.', sizes: false, ice: false, sugar: false, topping: false, art: { type: 'hot', c1: '#f4d58d', c2: '#4a2a18' } },

    { id: 'den-da', cat: 'coffee', name: 'Cà phê đen đá', price: 25000, desc: 'Robusta rang mộc pha phin.', sizes: true, ice: true, sugar: true, topping: true, art: { type: 'iced', c1: '#5a3220', c2: '#2b160c' } },
    { id: 'sua-da', cat: 'coffee', name: 'Cà phê sữa đá', price: 29000, desc: 'Phin truyền thống với sữa đặc.', sizes: true, ice: true, sugar: false, topping: true, art: { type: 'iced', c1: '#b07a4f', c2: '#6b3f22' } },
    { id: 'bac-xiu', cat: 'coffee', name: 'Bạc xỉu', price: 32000, desc: 'Nhiều sữa, ít cà phê, béo nhẹ.', sizes: true, ice: true, sugar: false, topping: true, art: { type: 'iced', c1: '#ead7bd', c2: '#a87650' } },

    { id: 'espresso', cat: 'espresso', name: 'Espresso', price: 30000, desc: 'Một shot đậm, crema dày.', sizes: false, ice: false, sugar: false, topping: false, art: { type: 'hot', c1: '#8a5a36', c2: '#2b160c' } },
    { id: 'americano', cat: 'espresso', name: 'Americano', price: 35000, desc: 'Espresso pha loãng, uống nóng hoặc đá.', sizes: true, ice: true, sugar: true, topping: false, art: { type: 'iced', c1: '#6b3f22', c2: '#2b160c' } },
    { id: 'latte', cat: 'espresso', name: 'Latte', price: 45000, desc: 'Espresso và sữa tươi đánh mịn.', sizes: true, ice: true, sugar: true, topping: true, art: { type: 'hot', c1: '#f1e3cc', c2: '#b07a4f' } },
    { id: 'cappuccino', cat: 'espresso', name: 'Cappuccino', price: 45000, desc: 'Bọt sữa dày, rắc bột cacao.', sizes: false, ice: false, sugar: true, topping: false, art: { type: 'hot', c1: '#e9d3b4', c2: '#8a5a36' } },

    { id: 'tra-dao', cat: 'tea', name: 'Trà đào cam sả', price: 39000, desc: 'Trà đen, đào miếng, cam và sả.', sizes: true, ice: true, sugar: true, topping: false, art: { type: 'iced', c1: '#ffb36b', c2: '#e4572e' } },
    { id: 'tra-vai', cat: 'tea', name: 'Trà vải hoa hồng', price: 42000, desc: 'Trà xanh nhài, vải thiều và siro hoa hồng.', sizes: true, ice: true, sugar: true, topping: true, art: { type: 'iced', c1: '#fbd3d8', c2: '#e98a9a' } },
    { id: 'oolong-sua', cat: 'tea', name: 'Trà sữa oolong nướng', price: 39000, desc: 'Oolong rang đậm, sữa tươi, trân châu trắng.', sizes: true, ice: true, sugar: true, topping: true, art: { type: 'iced', c1: '#d9b98f', c2: '#9a6b40' } },

    { id: 'matcha-xay', cat: 'blend', name: 'Matcha đá xay', price: 49000, desc: 'Matcha Uji, sữa tươi, kem tươi.', sizes: true, ice: false, sugar: true, topping: false, art: { type: 'blend', c1: '#b5d38a', c2: '#6f9b3c', top: '#fffaf2' } },
    { id: 'cookie-xay', cat: 'blend', name: 'Cookie đá xay', price: 52000, desc: 'Bánh quy socola xay cùng sữa và kem.', sizes: true, ice: false, sugar: true, topping: false, art: { type: 'blend', c1: '#d8c3aa', c2: '#5a3a28', top: '#fffaf2' } },

    { id: 'croissant', cat: 'bakery', name: 'Croissant bơ', price: 29000, desc: 'Nướng mỗi sáng, vỏ giòn nhiều lớp.', sizes: false, ice: false, sugar: false, topping: false, art: { type: 'pastry' } },
    { id: 'banhmi-que', cat: 'bakery', name: 'Bánh mì que pate', price: 15000, desc: 'Giòn rụm, pate gan và tương ớt.', sizes: false, ice: false, sugar: false, topping: false, art: { type: 'bread' } }
  ],

  // Điểm bán. open/close dạng 'HH:MM'. map: link Google Maps của điểm bán.
  stores: [
    { id: 'xe-01', name: 'Xe 01 · Bờ hồ', address: '12 đường Ven Hồ, phường Trung Tâm', open: '06:30', close: '22:00', map: 'https://maps.google.com/?q=Leman+Coffee+Bus' },
    { id: 'xe-02', name: 'Xe 02 · Phố đi bộ', address: '45 phố Đi Bộ, phường Phố Cổ', open: '07:00', close: '23:00', map: 'https://maps.google.com/?q=Leman+Coffee+Bus' },
    { id: 'xe-03', name: 'Xe 03 · Công viên', address: 'Cổng chính Công viên Thành phố', open: '06:00', close: '21:00', map: 'https://maps.google.com/?q=Leman+Coffee+Bus' }
  ]
};
