# Kiểm tra bản 4.4.2 trên Mac

Đứng ở thư mục gốc dự án. Các thư mục kết quả dưới đây phải là thư mục mới. Đường dẫn tuyệt đối tránh ghi lẫn bằng chứng vào thư mục mã nguồn. Chương trình thử không thao tác cửa sổ của người dùng. Tất cả kịch bản tạo dữ liệu mẫu trong bộ nhớ của WebKit và chặn chạy ở cổng thật.

```sh
app="$PWD/build/Trùng sinh tôi điên cuồng học tập.app"
out=$(mktemp -d)
node tests/azure/timeline.cjs
python3 -Bu tests/azure/native.py "$app" "$out/basic"
python3 -Bu tests/azure/native.py "$app" "$out/cover" landing
python3 -Bu tests/jump/itinerary.py "$app" "$out/planets"
python3 -Bu tests/jump/itinerary.py "$app" "$out/paths" 0-immediate 7-pinned 3-paused 1-extend 0-expired 5-quiet 3-skip 3-replay 4-replay-skip
RUN_TRIAL=tests/jump/trial.js PERIOD=.075 DURATION=90 SEGMENTS=12 python3 -Bu tests/flight/bench.py "$out/journey" "$app" 1380x910
RUN_TRIAL=tests/jump/hot-map.js PERIOD=.075 SEGMENTS=4 python3 -Bu tests/flight/bench.py "$out/rapid" "$app" 1512x982
RUN_TRIAL=tests/jump/revisit.js PERIOD=.075 DURATION=140 SEGMENTS=11 python3 -Bu tests/flight/bench.py "$out/longer" "$app" 1512x982
```

Bài `itinerary.py` bấm theo hành trình từ hành tinh tới nhiệm vụ, so đích trên đồng hồ, khung bay và kết quả. Kiểm tra vùng ảnh cuối có dữ liệu và khác nhau trên cả tám hành tinh. Trường hợp `pinned` chuyển việc và dựng lại giao diện, `extend` kiểm tra giữ nguyên đích sau khi gia hạn. `paused` kiểm tra nâng một phiên thường đang dừng sang phiên nhiệm vụ, giữ nguyên số mili giây còn lại. `immediate` kiểm tra hoàn thành sớm ngay trong khoang tàu mẹ.

Bài `replay` và `replay-skip` so toàn bộ kho trước và sau lần xem lại, kể cả khi chọn bỏ qua trước lúc tải xong. `expired` kiểm tra hết giờ vẫn để việc mở, xác nhận hoàn thành mới chiếu phim.

Bài đo lấy tổng physical footprint của Orbit, WebContent, GPU và Networking trong cùng nhóm tiến trình. Đơn vị trong `summary.json` là MiB. Nhân 1,048576 để đổi sang MB. So `moves`, `frames`, `visibilityChanges` và `hidden` trước khi kết luận về số hình vẽ. Mac có thể chuyển nhịp làm tươi khi không hoạt động. Phim MP4 được kiểm riêng bằng ffprobe và check_loop.py.

Khi quay mẫu, dùng `tests/flight/record-build.sh` rồi `tests/flight/record.py` với tham số cuối `battle` cho Trái Đất hoặc `saturn` cho Sao Thổ. Bộ ghi chỉ chụp WebView tạm của chính nó. Không dùng tốc độ chụp của bộ ghi để suy ra nhịp ứng dụng.
