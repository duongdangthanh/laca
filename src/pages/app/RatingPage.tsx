import { useState } from 'react';
import { useAuth } from '@/lib/auth';
import { useAsync } from '@/lib/useAsync';
import { getRatingHistory } from '@/lib/api';
import { ddmm, levelOf, num, pointShareComparison, signed } from '@/lib/format';
import { Chip, ErrorBox, Loading, ResultBadge, Sparkline } from '@/components/ui';

const RANGES = [['30 ngày', 30], ['3 tháng', 90], ['6 tháng', 180], ['Tất cả', 0]] as const;

export default function RatingPage() {
  const { me } = useAuth();
  const tx = useAsync(() => getRatingHistory(me!.id), [me?.id]);
  const [range, setRange] = useState<number>(90);
  if (!me) return null;
  if (tx.loading) return <Loading />;

  if (tx.error) return <div className="container-app"><ErrorBox error={tx.error} /></div>;

  const all = tx.data ?? [];
  const anchor = Date.now();
  const inRange = range ? all.filter((t) => anchor - new Date(t.createdAt).getTime() <= range * 86400000) : all;
  const chrono = [...inRange].reverse();
  const series = chrono.length ? [chrono[0].before, ...chrono.map((t) => t.after)] : [];
  const d90 = all.filter((t) => anchor - new Date(t.createdAt).getTime() <= 90 * 86400000).reduce((s, t) => s + t.delta, 0);

  return (
    <div className="max-w-[900px] mx-auto px-[clamp(14px,3vw,32px)] pt-[clamp(18px,3vw,32px)] pb-24">
      <h1 className="text-[clamp(22px,3vw,30px)] font-extrabold tracking-[-1px]">Rating &amp; thứ hạng</h1>
      <div className="grid gap-3 my-[18px] grid-cols-[repeat(auto-fit,minmax(140px,1fr))]">
        <Tile dark label={me.rank ? "Rating" : "Rating tạm tính"} value={num(me.rating)} />
        <Tile label="Trình độ" value={levelOf(me.rating)} small />
        <Tile label="Thứ hạng" value={me.rank ? `#${me.rank}` : '—'} />
        <Tile label="Thay đổi trong 90 ngày" value={signed(d90)} color={d90 >= 0 ? 'text-win' : 'text-danger'} />
      </div>

      <section className="card p-5">
        <div className="flex flex-wrap gap-2 mb-4">{RANGES.map(([l, v]) => <Chip key={l} active={range === v} onClick={() => setRange(v)}>{l}</Chip>)}</div>
        {series.length > 1 ? (
          <>
            <Sparkline values={series} grid height={180} label={`Biểu đồ rating ${series.length} mốc, từ ${num(series[0])} đến ${num(series[series.length - 1])}`} />
            <div className="flex justify-between text-[12.5px] text-muted mt-2">
              <span>{ddmm(chrono[0].createdAt)}</span><span>{ddmm(chrono[chrono.length - 1].createdAt)}</span>
            </div>
            <div className="mt-3 p-3 bg-paper rounded-[11px] text-[13.5px] text-muted-2">Dạng văn bản: {series.map(num).join(' → ')}.</div>
          </>
        ) : <p className="text-muted text-sm">Chưa có dữ liệu trong khoảng này.</p>}
      </section>

      <h2 className="text-[17px] font-extrabold mt-[22px] mb-3">Lịch sử thay đổi rating</h2>
      <div className="card overflow-hidden">
        {!inRange.length && <p className="p-4 text-muted">Chưa có giao dịch rating trong khoảng này.</p>}
        {inRange.map((t) => (
          <div key={t.id} className="px-4 py-[14px] border-b border-line-faint flex flex-wrap gap-[10px] items-center">
            <ResultBadge win={t.won} />
            <div className="flex-1 min-w-[170px]">
              <div className="font-semibold text-[14.5px]">{t.title}</div>
              <div className="text-[12.5px] text-muted mt-[2px]">{t.meta}</div>
              {t.performance && <div className="text-[12.5px] text-muted mt-[2px]">{pointShareComparison(t.performance)}</div>}
            </div>
            <div className="flex items-center gap-2 text-[13.5px] flex-none">
              <span className="text-muted">{num(t.before)}</span>
              <span className={`font-bold ${t.delta >= 0 ? 'text-win' : 'text-danger'}`}>{signed(t.delta)}</span>
              <span className="font-display font-extrabold text-[15px]">{num(t.after)}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 bg-pink-softer border border-pink-border rounded-[14px] p-4">
        <h3 className="text-[15.5px] font-extrabold mb-[6px]">Rating và trình độ hoạt động thế nào?</h3>
        <p className="m-0 text-sm leading-[1.65] text-muted-2">Mỗi người bắt đầu ở 1.500. Laca dùng rating trung bình của hai đội để dự đoán tỷ lệ điểm. Sau khi ghi nhận trận social, điểm thay đổi theo chênh lệch giữa tỷ lệ điểm thực tế và kỳ vọng. Một đội có thể tăng rating dù thua trận nếu ghi được tỷ lệ điểm cao hơn kỳ vọng.</p>
        <p className="mt-2 mb-0 text-sm leading-[1.65] text-muted-2">Cần ít nhất 10 trận social trong 90 ngày để có thứ hạng chính thức. Các mốc trình độ gồm Mới bắt đầu (&lt;1.400), Phong trào (1.400–1.599), Trung cấp (1.600–1.749) và Nâng cao (từ 1.750).</p>
      </div>
    </div>
  );
}

function Tile({ label, value, dark, small, color }: { label: string; value: string; dark?: boolean; small?: boolean; color?: string }) {
  return (
    <div className={`rounded-[14px] p-4 ${dark ? 'bg-ink text-white' : 'card'}`}>
      <div className={`text-[12.5px] font-semibold ${dark ? 'text-muted-5' : 'text-muted'}`}>{label}</div>
      <div className={`font-display ${small ? 'font-extrabold text-xl mt-2' : 'font-black text-[28px] mt-1'} ${color ?? ''}`}>{value}</div>
    </div>
  );
}
