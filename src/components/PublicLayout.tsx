import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { cx } from './ui';

const NAV = [
  { to: '/#gioi-thieu', label: 'Giới thiệu' },
  { to: '/#thanh-vien', label: 'Thành viên' },
  { to: '/bang-xep-hang', label: 'Bảng xếp hạng' },
  { to: '/nhap-ket-qua', label: 'Nhập kết quả' },
  { to: '/#album', label: 'Thư viện' },
];

export function Logo({ mark = 26, word = 15 }: { mark?: number; word?: number }) {
  return (
    <Link to="/" className="flex items-center gap-2 flex-none" aria-label="Laca Team – Trang chủ">
      <img src="/logo-mark.png" alt="" style={{ height: mark }} className="w-auto block" />
      <img src="/logo-wordmark.png" alt="LACA TEAM" style={{ height: word }} className="w-auto block" />
    </Link>
  );
}

export default function PublicLayout() {
  const [open, setOpen] = useState(false);
  const { me } = useAuth();
  const navCls = ({ isActive }: { isActive: boolean }) =>
    cx('px-3 py-[9px] rounded-lg text-[14.5px] font-medium whitespace-nowrap hover:bg-[#F1EFEF] hover:text-pink-text', isActive ? 'text-pink-text' : 'text-muted-6');

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <header className="sticky top-0 z-40 bg-paper/95 backdrop-blur border-b border-line">
        <div className="max-w-[1280px] mx-auto px-[clamp(16px,4vw,40px)] py-[14px] flex items-center gap-3 md:gap-6">
          <Logo mark={30} word={17} />
          <nav className="hidden md:flex flex-1 items-center gap-1 overflow-x-auto no-scrollbar">
            {NAV.map((n) => n.to.includes('#')
              ? <Link key={n.to} to={n.to} className={navCls({ isActive: false })}>{n.label}</Link>
              : <NavLink key={n.to} to={n.to} className={navCls} end>{n.label}</NavLink>)}
          </nav>
          <div className="hidden md:flex items-center gap-[10px] flex-none">
            {me ? (
              <Link to="/app" className="btn-primary">Vào app thành viên</Link>
            ) : (
              <>
                <Link to="/dang-nhap" className="btn-outline">Đăng nhập</Link>
                <Link to="/dang-ky" className="btn-primary">Đăng ký</Link>
              </>
            )}
          </div>
          <div className="flex md:hidden flex-1" />
          <Link to={me ? '/app' : '/dang-ky'} className="md:hidden btn-primary px-[14px] whitespace-nowrap flex-none">{me ? 'App' : 'Đăng ký'}</Link>
          <button type="button" onClick={() => setOpen(true)} aria-label="Mở menu"
            className="md:hidden flex-none w-11 h-11 rounded-[11px] border-[1.5px] border-line-strong bg-white flex flex-col items-center justify-center gap-1">
            <span className="w-[18px] h-[2px] bg-ink block" /><span className="w-[18px] h-[2px] bg-ink block" /><span className="w-[18px] h-[2px] bg-ink block" />
          </button>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-[70] bg-ink/50" onClick={() => setOpen(false)}>
          <div className="absolute top-0 right-0 bottom-0 w-[290px] max-w-[86%] bg-white p-[18px] flex flex-col gap-[6px]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-[10px]">
              <img src="/logo-wordmark.png" alt="LACA TEAM" className="h-[14px] w-auto" />
              <button type="button" onClick={() => setOpen(false)} aria-label="Đóng menu" className="w-11 h-11 rounded-[11px] border-[1.5px] border-line-strong bg-white">✕</button>
            </div>
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className="px-3 py-[14px] rounded-[11px] text-[15.5px] font-semibold text-ink hover:bg-paper-2">{n.label}</Link>
            ))}
            <div className="mt-auto flex flex-col gap-2">
              {!me && <Link to="/dang-nhap" onClick={() => setOpen(false)} className="btn-outline">Đăng nhập</Link>}
              <Link to={me ? "/app" : "/dang-ky"} onClick={() => setOpen(false)} className="btn-primary">{me ? "Vào app thành viên" : "Đăng ký"}</Link>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1"><Outlet /></main>

      <footer className="mt-[clamp(48px,7vw,88px)] border-t border-line bg-paper-footer">
        <div className="max-w-[1280px] mx-auto px-[clamp(16px,4vw,40px)] py-[clamp(28px,4vw,44px)] grid gap-7 grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
          <div>
            <div className="mb-3"><Logo mark={28} word={15} /></div>
            <p className="m-0 text-sm leading-relaxed text-muted-3 max-w-[32ch]">Câu lạc bộ Pickleball Laca Team · Hà Nội. Sinh hoạt tại sân Cầu Giấy và cụm sân Mỹ Đình.</p>
          </div>
          <FooterCol title="Khám phá" links={[['/#gioi-thieu', 'Giới thiệu'], ['/#thanh-vien', 'Thành viên'], ['/bang-xep-hang', 'Bảng xếp hạng'], ['/dang-ky', 'Đăng ký']]} />
          <FooterCol title="Thành viên" links={[['/dang-nhap', 'Đăng nhập'], ['/nhap-ket-qua', 'Nhập kết quả trận đấu'], ['/app/rating', 'Hệ thống rating'], ['/app/ho-so', 'Thông tin cá nhân']]} />
          <FooterCol title="Liên hệ" links={[['#', 'lacateam.info'], ['#', 'Fanpage Facebook'], ['#', 'Nhóm Zalo thành viên']]} />
        </div>
        <div className="border-t border-line">
          <div className="max-w-[1280px] mx-auto px-[clamp(16px,4vw,40px)] py-4 text-[13px] text-muted">© {new Date().getFullYear()} Laca Team. Bảng màu và nhận diện dựa trên logo chính thức của CLB.</div>
        </div>
      </footer>
    </div>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="font-bold text-sm mb-1">{title}</div>
      {links.map(([to, l]) => <Link key={l} to={to} className="text-sm text-muted-3 hover:text-pink">{l}</Link>)}
    </div>
  );
}
