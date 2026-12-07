import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { useAsync } from '@/lib/useAsync';
import { getRatingHistory } from '@/lib/api';
import { levelOf, num, signed } from '@/lib/format';
import { Avatar, ErrorBox, ResultBadge, Sparkline, StatTile } from '@/components/ui';

function greeting() {
  const h = new Date().getHours();
  return h < 11 ? 'Chào buổi sáng,' : h < 18 ? 'Chào buổi chiều,' : 'Chào buổi tối,';
}

export default function DashboardPage() {
  const { me } = useAuth();
  const tx = useAsync(() => getRatingHistory(me!.id), [me?.id]);
  if (!me) return null;

  const history = tx.data ?? [];
  const last8 = history.slice(0, 8).reverse();
  const series = last8.length ? [last8[0].before, ...last8.map((t) => t.after)].slice(-8) : [];
  const form = history.slice(0, 5).reverse().map((t) => t.won);

  return (
    <div className="container-app pt-[clamp(18px,3vw,32px)] pb-24">
      <div className="flex items-center gap-[14px] mb-[22px]">
        <Link to="/app/ho-so" aria-label="Chỉnh sửa thông tin cá nhân"><Avatar name={me.fullName} size={52} /></Link>
        <div><div className="text-[13.5px] text-muted">{greeting()}</div><h1 className="text-[clamp(22px,3vw,28px)] font-extrabold tracking-[-0.8px]">{me.fullName}</h1></div>
      </div>

      <div className="grid gap-3 mb-[14px] grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
        <StatTile dark label={me.rank ? "Rating hiện tại" : "Rating tạm tính"} value={num(me.rating)} sub={history[0] ? `${signed(history[0].delta)} điểm sau trận gần nhất` : undefined} />
        <StatTile label="Thứ hạng CLB" value={me.rank ? `#${me.rank}` : '—'} sub={me.rank ? undefined : `${me.matches90d ?? 0}/10 trận social trong 90 ngày`} />
        <StatTile small label="Trình độ" value={levelOf(me.rating)} sub={`${me.matches} trận · ${me.matches ? Math.round((me.wins / me.matches) * 100) : 0}% thắng`} />
        <div className="card p-4">
          <div className="text-[12.5px] text-muted font-medium">Phong độ 5 trận</div>
          <div className="flex gap-1 mt-3">{form.map((w, i) => <ResultBadge key={i} win={w} size={24} />)}</div>
        </div>
      </div>

      {tx.error && <ErrorBox error={tx.error} />}
      <div className="grid gap-[14px] grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))]">
        <section className="card p-[18px]">
          <Head title="Tiến trình rating" to="/app/rating" more="Chi tiết" />
          {series.length > 1 ? (
            <>
              <div className="text-[13px] text-muted mb-[10px]">{series.length} mốc gần nhất · từ {num(series[0])} đến {num(series[series.length - 1])}</div>
              <Sparkline values={series} label={`Biểu đồ rating từ ${num(series[0])} đến ${num(series[series.length - 1])}`} />
              <div className="flex flex-wrap gap-2 mt-[10px] text-[12.5px] text-muted">
                {series.map((v, i) => <span key={i} className={i === series.length - 1 ? 'text-ink font-bold' : ''}>{num(v)}{i < series.length - 1 ? ' ·' : ''}</span>)}
              </div>
            </>
          ) : <p className="text-muted text-sm">Chưa có kết quả trận nào.</p>}
        </section>

        <section className="card p-[18px]">
          <Head title="Trận gần đây" to="/app/rating" more="Lịch sử" />
          <div className="flex flex-col gap-[10px]">
            {history.slice(0, 3).map((t) => (
              <div key={t.id} className="flex items-center gap-3 p-3 border border-line-soft rounded-xl">
                <ResultBadge win={t.won} />
                <div className="flex-1 min-w-0"><div className="font-semibold text-sm truncate">{t.title}</div><div className="text-[12.5px] text-muted">{t.meta}</div></div>
                <div className={`text-[12.5px] font-bold flex-none ${t.delta >= 0 ? 'text-win' : 'text-danger'}`}>{signed(t.delta)}</div>
              </div>
            ))}
          </div>
        </section>

      </div>

      <Link to="/app/nhap-ket-qua" className="hidden md:flex mt-4 w-full btn-primary text-base py-4 shadow-btn-lg">Nhập kết quả trận đấu</Link>
    </div>
  );
}

function Head({ title, to, more }: { title: string; to: string; more: string }) {
  return (
    <div className="flex items-center justify-between gap-[10px] mb-[14px]">
      <h2 className="text-[16.5px] font-extrabold">{title}</h2>
      <Link to={to} className="link-more">{more}</Link>
    </div>
  );
}
