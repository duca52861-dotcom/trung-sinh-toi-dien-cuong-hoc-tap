# Kiểm tra bản 4.4.2 trên Mac

## Kiểm tra độc lập

Chạy từ gốc dự án. Các lệnh thử đều tạo thư mục mới, dùng dữ liệu mẫu, không nhận dữ liệu của kho thật. Không dùng tài khoản hoặc hồ sơ trình duyệt riêng. Quy trình Playwright trong `tests/runner.py` chỉ dùng Chromium Headless Shell với thư mục riêng và `--use-mock-keychain`. Nếu thiếu trình duyệt thử, dừng bài đó.

```sh
app="$PWD/build/Trùng sinh tôi điên cuồng học tập.app"
out=$(mktemp -d)
for zone in Asia/Ho_Chi_Minh America/New_York Australia/Lord_Howe; do
  TZ="$zone" node --test tests/freeflight/clock.test.cjs || exit 1
done
node tests/battle/continuity.cjs "$app/Contents/Resources/web"
python3 -Bu tests/freeflight/accept.py "$app" "$out/session"
python3 -Bu tests/freeflight/browser.py "$app/Contents/Resources/web" "$out/reload"
python3 -Bu tests/freeflight/preview.py "$app" "$out/views" legacy:780x570 start launch endless hours:780x570 pause vista confirm undo remove orbit city hit victory
python3 -Bu tests/jump/itinerary.py "$app" "$out/planets"
```

- **Đồng hồ**. Trường `mode` có giá trị `endless` cho phiên không giới hạn. `runningSince` là lúc bắt đầu khoảng đang chạy, bằng null khi tạm dừng. `elapsedMs` chỉ gồm các khoảng đã chốt. Khôi phục trạng thái bằng thời gian thực, không cộng bằng số lần giao diện được cập nhật. Trang ẩn dừng vẽ. Đồng hồ vẫn chạy nếu người dùng chưa tạm dừng. `dailySeconds` phân bổ thời gian qua nửa đêm mà vẫn chỉ có một dòng lịch sử.
- **Qua ngày và đổi giờ**. Mô phỏng một năm liền từ đầu 2026. Lưu rồi mở lại đồng hồ mà không cập nhật giao diện trong khoảng này. Đối chiếu từng ngày với thời gian giữa hai mốc nửa đêm tại địa phương, kể cả nơi đổi giờ mùa hè 30 hoặc 60 phút.
- **Phiên cũ**. `legacy` dùng đồng hồ mẫu 25 phút, còn 24:59 sau khi nghỉ một ngày. Chỉ khi bấm **Bay không giới hạn** mới đổi chế độ. Đồng hồ phải ghi đúng một giây cũ, bỏ thời gian nghỉ và tiếp tục đếm lên. Việc đã gắn thời lượng và các phiên nhận từ hành tinh vẫn có thể đếm ngược.
- **Xóa**. Kiểm tra tắt hộp thoại không mất bản nháp, xóa việc có bước và có lịch lặp, xóa việc hoàn thành, hoàn tác tại chỗ, khôi phục qua Cài đặt, xóa khi đang tập trung và xóa một việc khác. Khi ghi lỗi, nhiệm vụ, phiên và lịch sử cùng quay lại trạng thái cũ. Kiểm tra bằng cách cho hàm ghi trong kho thử báo lỗi rồi thử lại.
- **Giải cứu**. Trên quỹ đạo chỉ có tín hiệu định vị. Không có điểm hạ tàu. Mỗi nhiệm vụ sử dụng một quái vật, chỉ tính một lần sau loạt tên lửa thứ hai. Bài `assignment.py` trong [tests/battle](../battle/README.md) kiểm đúng một tệp quái vật được tải cho mỗi trận.
- **Thời lượng thử**. Các mốc nhiều giờ và nhiều ngày là mô phỏng đồng hồ. Lượt đo dưới đây dùng thời gian thực. Không suy ra nhịp vẽ của ứng dụng bằng cách đếm khung trong bản ghi.

## Hiệu năng và quay minh họa

```sh
RUN_TRIAL=tests/freeflight/transition.js DURATION=45 PERIOD=.075 SEGMENTS=3 python3 -Bu tests/flight/bench.py "$out/transition" "$app" 1512x982
RUN_TRIAL=tests/freeflight/trial.js DURATION=112 PERIOD=.075 SEGMENTS=9 python3 -Bu tests/flight/bench.py "$out/flight" "$app" 1512x982
RUN_TRIAL=tests/jump/trial.js DURATION=91 PERIOD=.075 SEGMENTS=12 python3 -Bu tests/flight/bench.py "$out/battle" "$app" 1380x910
RUN_TRIAL=tests/jump/hot-map.js DURATION=45 PERIOD=.075 SEGMENTS=4 python3 -Bu tests/flight/bench.py "$out/rapid" "$app" 1512x982
mkdir -p tests/flight/meta
bash tests/flight/record-build.sh "$app" "$out/capture"
RECORD_SIZE="1440 900 60" WINDOW=1440x900 python3 -Bu tests/flight/record.py "$out/capture/Orbit.app" "$out/free" free
RECORD_SIZE="1440 900 60" WINDOW=1440x900 python3 -Bu tests/flight/record.py "$out/capture/Orbit.app" "$out/battle-video" battle
```

Đo từng lượt riêng. Kiểm tra bốn tiến trình cùng nhóm và số lần ẩn cửa sổ. Tệp `summary.json` dùng MiB, nhân 1,048576 để được MB. Ghi màn hình chỉ lấy WebView của kho mẫu với tài nguyên ứng dụng đã cài. Tốc độ khung hình của bản ghi thay đổi. Xem [cách dựng phim 1080p60](../../artwork/battle/README.md) để xuất chuyến bay không có giao diện.

## Kết quả đã đo

[Báo cáo 4.4.1 trên Mac](verified-4.4.1.json) ghi riêng các lượt đo bộ nhớ thực và các bài mô phỏng. Tổng đỉnh lấy mẫu của Orbit, WebContent, GPU và Networking là 558,6 MB khi bay tự do, 515,4 MB khi thực hiện nhiệm vụ và 560,7 MB khi đổi hành tinh liên tục. Đây là kết quả trên máy thử. Kích thước cửa sổ và hoạt động của hệ thống có thể làm thay đổi mức đỉnh.

Lượt Sao Kim khi chạy đồng thời với bài khác hết 23,58 giây, vượt ngưỡng kiểm tra 23,5 giây. Lượt đo lại giữ nguyên ngưỡng, hoàn tất sau 19,83 giây. Đã đối chiếu ảnh kết quả của cả tám hành tinh.
