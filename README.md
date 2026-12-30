# Trùng sinh tôi điên cuồng học tập

**Bản 4.4.2 cho Mac Apple Silicon, từ macOS 14.** Mỗi dự án là một hành tinh. Khi bạn nhận việc, phi thuyền rời tàu mẹ. Hoàn thành việc để giải cứu thành phố. Bạn cũng có thể bay tự do với đồng hồ đếm lên.

**[Tải ứng dụng cho Mac](https://github.com/duca52861-dotcom/trung-sinh-toi-dien-cuong-hoc-tap/releases/download/v4.4.2/Trung-sinh-toi-dien-cuong-hoc-tap-4.4.2-macOS-arm64.zip)**　·　[Xem video và các tệp phát hành](https://github.com/duca52861-dotcom/trung-sinh-toi-dien-cuong-hoc-tap/releases/tag/v4.4.2)　·　[Hướng dẫn dựng từ mã nguồn](#dựng-ứng-dụng)

![Phi thuyền trở về Cảng Lam Hải sau khi giải cứu thành phố](web/assets/flight/arrival-2.webp)

## Mở ứng dụng

**Đã có tệp nén dành cho Mac**. Giải nén, kéo ứng dụng vào thư mục Ứng dụng của bạn rồi mở bằng Finder. Bản thử này dùng chữ ký cục bộ. Nếu tải qua Internet, macOS có thể chặn lần mở đầu vì chưa có chữ ký Developer ID và chưa được Apple công chứng. Xem [hướng dẫn của Apple](https://support.apple.com/en-us/102445).

**Đã tải mã nguồn**. Mở Terminal tại thư mục chứa README này. Máy cần Command Line Tools của Xcode, Swift và Python 3 để dựng ứng dụng. Nếu máy chưa có bộ công cụ của Apple, chạy `xcode-select --install` và đợi cài xong. Chạy hai lệnh dưới đây để dựng rồi mở ứng dụng.

```sh
bash mac/build.sh
open "build/Trùng sinh tôi điên cuồng học tập.app"
```

Thư mục `web` có sẵn mọi tài nguyên cần dùng, gồm tàu mẹ, phi thuyền, bản đồ, tám thành phố và các cảnh chiến đấu. Bạn không cần tải phim, nhập khóa API, cài Node.js hay chạy máy chủ riêng để dùng app. Trình dựng từ chối ghi đè gói đã tồn tại. Nếu muốn dựng một bản nữa, chọn đường dẫn khác theo mục **Dựng ứng dụng**.

## Lần đầu sử dụng

Trên máy mới, kho cá nhân trống. Chọn **Tập trung** để bay ngay, hoặc tạo dự án để mở nhiệm vụ. Nếu đã dùng Orbit trên cùng tài khoản Mac, hãy thoát bản cũ trước khi mở bản này. Hai tên dùng chung kho cục bộ. Sao lưu bằng **Cài đặt → Sao lưu ra tệp** trước khi chuyển máy. Tệp khôi phục sẽ thay thế dữ liệu trên máy đích.

Nhiệm vụ, ghi chú và lịch sử học được lưu riêng trên máy. Khi chia sẻ dự án, hãy giữ tệp sao lưu cá nhân bên ngoài kho mã nguồn.

Mở **Dự án** để xem Hệ Mặt Trời. Hành tinh chưa có dự án sẽ trống. Bấm vào một hành tinh, nhập tên, lưu rồi chọn **Thêm việc**. Tên chỉ xuất hiện khi bạn lưu dự án. Dữ liệu và đồ họa đều ở trên Mac. Ứng dụng hoạt động ngoại tuyến. Các liên kết bạn chủ động mở sẽ dùng trình duyệt mặc định.

## Tập trung tự do

Từ **Tổng quan**, bấm **Tập trung** để bắt đầu ngay. Hoặc vào **Tập trung**, chọn **Tập trung tự do** rồi bấm **Bắt đầu**. Mặc định là **Không giới hạn**. Phi thuyền rời tàu mẹ và bay liên tục trong đường hầm. Đồng hồ đếm lên từ 00:00. Chuyến bay chỉ dừng khi bạn tạm dừng hoặc kết thúc phiên. Chế độ này không có hành tinh đích hay giao chiến.

- Nhấn **V** để xem toàn cảnh, **Esc** để hiện lại đồng hồ và nút điều khiển. Nhấn **Space** để tạm dừng hoặc tiếp tục. **Giảm hiệu ứng** dừng phần hình, đồng hồ vẫn chạy.
- **Kết thúc** lưu thời gian đã học. **Bỏ phiên** kết thúc mà không lưu. Chuyển trang, đưa cửa sổ xuống hoặc mở lại ứng dụng đều giữ phiên. Thời gian máy ngủ được tính nếu bạn chưa tạm dừng. Phiên qua nửa đêm chỉ tạo một dòng lịch sử, phần thống kê chia phút theo từng ngày.
- Muốn đếm ngược, bấm **Không giới hạn** và chọn số phút. Một phiên tự do đang đếm ngược có nút **Bay không giới hạn**. Bấm nút này sẽ chuyển sang đếm lên, giữ thời gian đã học và bắt đầu chạy ngay. Nếu chỉ muốn tiếp tục đếm ngược sau khi dừng, bấm **Tiếp tục**.

## Xóa nhiệm vụ

Trong **Dự án**, mở hành tinh và chọn nhiệm vụ. Bấm **Xóa** cạnh nút bút chì, sau đó xác nhận **Xóa nhiệm vụ**. Ở cửa sổ hẹp, nút hiện hình thùng rác. Bạn cũng có thể xóa trong mục **Đã hoàn thành**, cửa sổ **Sửa việc** hoặc ở màn hình đang làm nhiệm vụ.

Nếu xóa đúng việc đang tập trung, ứng dụng kết thúc phiên và lưu thời gian đã học. Xóa việc khác không ảnh hưởng đồng hồ. Bấm **Hoàn tác** ngay tại chỗ hoặc khôi phục sau trong **Cài đặt → Thùng rác**. Khôi phục việc không tự chạy lại đồng hồ.

## Nhận nhiệm vụ

Mở **Dự án**, chọn hành tinh và bấm một việc đang mở. Chọn thời lượng rồi bấm **Nhận nhiệm vụ**. Tàu mẹ mở khoang phóng. Phi hành gia lái tàu xanh rời khoang rồi thực hiện bước nhảy không gian. Nếu chuyển từ một phiên thường đang tạm dừng, bấm **Tiếp tục** để cất cánh với thời gian còn lại. Bạn có thể bấm **Bỏ qua** để vào ngay cảnh bay. Hoàn tất từng bước sẽ tăng lực đẩy trong chốc lát. Nhấn **V** để mở hoặc đóng toàn cảnh, hoặc **Giảm hiệu ứng** để ngừng chuyển động mà vẫn đếm giờ.

**Tạm dừng** giữ cả đồng hồ và cảnh bay. **Hoàn thành** lưu kết quả trước khi chiếu đoạn giải cứu dài 19,8 giây. Phi thuyền thoát bước nhảy ở đúng hành tinh đã nhận việc, bám theo tín hiệu cứu viện rồi xuyên mây xuống thành phố. Mỗi thảm họa có đúng **một quái vật**, loại bọc giáp hoặc loại có cánh. Loạt tên lửa đầu làm nó bị thương. Loạt tiếp theo hạ chính con đó. Khi xem lại hoặc làm tiếp, nhiệm vụ vẫn giữ đúng đối thủ.

Màn **Chiến thắng** hiển thị tên thành phố, mục tiêu đã hạ, tên việc, thời gian tập trung và số bước đã làm. Bấm **Xem lại** để xem trận đánh mà vẫn giữ nguyên lịch sử. **Mở lại việc** gỡ dấu hoàn thành nhưng vẫn giữ thời gian đã học. **Về hành tinh** trở lại dự án.

Bấm **Bỏ qua** hoặc nhấn **Esc** khi đang xem phim để đến kết quả ngay. Khi bật **Giảm hiệu ứng** hoặc máy không chạy được đồ họa, ứng dụng dùng ảnh tĩnh của chính thành phố đó. Hết giờ chỉ lưu thời gian. Việc vẫn mở để bạn làm tiếp **10 phút** hoặc tự bấm **Hoàn thành**.

## Khám phá hệ hành tinh

- **Dự án** mở trên Hệ Mặt Trời. Bấm Mặt Trời để camera bay quanh hệ, bấm lần nữa để dừng. Kéo để xoay, cuộn để thu phóng. Nút kính thiên văn chuyển giữa ba góc nhìn. Nút ảnh thay nền, nút mũi tên tròn đưa camera về toàn cảnh.
- **Tổng quan** đặt việc kế tiếp trong ngày ngay dưới đồng hồ nếu việc đó có giờ hẹn. Bấm tên việc để mở. Từng vòng tiến độ cho biết số việc đã xong và thời gian tập trung trong ngày.
- **Lịch** hỗ trợ xem tháng hoặc tuần. Bấm một mốc sáng để xem việc, bấm khoảng trống trên thước giờ để tạo việc vào giờ đó. Kéo việc đang chờ hoặc chưa xếp lịch sang ngày khác và dùng **Hoàn tác** khi cần. Với việc lặp, ngày mới là mốc tính lần tiếp theo.
- **Sổ tay** có thanh định dạng, danh sách kiểm tra và **Xem trước**. Bấm một ô trong bản đọc để tích hoặc bỏ tích. Nội dung gốc vẫn là văn bản. Phím Enter tiếp tục danh sách, Enter trên dòng trống kết thúc danh sách.
- **Chòm sao** thể hiện các ghi chú bằng những ngôi sao. Dùng biểu tượng chòm sao trong trang soạn thảo để chọn ghi chú muốn nối. Đường nối hiện ở cả hai đầu và vẫn đúng sau khi đổi tiêu đề. Bấm một ngôi sao để chọn, bấm ngôi sao giữa để mở trang.
- **Tập trung** có mặt số theo thời gian thực. Tạm dừng đồng hồ cũng dừng chuyển động của cảnh. Khi làm việc ở Lịch hoặc Sổ tay, thời gian còn lại hiện trên thanh điều hướng.
- **Cài đặt → Không gian** lưu nền riêng cho Tổng quan, Dự án và Tập trung. Ứng dụng 4 dùng Bình minh Trái Đất, Vách tinh vân và Thung lũng băng làm nền ban đầu. Các cảnh cũ vẫn có trong bộ chọn. **Chuyển động nền** có thể tắt riêng.

## Phím tắt

| Phím | Tác dụng |
| --- | --- |
| ⌘1 đến ⌘5 | Chuyển màn theo thứ tự trên thanh điều hướng |
| ⌘T | Mở việc hôm nay |
| ⇧⌘N | Tạo ghi chú mới |
| ⌘N | Tạo theo màn đang mở. Ở Dự án, chọn hành tinh trước |
| ⌘K | Tìm kiếm và lệnh |
| ⌘B và ⌘I | In đậm và in nghiêng |
| ⇧⌘7 | Danh sách kiểm tra |
| ⇧⌘P | Đổi giữa soạn thảo và xem trước |
| ⇧⌘F | Bật hoặc tắt chế độ viết |
| Esc | Đóng bảng hoặc thoát chế độ xem |
| ⌘/ | Xem phím tắt |

## Mỗi ngày

- **Hôm nay** ở góc trái bên dưới bản đồ tổng hợp các việc đã quá hạn và đến hạn trong ngày. Hai thẻ còn lại dành cho 7 ngày tiếp theo và việc chưa xếp lịch. Bấm tiêu đề để tới công việc, dấu tròn để hoàn thành, lịch có dấu cộng để dời sang mai hoặc nút phát để tập trung ngay.
- **⌘K** tìm theo tên dự án, tên hành tinh, công việc hoặc ghi chú. Có thể gõ tiếng Việt không dấu. Chọn dự án để mở hành tinh tương ứng.
- **Lặp lại** trong biểu mẫu công việc hỗ trợ hằng ngày, ngày trong tuần từ thứ Hai đến thứ Sáu, hằng tuần, hằng tháng và hằng năm. Khi hoàn thành, ứng dụng tạo một lần tiếp theo sau ngày hiện tại và ngày hẹn cũ. Các bước trở về trạng thái chưa xong. Hoàn tác sẽ thu hồi bản tiếp theo nếu chưa chỉnh sửa hay dùng để tập trung.
- **Tài liệu** trên hành tinh tập hợp liên kết của dự án và các ghi chú đã gắn với công việc. Chọn **Ghi chú liên quan** trong biểu mẫu để gắn ghi chú có sẵn.
- **Tập trung** mở ở chế độ tự do với ảnh nền. Bấm **Tập trung tự do** dưới đồng hồ rồi chọn một việc thuộc dự án để xem hành tinh 3D trước khi bấm **Bắt đầu**. Đổi khung cảnh để chọn ảnh nền hoặc bật lại hành tinh. Bấm nút mở rộng để chỉ xem đồng hồ và khung cảnh. Phím Esc khôi phục các nút điều hướng. Thống kê 7 ngày có thêm thời gian từng dự án trong tháng hiện tại.
- **Cài đặt → Quản lý dự án** cho phép cất dự án đã xong vào mục lưu trữ và dùng lại hành tinh đó. Khi đưa dự án trở lại, ứng dụng ưu tiên vị trí cũ nếu còn trống.

## Nhắc hạn và dữ liệu

Nhắc hạn mặc định tắt. Trong **Cài đặt → Nhắc hạn công việc**, chọn đúng giờ hoặc sớm 10, 30 hay 60 phút rồi cấp quyền khi macOS hỏi. Việc chỉ có ngày được nhắc lúc 9 giờ sáng. Ứng dụng gửi tối đa 48 lịch nhắc sắp tới cho macOS. Hệ thống có thể phát những lời nhắc đã xếp lịch sau khi ứng dụng thoát. Mở lại ứng dụng để bổ sung lịch tiếp theo. Quyền thông báo và chế độ Tập trung của macOS có thể ảnh hưởng việc hiển thị.

Khi ứng dụng hoạt động, lần đầu tiên trong ngày có dữ liệu, ứng dụng lưu một bản JSON riêng cho ngày đó. Ứng dụng giữ các bản tự động của 7 ngày lịch gần nhất. **Cài đặt → Bản sao tự động** mở thư mục chứa bản sao trên máy. **Sao lưu ra tệp** tạo bản thủ công theo yêu cầu. **Khôi phục từ tệp** thay thế kho hiện tại, hãy lưu một bản trước khi dùng. Bản sao lưu và dữ liệu riêng không nằm trong mã nguồn.

## Đồ họa khi dùng Mac

Khi cửa sổ bị che, ứng dụng dừng chuyển động và thu nhỏ vùng đệm. Sau 12 giây bị che liên tục, bản đồ giải phóng tài nguyên 3D và dựng lại khi bạn trở về. Nếu đang xem riêng một hành tinh, ứng dụng giữ vị trí xem và tạm bỏ lớp chi tiết lớn. Trong lúc tải hoặc nghỉ, hình tĩnh được dựng từ cùng họa tiết giữ các hành tinh trong bản xem trước. Cảnh tập trung chỉ nạp bề mặt của một hành tinh. Phiên không gắn dự án và máy thiếu WebGL dùng ảnh nền.

## Đồ họa và dữ liệu thiên văn

Vị trí khởi đầu dựa trên thời gian của Mac và [bảng 1 của NASA/JPL](https://ssd.jpl.nasa.gov/planets/approx_pos.html) cho giai đoạn 1800–2050. Trái Đất lấy gần đúng theo khối tâm Trái Đất và Mặt Trăng. Ở tốc độ 1×, một giây mô phỏng hai ngày. Khoảng cách và kích thước hiển thị đã được điều chỉnh để bạn thấy và bấm được các hành tinh. Chuyển động tự xoay, Mặt Trăng và hiệu ứng Mặt Trời mang tính minh họa.

Bản đồ bề mặt dùng [Solar System Scope](https://www.solarsystemscope.com/textures/) theo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Một số ảnh nguồn 8K được tối ưu thành WebP 4K cho góc nhìn gần. Xem tệp Solar-System-Scope-LICENSE.txt trong web/assets/solarmaps. Biểu tượng dùng Lucide, giấy phép nằm trong `web/assets/Lucide-LICENSE.txt`.

Pha Mặt Trăng trong Lịch là ước tính cho 12 giờ trưa tại giờ địa phương. Các mốc pha đã được đối chiếu với [bảng của NASA GSFC](https://eclipse.gsfc.nasa.gov/phase/phases2001.html). Các bối cảnh toàn cảnh là tranh minh họa. Bản đồ quỹ đạo dùng thời gian mô phỏng. Chúng không phục vụ định vị hay lập lịch quan sát thiên văn.

## Dựng ứng dụng

Gói dùng Swift, AppKit và WebKit cho Apple Silicon từ macOS 14. Chạy lệnh sau trong thư mục gốc với đường dẫn đầu ra chưa tồn tại.

```sh
bash mac/build.sh web "$PWD/build/thu-nghiem/Trùng sinh tôi điên cuồng học tập.app"
```

Các bài thử lịch lặp có thể chạy bằng `node --test tests/daily/repeat.test.js`. Để thử luồng giao diện, môi trường cần Python Playwright và Chromium Headless Shell như `tests/runner.py`. Chạy `python3 tests/daily/accept.py` để dùng kho thử tách biệt với thông báo mô phỏng. Bài thử không mở cửa sổ của bạn hoặc trình duyệt cá nhân.

Thư mục `artwork` chứa công cụ tạo nền sao và các họa tiết nhỏ cho bản đồ. Chúng đã có sẵn trong `web/assets`. Chỉ khi muốn dựng lại các tài nguyên này mới cần libwebp, libjpeg và lệnh `bash artwork/build.sh sky tiles`. Công cụ dựng ảnh không được đóng vào gói ứng dụng.

## Kiểm tra

Chỉ các bài thử giao diện mới cần Python Playwright và Chromium Headless Shell. Cài bằng `python3 -m pip install playwright` và `python3 -m playwright install --only-shell chromium` trong môi trường Python riêng. Chạy `python3 tests/branding.py` để kiểm tra tên ứng dụng và hai loại thanh điều hướng. Các bài thử dùng Node.js cần Node.js 20 trở lên.

- Chạy `bash tests/lumen/checks.sh review` và `python3 tests/lumen/advanced.py` để kiểm tra luồng công việc, chế độ chuyển động, lưu trữ và dữ liệu mẫu.
- Chạy `bash tests/lumen/native-checks.sh review` để kiểm tra lớp ứng dụng macOS, quyền tệp, sao lưu, phím tắt và cơ chế nhắc hạn bằng hàng đợi mô phỏng.
- Chạy `python3 tests/lumen/native.py "$PWD/build/Trùng sinh tôi điên cuồng học tập.app" review` để chụp năm màn chính cùng các trạng thái bổ sung trong kho tạm. Mỗi lượt cần chọn tên thư mục kết quả chưa có.
- Chạy `python3 tests/lumen/paired.py review "/đường/dẫn/cũ/Orbit.app" "$PWD/build/Trùng sinh tôi điên cuồng học tập.app" 3` để đo xen kẽ. Phép đo cộng bộ nhớ vật lý của ứng dụng và ba tiến trình WebKit trong cùng nhóm. Ảnh kiểm thử và dữ liệu mẫu không được cài vào kho ghi chú.
- Gói cục bộ được ký ad hoc. Quy trình phân phối công khai và công chứng của Apple nằm ngoài bản dựng cục bộ.

Xem [cách kiểm tra Tập trung tự do, xóa nhiệm vụ và RAM](tests/freeflight/README.md).
