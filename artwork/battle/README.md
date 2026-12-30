# Orbit 4.4.1 · Giải cứu thành phố

Hình gốc ở đây cho phép dựng lại cảnh mà không cần tạo lại bằng AI. Tài liệu `briefs.json` giữ mô tả tạo ảnh. Phi thuyền hai mũi và phi hành gia bắt nguồn từ bản tách nền trong [hồ sơ chuyến bay](../azure/README.md). Tàu mẹ giữ dáng của mẫu đã chọn trước khi thêm giáp và các cửa kỹ thuật. Có hai mẫu quái vật nguyên bản, mỗi nhiệm vụ dùng một mẫu. Cảnh dùng bảng màu xanh thép, vệt sáng nóng, mưa, khói và tỉ lệ kiến trúc lớn.

| Hành tinh | Bối cảnh | Ảnh nguồn |
| --- | --- | --- |
| Sao Thủy | Căn cứ Hừng Đông | city-0.png |
| Sao Kim | Vân Đô | city-1.png |
| Trái Đất | Cảng Lam Hải | city-2.png |
| Sao Hỏa | Thung lũng Ares | city-3.png |
| Sao Mộc | Thành lũy Bão Đỏ | city-4.png |
| Sao Thổ | Kinh thành Vành Đai | city-5.png |
| Sao Thiên Vương | Thành phố Lăng Kính | city-6.png |
| Sao Hải Vương | Cảng Vực Xanh | city-7.png |

Đây là các nền văn minh giả tưởng. Mỗi hành tinh có một cảnh nền, màu và khí quyển riêng. Mỗi nhiệm vụ có một quái vật duy nhất. Hàm `FlightCamera.opponent` dùng mã việc và hành tinh đã nhận để chọn loại bọc giáp hoặc có cánh. Khi mở lại hay xem lại vẫn gặp cùng đối thủ. Hai đòn cùng nhắm vào một cơ thể. Ứng dụng chỉ tải ảnh của đối thủ đã chọn vào một ô kết cấu. Phim mẫu trên Trái Đất có loại bọc giáp, phim mẫu trên Sao Thổ có loại có cánh. Hình tàu nhìn từ sau, góc ba phần tư, bầu trời, quái vật và vụ nổ là các lớp riêng. Chương trình dựng tính góc chiếu, ánh sáng, chuyển động camera, quỹ đạo tên lửa, sóng xung kích, khói, tia lửa và mưa theo thời gian. Phần hạ cánh trong ứng dụng dùng WebGL2. Các bản phim dùng Metal với cùng mã dựng và cùng thời điểm chuyển cảnh.

## Dựng từ nguồn

Dùng Swift với AppKit và Metal, Node, FFmpeg có libx264 và libx264rgb, ffprobe, Python 3 và cwebp. Chạy tại thư mục gốc Orbit. Chọn đường dẫn mới trong mỗi lần tạo dự án dựng. Các số từ 0 đến 7 tương ứng với thứ tự trong bảng.

```sh
render=$(mktemp -d)/orbit
bash artwork/azure/render.sh "$render" movies
bash artwork/battle/export.sh "$render" 2 5
bash artwork/battle/journey.sh "$render" 2
bash artwork/jump/worlds.sh "$render"
node tests/battle/continuity.cjs
```

- `movies/launch.mp4` dài 6,6 giây. `movies/cruise.mp4` là vòng lặp 12 giây. `movies/return.mp4` là cảnh kết dài 19,8 giây. `movies/film.mp4` ghép cả ba và dừng trước bảng kết quả.
- `movies/battle-earth_daymap.mp4` và `movies/battle-saturn.mp4` là các trận chiến dài 23 giây. `Report.swift` dựng bảng kết quả nền trong suốt. Bản phim giữ thêm 3,2 giây chuyển động để người xem đọc kết quả.
- `movies/journey-earth_daymap.mp4` ghép cảnh rời tàu mẹ, một vòng bay và trận chiến có bảng kết quả thành 41,6 giây, không mã hóa lại. `movies/cities.mp4` đối chiếu hai nhóm bốn thành phố trong 20 giây. Tất cả đầu ra đều 1920×1080, 60 fps, H.264, không âm thanh.
- Chỉ chạy `bash artwork/battle/pack.sh` sau khi đổi PNG. Thao tác này nén ảnh thành WebP trong `web/assets/battle`. Hướng dẫn cập nhật ảnh tĩnh ở [artwork/azure](../azure/README.md). Chỉ ứng dụng và tài nguyên WebP cần thiết đi vào bản cài. Phim MP4 nằm ngoài ứng dụng.

## Các mốc sau khi bấm Hoàn thành

| Giây | Diễn biến |
| ---: | --- |
| 0–2,86 | Thoát đường hầm và đến đúng hành tinh đã nhận nhiệm vụ |
| 2,86–6,14 | Nhận tín hiệu cầu cứu, nghiêng cánh và bay về phía thành phố |
| 6,14–9,82 | Tàu chúi qua vùng khí nóng và mây dày, góc máy chuyển ra sau đuôi |
| 9,82–14,31 | Thành phố lộ ra cùng một quái vật. Loạt đầu để lại vết cháy trên người nó, số quái vật bị hạ vẫn là 0 |
| 14,31–18,25 | Loạt thứ hai hạ chính con đó, số quái vật bị hạ tăng lên 1 ở giây 17,39 |
| 18,25–19,8 | Tàu bay qua thành phố, bàn giao khung cuối cho bảng Chiến thắng |

Ứng dụng lưu kết quả công việc trước khi bắt đầu phim. Chỉ trạng thái hoàn thành có kết quả thắng. Khi hết giờ, biến đếm thành tích và việc vẫn giữ nguyên tới khi người dùng xác nhận. Nút Xem lại dùng lại mã hành tinh và tọa độ trong kết quả, không ghi thêm dữ liệu. Nếu người dùng muốn giảm chuyển động, bỏ qua phim hoặc không khởi tạo được đồ họa, Orbit hiển thị ngay ảnh đúng đích.

Bản đồ hành tinh lấy từ [Solar System Scope](https://www.solarsystemscope.com/textures/) theo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Bề mặt được chiếu lên hình cầu, chiếu sáng và kết hợp cùng các lớp đồ họa gốc.
