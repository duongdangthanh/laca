# Laca Team

Ứng dụng CLB Pickleball dùng React, Vite, Node.js và MongoDB Atlas. MongoDB lưu tài khoản, phiên đăng nhập, hồ sơ, trận social, rating và trạng thái thông báo.

## Chạy local với Atlas Free

Dùng Node.js 24 để khớp cấu hình build trên Netlify.

1. Tạo hoặc chọn cụm **Free (M0)** trong [MongoDB Atlas](https://www.mongodb.com/docs/atlas/tutorial/deploy-free-tier-cluster/).
2. Trong Atlas, dùng tài khoản cơ sở dữ liệu có quyền `readWrite` cho database `laca`. Thêm IP của máy chạy ứng dụng vào [IP Access List](https://www.mongodb.com/docs/atlas/security/ip-access-list/).
3. Sao chép `.env.example` thành `.env` nếu tệp chưa có. Bật `VITE_DATA_BACKEND=atlas`, đặt `MONGODB_DB=laca` và điền `MONGODB_URI` bằng chuỗi kết nối của **Drivers → Node.js**. Biến chứa chuỗi kết nối chỉ dùng trên máy chủ.
4. Chạy `npm ci`, sau đó `npm run dev`. Mở [http://127.0.0.1:5173](http://127.0.0.1:5173). Ở lần truy cập đầu tiên, máy chủ tạo các chỉ mục cần thiết trong MongoDB.

Khi muốn chạy demo riêng bằng dữ liệu mẫu, đặt `VITE_DATA_BACKEND=demo` rồi khởi động lại. Dữ liệu demo được lưu trong trình duyệt. Database Atlas bắt đầu với dữ liệu riêng.

## Tài khoản CLB

- Khi đăng ký ở `/dang-ky`, chọn tên trong mục **Tôi là** để liên kết hồ sơ có sẵn, hoặc chọn **Chưa được tạo** và nhập họ tên để tạo hồ sơ mới. Đăng ký bằng số điện thoại và mật khẩu từ 8 ký tự. Hệ thống đăng nhập ngay và giữ điểm, lịch sử trận của hồ sơ đã liên kết. Tài khoản cũ ở trạng thái chờ sẽ được kích hoạt khi đăng nhập thành công lần đầu.
- Để cấp quyền cho admin đầu tiên, đăng ký tài khoản sẽ làm admin rồi chạy `npm run admin:promote -- 09XXXXXXXX` từ thư mục dự án. Lệnh cấp quyền cho tài khoản khớp số điện thoại.
- Admin đăng nhập ở `/dang-nhap` và mở **Quản lý tài khoản** tại `/app/quan-ly-tai-khoan`. Chọn **Tạo thành viên** để thêm người chơi có thể ghi kết quả trước khi có tài khoản. Để cấp quyền Admin, tìm một tài khoản bằng số điện thoại rồi chọn **Cấp quyền Admin**.
- `/app/ho-so` cho phép sửa tên hiển thị, giới tính, tay thuận, giới thiệu và quyền công khai lịch sử điểm.

## Ghi nhận kết quả và xếp hạng

- `/nhap-ket-qua` mở cho khách. Người nhập chọn hai đội, thời điểm và tỷ số từng game. MongoDB ghi trận và cập nhật điểm của mọi người chơi trong cùng một transaction.
- Rating social của Laca lấy cảm hứng từ DUPR. Tỷ lệ điểm thực tế của đội A là tổng điểm của đội A chia tổng điểm hai đội. Tỷ lệ kỳ vọng là `1 / (1 + 10^((rating trung bình B − rating trung bình A) / 800))`, với số mũ giới hạn trong khoảng −16 đến 16. Mỗi người đội A nhận `48 × (thực tế − kỳ vọng)` điểm, làm tròn đến số nguyên. Đội B nhận mức thay đổi ngược dấu. Thắng/thua vẫn dựa trên số game thắng.
- Rating khởi điểm là 1.500. Mốc trình độ gồm Mới bắt đầu dưới 1.400, Phong trào từ 1.400 đến 1.599, Trung cấp từ 1.600 đến 1.749 và Nâng cao từ 1.750. Hạng chính thức cần ít nhất 10 trận social trong 90 ngày tính theo ngày thi đấu.
- Các màn sự kiện tạm ẩn. Các migration SQL trong `supabase/` là nguồn lưu trữ của phiên bản cũ.

## Triển khai Netlify

1. Trong Netlify, chọn **Add new project → Import an existing project**, chọn repo `duongdangthanh/laca` và nhánh `main`. Tệp `netlify.toml` đã đặt Node.js 24, bật dữ liệu Atlas và khai báo build giao diện cùng Netlify Functions.
2. Trong **Site configuration → Environment variables**, thêm `MONGODB_URI` bằng chuỗi kết nối Atlas của tài khoản database có quyền `readWrite` trên database ứng dụng. Nếu Netlify cho chọn phạm vi biến, chọn **Functions**. Tên database mặc định là `laca`. Chỉ đặt thêm `MONGODB_DB` khi dùng tên khác. Nếu site đã từng deploy, chạy deploy mới sau khi lưu biến. [Biến môi trường của Netlify Functions](https://docs.netlify.com/build/functions/environment-variables/)
3. Trong Atlas, cho phép nguồn kết nối của Netlify Functions trong **IP Access List**. Nếu đã có IP cố định từ Netlify hoặc từ máy chủ trung gian, thêm các IP đó. Nếu chọn **Allow Access from Anywhere** (`0.0.0.0/0`) để dùng với IP động, Atlas sẽ nhận kết nối từ mọi địa chỉ IP. Dùng tài khoản riêng của ứng dụng với quyền giới hạn trong database `laca`, mật khẩu mạnh và giữ chuỗi kết nối trong biến môi trường Netlify. [Atlas IP Access List](https://www.mongodb.com/docs/atlas/security/ip-access-list/) · [IP cố định của Netlify Functions](https://docs.netlify.com/manage/security/private-connectivity/)
4. Khi deploy xong, mở `/api/laca?resource=members` trên domain Netlify. Phản hồi HTTP 200 dạng JSON xác nhận Function đọc được Atlas. Trang chủ `/` mở ứng dụng CLB. Thử mở trực tiếp `/nhap-ket-qua`, `/bang-xep-hang` và `/dang-nhap`. Khi dùng cùng database `laca`, tài khoản và kết quả đã lưu sẽ xuất hiện trên bản Netlify.

Lệnh build đã khai báo là `npm run build`, thư mục publish là `dist` và thư mục Functions là `netlify/functions`. Để xem thử với dữ liệu mẫu, đổi `VITE_DATA_BACKEND` thành `demo` trong `netlify.toml` trước khi build.


## Sân pickleball 3D

Sân 3D tiếp tục ở `/pickleball/`. Netlify chuyển tiếp `/api/club/*` tới backend hiện có của sân 3D. Có thể đặt `LACA_API_ORIGIN` trong môi trường Functions để trỏ sang backend tương thích khác. Tài khoản và rating của ứng dụng CLB dùng Atlas.

Chạy `npm test` để kiểm tra đường dẫn proxy của sân 3D.
