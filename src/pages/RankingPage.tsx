import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAsync } from '@/lib/useAsync';
import { getLeaderboard } from '@/lib/api';
import { levelOf, num } from '@/lib/format';
import { Avatar, Chip, ErrorBox, Loading, Pill } from '@/components/ui';
import type { Member } from '@/lib/types';

const CHIPS = ['Tất cả', 'Nam', 'Nữ'] as const;
const PAGE = 20;

export default function RankingPage() {
  const { data, loading, error } = useAsync(getLeaderboard);
  const [chip, setChip] = useState<(typeof CHIPS)[number]>('Tất cả');
  const [page, setPage] = useState(0);
  if (loading) return <Loading />;
  if (error) return <div className="container-app"><ErrorBox error={error} /></div>;

  const filt = (m: Member) => chip === 'Tất cả' || (chip === 'Nam' ? m.gender === 'nam' : m.gender === 'nu');
  const ranked = data!.ranked.filter(filt);
  const unranked = data!.unranked.filter(filt);
  const podium = ranked.slice(0, 3);
  const rest = ranked.slice(3);
  const pages = Math.max(1, Math.ceil(rest.length / PAGE));
  const rows = rest.slice(page * PAGE, page * PAGE + PAGE);

  return (
    <div className="container-app pt-[clamp(18px,3vw,32px)] pb-24">
      <h1 className="h-page">Bảng xếp hạng</h1>
      <p className="mt-2 mb-5 text-[15px] text-muted-2 max-w-[60ch]">Rating cập nhật ngay khi ghi nhận trận social. Rating ở mức tạm tính cho đến khi đủ 10 trận social trong 90 ngày.</p>
      <div className="flex gap-2 overflow-x-auto pb-1 mb-[18px]">
        {CHIPS.map((c) => <Chip key={c} active={chip === c} onClick={() => { setChip(c); setPage(0); }}>{c}</Chip>)}
      </div>

      <div className="grid gap-3 mb-[18px] grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">
        {podium.map((m, i) => (
          <Link key={m.id} to={`/thanh-vien/${m.id}`} className={`rounded-2xl p-[18px] relative overflow-hidden ${i === 0 ? 'bg-ink text-white' : 'card text-ink'}`}>
            {i === 0 && <div className="absolute inset-0 pointer-events-none" style={{ background: 'repeating-linear-gradient(90deg,rgba(255,255,255,0.07) 0 2px,transparent 2px 60px)' }} />}
            <div className="relative flex items-center gap-3">
              <Avatar name={m.fullName} size={i === 0 ? 54 : 48} dark={i === 0} />
              <div><div className={`font-display font-black text-[13px] tracking-[1px] ${i === 0 ? 'text-pink-light' : 'text-muted'}`}>HẠNG {m.rank}</div><div className="font-bold text-[15.5px] mt-[2px]">{m.fullName}</div></div>
            </div>
            <div className="relative flex items-end gap-2 mt-[14px]">
              <span className="font-display font-black text-[26px] tracking-[-1px]">{num(m.rating)}</span>
              <span className={`text-[12.5px] pb-1 ${i === 0 ? 'text-muted-5' : 'text-muted'}`}>{levelOf(m.rating)} · {m.matches} trận</span>
            </div>
          </Link>
        ))}
      </div>

      {!ranked.length && !unranked.length && <p className="text-muted py-4">Chưa có thành viên phù hợp.</p>}
      <div className="card overflow-hidden">
        {rows.map((r) => (
          <Link key={r.id} to={`/thanh-vien/${r.id}`} className="flex items-center gap-3 px-4 py-[13px] border-b border-line-faint text-ink">
            <div className="w-[30px] font-display font-extrabold text-[17px] text-muted-3 text-center flex-none">{r.rank}</div>
            <Avatar name={r.fullName} size={42} />
            <div className="flex-1 min-w-0"><div className="font-bold text-[15px] truncate">{r.fullName}</div><div className="text-[12.5px] text-muted">{levelOf(r.rating)} · {r.matches} trận</div></div>
            <div className="text-right flex-none w-[76px] font-display font-extrabold text-[17px] tracking-[-0.5px]">{num(r.rating)}</div>
          </Link>
        ))}
        {unranked.map((m) => (
          <Link key={m.id} to={`/thanh-vien/${m.id}`} className="flex flex-wrap items-center gap-3 px-4 py-[14px] border-b border-line-faint bg-paper text-ink">
            <div className="w-[30px] text-center text-muted-4 font-bold flex-none">—</div>
            <Avatar name={m.fullName} size={42} />
            <div className="flex-1 min-w-0"><div className="font-bold text-[15px]">{m.fullName}</div><div className="text-[12.5px] text-muted">{levelOf(m.rating)} · {m.matches} trận</div></div>
            <Pill>{m.matches90d ?? 0}/10 trận trong 90 ngày</Pill>
            <span className="ml-auto text-right font-display font-extrabold text-[17px]">{num(m.rating)}</span>
          </Link>
        ))}
      </div>

      {pages > 1 && (
        <nav className="flex justify-center gap-[6px] mt-[18px]" aria-label="Phân trang">
          <button type="button" aria-label="Trang trước" disabled={page === 0} onClick={() => setPage(page - 1)} className="min-w-11 min-h-11 rounded-[10px] border-[1.5px] border-line-strong bg-white font-bold">‹</button>
          {Array.from({ length: pages }, (_, i) => (
            <button key={i} type="button" onClick={() => setPage(i)} aria-current={i === page}
              className={`min-w-11 min-h-11 rounded-[10px] font-bold ${i === page ? 'bg-ink text-white' : 'border-[1.5px] border-line-strong bg-white'}`}>{i + 1}</button>
          ))}
          <button type="button" aria-label="Trang sau" disabled={page === pages - 1} onClick={() => setPage(page + 1)} className="min-w-11 min-h-11 rounded-[10px] border-[1.5px] border-line-strong bg-white font-bold">›</button>
        </nav>
      )}
    </div>
  );
}
