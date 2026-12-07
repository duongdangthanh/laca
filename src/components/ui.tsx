import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { initials, sparkPoints, KIND_LABEL, num } from '@/lib/format';
import type { ClubEvent, EventKind } from '@/lib/types';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
export { cx };

export function Avatar({ name, size = 42, dark = false, className }: { name: string; size?: number; dark?: boolean; className?: string }) {
  return (
    <div
      className={cx('rounded-full flex-none flex items-center justify-center font-display font-extrabold tracking-[0.5px]',
        dark ? 'bg-ink-3 text-pink-pale' : 'bg-paper-4 text-muted-3', className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.32) }}
      aria-hidden="true"
    >
      {initials(name)}
    </div>
  );
}

/** Ô T/B (thắng/bại) */
export function ResultBadge({ win, size = 26 }: { win: boolean; size?: number }) {
  return (
    <span
      className={cx('rounded-[7px] font-display font-black flex items-center justify-center flex-none', win ? 'bg-ink text-white' : 'bg-line-soft text-muted-3')}
      style={{ width: size, height: size, fontSize: size < 24 ? 11 : 12 }}
      aria-label={win ? 'Thắng' : 'Thua'}
    >
      {win ? 'T' : 'B'}
    </span>
  );
}

export function FormStrip({ form }: { form: boolean[] }) {
  return <div className="flex gap-[3px] flex-none">{form.map((w, i) => <ResultBadge key={i} win={w} size={20} />)}</div>;
}

type Tone = 'pink' | 'green' | 'orange' | 'gray' | 'red' | 'dark';
const TONES: Record<Tone, string> = {
  pink: 'bg-pink-soft text-pink-deep', green: 'bg-win-bg text-win', orange: 'bg-warn-bg text-warn',
  gray: 'bg-paper-3 text-muted-2', red: 'bg-danger-bg text-danger', dark: 'bg-ink text-pink-light',
};
export function Pill({ tone = 'gray', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cx('inline-flex items-center px-[10px] py-[5px] rounded-[7px] text-[12.5px] font-bold flex-none', TONES[tone], className)}>{children}</span>;
}

export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cx('px-[15px] py-[10px] rounded-full text-[13.5px] font-semibold whitespace-nowrap min-h-[44px] flex-none border-[1.5px] cursor-pointer',
        active ? 'bg-ink text-white border-ink' : 'bg-white text-muted-6 border-line-strong')}>
      {children}
    </button>
  );
}

export function UnderTab({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-selected={active} role="tab"
      className={cx('px-[14px] py-3 border-0 bg-transparent cursor-pointer text-[14.5px] font-semibold whitespace-nowrap min-h-[46px]',
        active ? 'text-ink shadow-[inset_0_-3px_0_#F1105B]' : 'text-muted')}>
      {children}
    </button>
  );
}

export function Sparkline({ values, height = 120, grid = false, label }: { values: number[]; height?: number; grid?: boolean; label: string }) {
  const h = grid ? 180 : 150;
  const pts = sparkPoints(values, grid ? 20 : 15, grid ? 150 : 135);
  return (
    <svg viewBox={`0 0 600 ${h}`} preserveAspectRatio="none" className="w-full block" style={{ height }} role="img" aria-label={label}>
      {grid && [150, 90, 30].map((y) => <line key={y} x1="0" y1={y} x2="600" y2={y} stroke="#EDEAEA" strokeWidth="2" />)}
      <polyline points={pts} fill="none" stroke="#F1105B" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function ImagePlaceholder({ src, alt = '', label, className }: { src?: string | null; alt?: string; label?: string; className?: string }) {
  if (src) return <img src={src} alt={alt} className={cx('w-full h-full object-cover block', className)} />;
  return (
    <div className={cx('w-full h-full flex items-center justify-center text-muted-4 text-[13px] text-center p-3', className)} aria-hidden={!label}>
      {label}
    </div>
  );
}

export function KindTag({ kind }: { kind: EventKind }) {
  const cls = kind === 'tour' ? 'bg-ink text-pink-light' : kind === 'mini' ? 'bg-pink text-white' : 'bg-white text-ink border-[1.5px] border-ink';
  return <span className={cx('absolute top-[10px] left-[10px] px-[10px] py-[6px] rounded-lg font-display font-extrabold text-[11px] tracking-[0.7px] uppercase', cls)}>{KIND_LABEL[kind]}</span>;
}

export function eventStatus(e: ClubEvent): { text: string; tone: Tone; sub: string; pct: number; cta: string; ctaPrimary: boolean } {
  const pct = Math.min(100, Math.round((e.registered / Math.max(1, e.capacity)) * 100));
  const full = e.registered >= e.capacity;
  if (e.state === 'done') return { text: 'Đã hoàn thành', tone: 'gray', sub: `${e.registered} người tham gia`, pct: 100, cta: 'Xem kết quả', ctaPrimary: false };
  if (e.state === 'live') return { text: 'Đang diễn ra', tone: 'green', sub: 'Đã chốt danh sách', pct: 100, cta: 'Xem sân đang đấu', ctaPrimary: false };
  const deadline = e.regDeadline ? `Hạn ĐK ${new Date(e.regDeadline).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}` : '';
  if (full) return { text: `Danh sách chờ · ${e.registered}/${e.capacity}`, tone: 'gray', sub: `${e.waitlist} người đang chờ`, pct, cta: 'Vào danh sách chờ', ctaPrimary: false };
  if (pct > 85) return { text: `Sắp hết chỗ · ${e.registered}/${e.capacity}`, tone: 'orange', sub: deadline, pct, cta: e.kind === 'tour' ? 'Đăng ký thi đấu' : 'Đăng ký tham gia', ctaPrimary: true };
  return { text: `Đang mở đăng ký · ${e.registered}/${e.capacity}`, tone: 'pink', sub: deadline, pct, cta: e.kind === 'tour' ? 'Đăng ký thi đấu' : 'Đăng ký tham gia', ctaPrimary: true };
}

export function EventCard({ e, big = false }: { e: ClubEvent; big?: boolean }) {
  const st = eventStatus(e);
  const d = new Date(e.startsAt);
  const when = `${d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })} · ${d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`;
  const bar = e.state !== 'open' || st.pct >= 100 ? 'bg-muted-4' : st.pct > 85 ? 'bg-pink' : 'bg-ink';
  return (
    <article className={cx('card overflow-hidden flex flex-col hover:border-pink hover:shadow-card transition', big && 'rounded-[18px]')}>
      <div className="relative bg-paper-4" style={{ height: big ? 164 : 150 }}>
        <ImagePlaceholder src={e.coverUrl} />
        <KindTag kind={e.kind} />
      </div>
      <div className="p-4 flex flex-col gap-[10px] flex-1">
        <h3 className="text-[17.5px] font-extrabold tracking-[-0.4px] leading-tight">{e.name}</h3>
        <div className="text-[13.5px] text-muted-2 leading-normal">{when}<br />{e.place}</div>
        <div className="text-[13px] text-muted">{e.formats}</div>
        <div className="flex items-center gap-2 flex-wrap">
          <Pill tone={st.tone}>{st.text}</Pill>
          <span className="text-[12.5px] text-muted">{st.sub}</span>
        </div>
        <div className="h-[6px] rounded-full bg-line-soft overflow-hidden"><div className={cx('h-full', bar)} style={{ width: `${st.pct}%` }} /></div>
        <Link to={`/su-kien/${e.id}`} className={cx('mt-auto', st.ctaPrimary ? 'btn-primary' : 'btn-outline')}>{st.cta}</Link>
      </div>
    </article>
  );
}

export function StatTile({ label, value, sub, dark, small }: { label: string; value: ReactNode; sub?: ReactNode; dark?: boolean; small?: boolean }) {
  return (
    <div className={cx('rounded-2xl p-4', dark ? 'bg-ink text-white' : 'bg-white border border-line')}>
      <div className={cx('text-[12.5px] font-medium', dark ? 'text-muted-5' : 'text-muted')}>{label}</div>
      <div className={cx('font-display tracking-[-1px]', small ? 'font-extrabold text-[22px] mt-2' : 'font-black text-[30px] mt-1')}>{value}</div>
      {sub && <div className={cx('text-[12.5px] font-semibold mt-[2px]', dark ? 'text-pink-pale' : 'text-muted')}>{sub}</div>}
    </div>
  );
}

export function Loading() {
  return <div className="py-16 text-center text-muted text-sm" role="status">Đang tải…</div>;
}
export function ErrorBox({ error }: { error: Error }) {
  return <div className="my-6 p-4 rounded-xl bg-danger-bg border border-danger-border text-danger text-sm font-semibold">{error.message}</div>;
}

export function Modal({ children, onClose, label }: { children: ReactNode; onClose: () => void; label: string }) {
  return (
    <div className="fixed inset-0 z-[90] bg-ink/55 flex items-end sm:items-center justify-center p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={label} className="bg-white rounded-[18px] p-[22px] w-full max-w-[460px] max-h-[88vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

export const rating = num;
