# Chuyến bay giải cứu của Orbit 4.4.1

Tàu con màu xanh lấy từ ảnh do người dùng cung cấp. Ảnh gốc ở `source.png`, đường cắt ở `mask.json`. `Canopy.swift` ghép vùng người lái từ `pilot.png` vào sau kính rồi tạo lớp tàu nền trong suốt. Mẫu tàu mẹ đã duyệt ở `carrier.png`. Nguồn và mô tả của mẫu này có trong [hồ sơ tàu mẹ](../jump/carrier.md). `filaments.png` là chất liệu vân plasma được tạo bằng imagegen để chiếu lên thành đường hầm. Bầu trời, bề mặt hành tinh và mây lấy từ kho ngoại tuyến của Orbit.

Bản 4.4.1 giữ thiết kế hai tàu làm mẫu, bổ sung vỏ giáp cơ khí và góc máy phía sau. Hình dùng khi chạy nằm trong `web/assets/battle`. Xem [cách dựng cả phim và bảng kết quả](../battle/README.md).

Chạy tại thư mục gốc bằng Swift, Metal, Node, FFmpeg có libx264, ffprobe, cwebp và Python 3. Chọn một thư mục đầu ra mới cho mỗi lần chạy `render.sh`.

```sh
bash artwork/azure/render.sh "$PWD/build/kiem-tra-tau" proof
bash artwork/azure/render.sh "$PWD/build/phim-tau" movies
bash artwork/jump/worlds.sh "$PWD/build/phim-tau"
```

Chế độ `proof` đối chiếu điểm ảnh tàu con và chương trình WebGL, sau đó so hai đầu đoạn lặp. Chế độ `movies` dựng ba MP4 rời và một bản ghép trong `movies/`. Bản mặc định có đích là Trái Đất. Đổi biến `ORBIT_WORLD` thành `mercury`, `venus_atmosphere`, `earth_daymap`, `mars`, `jupiter`, `saturn`, `uranus` hoặc `neptune` để xuất riêng một chuyến khác. `worlds.sh` tạo phim đối chiếu hai nhóm bốn hành tinh từ cùng bộ dựng. Tất cả những phim này đều không có nhạc.

| Đoạn | Thời lượng | Khung ở 60 fps |
| --- | ---: | ---: |
| Rời tàu mẹ và nhảy không gian | 6,6 giây | 396 |
| Bay trong đường hầm, lặp liền mạch | 12 giây | 720 |
| Nhận tín hiệu trên quỹ đạo, xuyên mây và giải cứu thành phố | 19,8 giây | 1.188 |

Không đưa khung kiểm tra ở cuối mỗi đoạn vào video. `film.sh` so ba cặp điểm ghép thô. `check_loop.py` kiểm thời gian, khung trùng và tốc độ qua mối nối sau khi mã hóa.

## Phần dùng chung với ứng dụng Mac

`web/flight-camera.js` điều khiển thời gian, góc máy và năm mức tốc độ. `math.glsl`, `scene.glsl`, `effects.glsl`, `orbital.glsl` và `atmosphere.glsl` tính chuyển động, ánh sáng, hiệu ứng và phép chiếu. `bake.cjs` biên dịch cùng nguồn cho bộ dựng Metal trong `Project.swift` và cho `web/flight-glsl.js`. Ứng dụng có một khung vẽ WebGL2. Nó chỉ tải hành tinh đích khi bắt đầu tiếp cận. Bấm nhận lưu mã hành tinh và tọa độ tín hiệu vào phiên. Ảnh tĩnh dự phòng sử dụng hình của phi thuyền trên bầu trời thành phố đã được giải cứu.

Muốn dựng lại ảnh dự phòng, từ thư mục gốc đặt biến môi trường `P="$PWD"` và chạy `bash build/phim-tau/render/posters.sh`. Đảm bảo tệp `flight-glsl.js` vừa tạo trùng với bản phân phối. Ảnh nguồn và chương trình dựng không được đóng vào ứng dụng.

Bản đồ các hành tinh được chiếu lên hình cầu, chiếu sáng và ghép lớp từ tài nguyên [Solar System Scope](https://www.solarsystemscope.com/textures/) theo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Tệp KTX nén sẵn mang đầy đủ các mức thu nhỏ có thể dựng bằng `ASTCENC=/duong/dan/astcenc node artwork/jump/atlas.cjs /thu/muc/tam`. Đã dùng astcenc 5.7.1. Chỉ chạy bộ mã hóa khi thay tài nguyên. Thiết bị thiếu ASTC dùng ảnh WebP sẵn trong Orbit.
