# Kiểm tra trận chiến trên bản 4.4.2

Chạy từ thư mục gốc dự án. Dữ liệu mẫu của WebKit nằm trong thư mục tạm riêng. Kịch bản từ chối cổng của ứng dụng thật và kiểm tra cửa sổ thử không nhận bàn phím. Không bấm Hoàn thành trên dữ liệu đang sử dụng.

```sh
app="$PWD/build/Trùng sinh tôi điên cuồng học tập.app"
out=$(mktemp -d)
node tests/battle/continuity.cjs "$app/Contents/Resources/web"
python3 -Bu tests/battle/frames.py "$app" "$out/frames" 2:cut4.94:1380x910 2:cut8.31:1380x910 2:cut13.38:1380x910 3:cut15.81:1291x910 5:long:960x630
python3 -Bu tests/jump/itinerary.py "$app" "$out/planets"
python3 -Bu tests/jump/itinerary.py "$app" "$out/paths" 0-immediate 7-pinned 4-paused 1-extend 2-expired 6-quiet 3-skip 5-replay 5-replay-skip
python3 -Bu tests/jump/extra.py "$app" "$out/edge"
python3 -Bu tests/battle/assignment.py "$app" "$out/assignment"
python3 -Bu tests/battle/browser.py "$out/responsive" "$app/Contents/Resources/web" 1380x910-2-still 780x570-5-long 1512x982-7-still 1291x910-3-skip 780x570-2-skip
```

- `continuity.cjs` so 9.512 mốc gồm khung cuối của cả tám cảnh, 12 giai đoạn, một lần đổi điểm, tên trong các bản phim, số ảnh duy nhất và ảnh dự phòng. Đoạn này chỉ kiểm tham số, không dựng phim.
- `frames.py` kiểm thời điểm thật của khung hình, vùng hiển thị trận đánh và nút Bỏ qua. Trong `itinerary.py`, mục tiêu được so ở đồng hồ, hành trình, lượt bắn gây thương tích, lượt bắn quyết định và bảng kết quả. Bài thử đối chiếu yêu cầu tải ảnh để chắc chắn một trận chỉ tải đúng một quái vật. Kiểm tra riêng số 0/1 sau loạt đầu và 1/1 sau loạt thứ hai. Mỗi ảnh cuối phải khác nhau. Thử `replay` bằng cách bỏ qua lần đầu rồi xem lại trọn phim. Thử `replay-skip` nhấn bỏ qua ngay khi xem lại. Cả hai so toàn bộ dữ liệu trước và sau.
- `assignment.py` chạy hai nhiệm vụ trên cùng Trái Đất trong một cửa sổ, đổi trang lúc tạm dừng rồi xem lại từng trận. Bài thử đối chiếu đúng một yêu cầu ảnh quái vật, đúng tên và bảng kết quả, đồng thời so dữ liệu trước và sau khi xem lại.
- `extra.py` kiểm hệ thứ hai, phiên lưu từ bản cũ, các ảnh 1680×1092 và tình huống mất đồ họa. `browser.py` dùng Chromium Headless Shell và profile tạm với `--use-mock-keychain` qua `tests/runner.py`, kiểm cả thao tác mở lại việc. Dừng bài thử nếu thiếu trình duyệt này.
- Xem thêm [phép đo RAM và số khung thực sự thay đổi](../jump/README.md). Luôn ghi lại độ phân giải, số lần cửa sổ đổi trạng thái hiển thị, mức bản đồ và từng đoạn. Nhịp màn hình có thể giảm trên Mac. Chỉ dùng phim vẽ sẵn để kiểm định đầu ra 60 fps.

## Ghi lại luồng giao diện bằng kho mẫu

```sh
mkdir -p tests/flight/meta
bash tests/flight/record-build.sh "$app" "$out/recorder"
RECORD_SIZE="1440 900 60" WINDOW=1440x900 python3 -Bu tests/flight/record.py "$out/recorder/Orbit.app" "$out/reel" battle
```

Bộ ghi dựng một bản thử native có cùng tài nguyên giao diện như ứng dụng đã cài. Nó chỉ lấy ảnh từ WebView của bản thử, không quay màn hình máy. Tệp `$out/reel/take.mp4` giữ mốc thời gian thực và có tốc độ khung hình thay đổi. Số 60 trong lệnh là trần lấy mẫu.
