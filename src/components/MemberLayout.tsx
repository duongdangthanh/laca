import { useEffect } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { useAsync } from '@/lib/useAsync';
import { listNotifications } from '@/lib/api';
import { Avatar, ErrorBox, Loading, cx } from './ui';

const NAV = [
  { to: '/app', label: 'Tổng quan', end: true },
  { to: '/app/nhap-ket-qua', label: 'Nhập kết quả' },
  { to: '/app/rating', label: 'Rating & trận đấu' },
  { to: '/app/thong-bao', label: 'Thông báo' },
];
const BOTTOM = [
  { to: '/app', label: 'Tổng quan', icon: '🏠', end: true },
  { to: '/bang-xep-hang', label: 'Xếp hạng', icon: '🏅' },
  { to: '/app/nhap-ket-qua', label: 'Nhập KQ', icon: '➕' },
  { to: '/app/rating', label: 'Rating', icon: '📈' },
  { to: '/app/thong-bao', label: 'Thông báo', icon: '🔔' },
];

export default function MemberLayout() {
  const { me, loading, error, refreshProfile } = useAuth();
  const loc = useLocation();
  const noti = useAsync(() => me ? listNotifications() : Promise.resolve([]), [me?.id, loc.pathname]);
  useEffect(() => {
    if (me) void refreshProfile();
  }, [me?.id, loc.pathname]);
  if (loading) return <Loading />;
  if (!me && loc.pathname.replace(/\/$/, '') === '/app/nhap-ket-qua') return <Navigate to="/nhap-ket-qua" replace />;
  if (!me) return <Navigate to="/dang-nhap" replace state={{ from: loc.pathname + loc.search + loc.hash }} />;
  const nav = me.role === 'admin' ? [...NAV, { to: '/app/duyet-tai-khoan', label: 'Quản lý tài khoản' }] : NAV;
  const unread = noti.data?.filter((n) => !n.read).length ?? 0;

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 bg-white border-b border-line">
        <div className="container-app py-3 flex items-center gap-[18px]">
          <Link to="/" className="flex items-center gap-2 flex-none" aria-label="Trang chủ Laca Team">
            <img src="/logo-mark.png" alt="" className="h-[26px] w-auto" />
            <span className="font-display font-extrabold text-xs tracking-[1px] text-muted-4 uppercase">Thành viên</span>
          </Link>
          <nav className="hidden md:flex flex-1 min-w-0 gap-[2px] overflow-x-auto no-scrollbar">
            {nav.map((n) => (
              <NavLink key={n.to} to={n.to} end={'end' in n && n.end}
                className={({ isActive }) => cx('px-3 py-[9px] rounded-[9px] text-sm font-semibold whitespace-nowrap', isActive ? 'bg-pink-soft text-pink-deep' : 'text-muted-6 hover:text-ink')}>
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex-1 md:hidden" />
          <div className="flex items-center gap-[10px] flex-none">
            <Link to="/app/thong-bao" aria-label={`Thông báo, ${unread} chưa đọc`} className="relative w-11 h-11 rounded-[11px] border-[1.5px] border-line-strong bg-white flex items-center justify-center text-[17px]">
              🔔
              {unread > 0 && <span className="absolute top-[6px] right-[6px] min-w-[17px] h-[17px] px-1 rounded-full bg-pink text-white text-[10.5px] font-bold flex items-center justify-center">{unread}</span>}
            </Link>
            <Link to="/app/ho-so" title="Thông tin cá nhân" aria-label="Thông tin cá nhân" className="p-1 rounded-full">
              <Avatar name={me.fullName} size={38} />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {error && <div className="container-app"><ErrorBox error={new Error(error)} /></div>}
        <Outlet key={me.id} />
      </main>

      <nav className="md:hidden sticky bottom-0 z-[60] bg-white/95 backdrop-blur border-t border-line flex px-1 pt-[6px] pb-2">
        {BOTTOM.map((b) => (
          <NavLink key={b.to} to={b.to} end={b.end}
            className={({ isActive }) => cx('flex-1 min-h-[56px] flex flex-col items-center justify-center gap-[3px] rounded-xl', isActive ? 'text-pink font-bold' : 'text-muted')}>
            <span className="text-[19px] leading-none" aria-hidden="true">{b.icon}</span>
            <span className="text-[10.5px] font-semibold">{b.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
