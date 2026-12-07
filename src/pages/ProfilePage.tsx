import { Link, useParams } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { useAsync } from '@/lib/useAsync';
import { getMember, getRatingHistory } from '@/lib/api';
import { levelOf, num } from '@/lib/format';
import { ErrorBox, ImagePlaceholder, Loading, Pill, ResultBadge, Sparkline } from '@/components/ui';

export default function ProfilePage() {
  const { id = '' } = useParams();
  const { me } = useAuth();
  const m = useAsync(() => getMember(id), [id]);
  const tx = useAsync(() => getRatingHistory(id), [id, me?.id]);
  if (m.loading) return <Loading />;
  if (m.error) return <div className="container-app"><ErrorBox error={m.error} /></div>;
  if (!m.data) return <div className="container-app py-16 text-center">Không tìm thấy thành viên.</div>;
  const p = m.data;
  const history = tx.data ?? [];
  const series = [...history].reverse().map((t) => t.after);
  if (history.length) series.unshift(history[history.length - 1].before);
  const winRate = p.matches ? Math.round((p.wins / p.matches) * 100) : 0;

  return (
    <div className="pb-24">
      <div className="relative h-[clamp(150px,20vw,230px)] bg-ink overflow-hidden">
        <div className="absolute inset-0" style={{ background: 'repeating-linear-gradient(115deg,rgba(255,255,255,0.06) 0 2px,transparent 2px 70px)' }} />
      </div>
      <div className="container-app">
        <div className="flex flex-wrap items-end gap-[18px] -mt-[52px] relative">
          <div className="w-28 h-28 rounded-[26px] overflow-hidden border-4 border-paper bg-paper-4 flex-none"><ImagePlaceholder src={p.avatarUrl} alt={p.fullName} /></div>
          <div className="flex-1 min-w-[220px] pb-[6px]">
            <h1 className="text-[clamp(24px,3.2vw,34px)] font-black tracking-[-1px] uppercase">{p.fullName}</h1>
            <div className="flex flex-wrap gap-2 mt-[10px]">
              <Pill tone="dark">{levelOf(p.rating)}</Pill>
              {p.rank && <Pill tone="pink">Hạng #{p.rank} CLB</Pill>}
              {p.joinedAt && <Pill>Gia nhập {new Date(p.joinedAt).toLocaleDateString('vi-VN', { month: '2-digit', year: 'numeric' })}</Pill>}
              {p.handedness && <Pill>{p.handedness}</Pill>}
            </div>
          </div>
          {me?.id === p.id && <Link to="/app/ho-so" className="btn-outline">Chỉnh sửa hồ sơ</Link>}
        </div>

        <div className="grid gap-3 mt-[22px] grid-cols-[repeat(auto-fit,minmax(130px,1fr))]">
          {[[p.rank ? 'Rating' : 'Rating tạm tính', num(p.rating)], ['Thắng / Thua', `${p.wins}–${p.matches - p.wins}`], ['Tỷ lệ thắng', `${winRate}%`], ['Số trận', String(p.matches)]].map(([l, v]) => (
            <div key={l} className="card rounded-[14px] p-[14px]"><div className="text-[12.5px] text-muted font-semibold">{l}</div><div className="font-display font-black text-2xl mt-1">{v}</div></div>
          ))}
        </div>

        <div className="grid gap-4 mt-4 items-start grid-cols-[repeat(auto-fit,minmax(290px,1fr))]">
          {p.bio && (
            <section className="card p-5"><h2 className="text-[17px] font-extrabold mb-[10px]">Giới thiệu</h2><p className="m-0 text-[14.5px] leading-[1.65] text-muted-2">{p.bio}</p></section>
          )}
          {tx.error && <ErrorBox error={tx.error} />}
          {series.length > 1 && (
            <section className="card p-5">
              <h2 className="text-[17px] font-extrabold mb-1">Biểu đồ rating</h2>
              <div className="text-[13px] text-muted mb-[10px]">{p.ratingPublic ? 'Lịch sử được công khai' : 'Lịch sử riêng tư'}</div>
              <Sparkline values={series} height={130} label={`Rating từ ${num(series[0])} đến ${num(series[series.length - 1])}`} />
              <div className="mt-[10px] text-[13px] text-muted">Thấp nhất {num(Math.min(...series))} · Cao nhất {num(Math.max(...series))}</div>
            </section>
          )}
          {history.length > 0 && (
            <section className="card p-5">
              <h2 className="text-[17px] font-extrabold mb-[14px]">Trận gần đây</h2>
              <div className="flex flex-col gap-[10px]">
                {history.slice(0, 3).map((t) => (
                  <div key={t.id} className="flex items-center gap-3 p-3 border border-line-soft rounded-xl">
                    <ResultBadge win={t.won} />
                    <div className="flex-1 min-w-0"><div className="font-semibold text-sm truncate">{t.title}</div><div className="text-[12.5px] text-muted">{t.meta}</div></div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
