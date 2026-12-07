-- Dữ liệu sự kiện mẫu (khớp design). Thành viên được tạo tự động khi họ đăng nhập lần đầu.
-- Sau khi tài khoản của bạn tồn tại, cấp quyền admin:
--   update profiles set role = 'admin' where id = (select id from auth.users where email = 'ban@example.com');
insert into events (name, kind, state, starts_at, ends_at, place, formats, capacity, reg_deadline, fee, description) values
 ('Laca Summer Championship 2026', 'tour', 'open', '2026-09-12 08:00+07', '2026-09-13 18:00+07', 'Cụm sân Mỹ Đình, sân 3–6', 'Đơn nam, đôi nam, đôi nam nữ', 48, '2026-09-05 23:59+07', 250000,
  'Giải thường niên lớn nhất của Laca Team, mở cho toàn bộ thành viên đang sinh hoạt. Thi đấu vòng bảng buổi sáng, loại trực tiếp buổi chiều. Mỗi thành viên được đăng ký tối đa hai nội dung.'),
 ('Mini Game Tháng 8', 'mini', 'open', '2026-08-29 19:00+07', null, 'Sân Cầu Giấy', 'Đôi nam nữ, đồng đội 3v3', 32, '2026-08-27 23:59+07', null, null),
 ('Buổi tập chiến thuật đôi nam nữ', 'train', 'open', '2026-08-22 19:30+07', null, 'Sân Cầu Giấy', 'Trình độ Phong trào → Trung cấp', 16, null, null, null),
 ('Laca Friday Night', 'train', 'live', '2026-08-21 19:30+07', null, 'Sân Cầu Giấy', 'Đôi tự do, xoay vòng', 24, null, null, null),
 ('Giao lưu Laca Team & Friends', 'mini', 'done', '2026-08-02 08:00+07', null, 'Sân Thanh Xuân', 'Đồng đội 4v4', 24, null, null, null),
 ('Laca Winter Cup 2025', 'tour', 'done', '2025-12-13 08:00+07', '2025-12-14 18:00+07', 'Cụm sân Mỹ Đình', '5 nội dung', 52, null, null, null);
