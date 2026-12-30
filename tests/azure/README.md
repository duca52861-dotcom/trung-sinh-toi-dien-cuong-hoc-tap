# Kiểm tra cảnh bay từ ảnh

Thực hiện từ thư mục gốc dự án. Bài thử trên Mac tạo kho tạm, dùng dữ liệu mẫu và chỉ nhận thư mục đích mới. Cửa sổ QA trong suốt không nhận chuột hay bàn phím. Các bài kiểm tra dưới đây dùng ứng dụng Mac, còn thử giao diện trình duyệt dùng `tests/runner.py` với Playwright Chromium Headless Shell và chuỗi khóa mô phỏng.

```sh
node tests/azure/timeline.cjs
python3 -Bu tests/azure/native.py "$PWD/build/Trùng sinh tôi điên cuồng học tập.app" "$PWD/build/mission-check"
python3 -Bu tests/azure/native.py "$PWD/build/Trùng sinh tôi điên cuồng học tập.app" "$PWD/build/landing-check" landing
RUN_TRIAL=tests/jump/trial.js SEGMENTS=12 DURATION=90 python3 -Bu tests/flight/bench.py "$PWD/build/flight-bench" "$PWD/build/Trùng sinh tôi điên cuồng học tập.app"
```

- `timeline.cjs` kiểm dãy tham số tương đương 90 phút ở 60 khung mỗi giây. Đây là phép mô phỏng thời gian. Bài thử này không đo FPS.
- `accept.js` thực hiện 33 kiểm tra, dịch thời hạn trong kho thử để đến từng mốc và kiểm tra điều gì xảy ra khi hết giờ. Bài thử đi qua bốn lần mở và giải phóng cảnh.
- `landing.js` che khung ứng dụng khoảng 470 mili giây khi quái vật xuất hiện. Trước khi sửa, tàu nhảy thẳng đến màn kết quả. Sau khi sửa, khung cuối phải được giữ nguyên trong lúc bị che và tiếp tục khi hiện lại.
- Bài hiện tại dùng `tests/jump/trial.js`. Phiên bản cũ `tests/azure/trial.js` dùng cùng tình huống vào Trái Đất trên 4.0 và 4.1. Bản 4.0 mở Tập trung theo hành tinh. Bản 4.1 mở Nhận nhiệm vụ. Cột fps của công cụ đo là nhịp callback. Đối chiếu với số lần thay đổi thực tế của cảnh trong trường moves. Tính RAM bằng tổng physical footprint của bốn tiến trình được nhận diện trong cùng nhóm.
- `tests/flight/record-build.sh` và `tests/flight/record.py` quay mỗi nội dung của WebView trong kho mẫu. Bản ghi chỉ dùng cho minh họa, không dùng để đo hiệu năng. Hai mốc complete và arrival trong kết quả cần cách nhau ít nhất 19,8 giây khi chưa bấm Bỏ qua.

Các MP4 riêng dùng cùng công thức chuyển động. Cách tạo lại nằm ở [hướng dẫn dựng](../../artwork/azure/README.md).
