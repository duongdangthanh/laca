/**
 * Dữ liệu mẫu lấy nguyên từ design (design/Laca Team App.dc.html).
 * Dùng khi chưa cấu hình Supabase (VITE_SUPABASE_URL trống).
 */
import type { ClubEvent, Member, Notification, RatingTx } from '@/lib/types';

export const ME_ID = 'm-minh-anh';

export const members: Member[] = [
  { id: 'm-quoc-huy', fullName: 'Trần Quốc Huy', gender: 'nam', handedness: 'Tay phải', rating: 1842, matches: 68, wins: 45, rank: 1 },
  { id: ME_ID, fullName: 'Nguyễn Minh Anh', gender: 'nu', handedness: 'Tay phải', rating: 1796, matches: 54, wins: 34, rank: 2, joinedAt: '2024-03-01',
    bio: 'Bắt đầu chơi Pickleball từ 2023, mạnh về giao bóng xoáy và phối hợp đôi nam nữ. Thường có mặt ở buổi tập tối thứ ba và thứ sáu.' },
  { id: 'm-ngoc-linh', fullName: 'Đặng Ngọc Linh', gender: 'nu', handedness: 'Tay trái', rating: 1771, matches: 61, wins: 36, rank: 3 },
  { id: 'm-hoang-nam', fullName: 'Lê Hoàng Nam', gender: 'nam', handedness: 'Tay phải', rating: 1712, matches: 52, wins: 29, rank: 4 },
  { id: 'm-thu-trang', fullName: 'Phạm Thu Trang', gender: 'nu', handedness: 'Tay phải', rating: 1654, matches: 39, wins: 21, rank: 5 },
  { id: 'm-duc-long', fullName: 'Vũ Đức Long', gender: 'nam', handedness: 'Tay phải', rating: 1688, matches: 47, wins: 25, rank: 6 },
  { id: 'm-khanh-duy', fullName: 'Nguyễn Khánh Duy', gender: 'nam', handedness: 'Tay phải', rating: 1640, matches: 33, wins: 17, rank: 7 },
  { id: 'm-thanh-tung', fullName: 'Bùi Thanh Tùng', gender: 'nam', handedness: 'Tay phải', rating: 1531, matches: 28, wins: 13, rank: 8 },
  { id: 'm-mai-chi', fullName: 'Hoàng Thị Mai Chi', gender: 'nu', handedness: 'Tay phải', rating: 1402, matches: 4, wins: 1, rank: null },
];

export const events: ClubEvent[] = [
  { id: 'e1', kind: 'tour', name: 'Laca Summer Championship 2026', startsAt: '2026-09-12T08:00:00+07:00', endsAt: '2026-09-13T18:00:00+07:00', place: 'Cụm sân Mỹ Đình, sân 3–6', formats: 'Đơn nam, đôi nam, đôi nam nữ', capacity: 48, registered: 44, waitlist: 0, state: 'open', regDeadline: '2026-09-05T23:59:00+07:00', fee: 250000,
    description: 'Giải thường niên lớn nhất của Laca Team, mở cho toàn bộ thành viên đang sinh hoạt. Thi đấu vòng bảng buổi sáng, loại trực tiếp buổi chiều. Mỗi thành viên được đăng ký tối đa hai nội dung.' },
  { id: 'e2', kind: 'mini', name: 'Mini Game Tháng 8', startsAt: '2026-08-29T19:00:00+07:00', place: 'Sân Cầu Giấy', formats: 'Đôi nam nữ, đồng đội 3v3', capacity: 32, registered: 18, waitlist: 0, state: 'open', regDeadline: '2026-08-27T23:59:00+07:00' },
  { id: 'e3', kind: 'train', name: 'Buổi tập chiến thuật đôi nam nữ', startsAt: '2026-08-22T19:30:00+07:00', place: 'Sân Cầu Giấy', formats: 'Trình độ Phong trào → Trung cấp', capacity: 16, registered: 16, waitlist: 3, state: 'open' },
  { id: 'e4', kind: 'train', name: 'Laca Friday Night', startsAt: '2026-08-21T19:30:00+07:00', place: 'Sân Cầu Giấy', formats: 'Đôi tự do, xoay vòng', capacity: 24, registered: 24, waitlist: 0, state: 'live' },
  { id: 'e5', kind: 'mini', name: 'Giao lưu Laca Team & Friends', startsAt: '2026-08-02T08:00:00+07:00', place: 'Sân Thanh Xuân', formats: 'Đồng đội 4v4', capacity: 24, registered: 24, waitlist: 0, state: 'done' },
  { id: 'e6', kind: 'tour', name: 'Laca Winter Cup 2025', startsAt: '2025-12-13T08:00:00+07:00', endsAt: '2025-12-14T18:00:00+07:00', place: 'Cụm sân Mỹ Đình', formats: '5 nội dung', capacity: 52, registered: 52, waitlist: 0, state: 'done' },
];

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

export const ratingTx: RatingTx[] = [
  { id: 't7', matchId: 'x7', won: true, title: 'Thắng · Đặng Ngọc Linh & Trần Quốc Huy', meta: 'Đôi nam nữ · Laca Friday Night · 16/08', before: 1778, delta: 18, after: 1796, createdAt: daysAgo(2) },
  { id: 't6', matchId: 'x6', won: true, title: 'Thắng · Nguyễn Khánh Duy & Phạm Thu Trang', meta: 'Đôi nam nữ · trận tập luyện · 12/08', before: 1758, delta: 20, after: 1778, createdAt: daysAgo(6) },
  { id: 't5', matchId: 'x5', won: true, title: 'Thắng · Bùi Thanh Tùng & Hoàng Thị Mai Chi', meta: 'Đồng đội 3v3 · Giao lưu Laca & Friends · 02/08', before: 1733, delta: 25, after: 1758, createdAt: daysAgo(16) },
  { id: 't4', matchId: 'x4', won: false, title: 'Thua · Lê Hoàng Nam', meta: 'Đánh đơn · trận tập luyện · 30/07', before: 1740, delta: -7, after: 1733, createdAt: daysAgo(19) },
  { id: 't3', matchId: 'x3', won: true, title: 'Thắng · Phạm Thu Trang', meta: 'Đôi nữ · Mini Game Tháng 7 · 26/07', before: 1715, delta: 25, after: 1740, createdAt: daysAgo(23) },
  { id: 't2', matchId: 'x2', won: true, title: 'Thắng · Vũ Đức Long', meta: 'Đơn · trận tập luyện · 20/07', before: 1688, delta: 27, after: 1715, createdAt: daysAgo(29) },
  { id: 't1', matchId: 'x1', won: false, title: 'Thua · Đặng Ngọc Linh', meta: 'Đơn nữ · trận tập luyện · 18/06', before: 1702, delta: -14, after: 1688, createdAt: daysAgo(61) },
];

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
export const notifications: Notification[] = [
  { id: 'n3', icon: '📈', read: false, title: 'Rating của bạn tăng 20 điểm', body: '1.758 → 1.778 sau trận ngày 12/08', createdAt: hoursAgo(30), link: '/app/rating' },
];
