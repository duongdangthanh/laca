import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAsync } from '@/lib/useAsync';
import { getEvent, listMembers } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { KIND_LABEL, levelOf, num } from '@/lib/format';
import { Avatar, ErrorBox, ImagePlaceholder, Loading, Pill, UnderTab, eventStatus } from '@/components/ui';

type Tab = 'info' | 'formats' | 'players';

// TODO: thay bằng dữ liệu event_registrations + điều kiện từng nội dung
const FORMATS_DEMO = [
  { name: 'Đôi nam nữ', note: 'Đã đăng ký cùng Vũ Đức Long', pill: 'Đã đăng ký', tone: 'pink' as const, ok: true },
  { name: 'Đơn nữ', note: '12/16 suất · mở cho rating từ 1.600', pill: 'Còn suất', tone: 'green' as const, ok: true },
  { name: 'Đôi nữ', note: '8/8 suất · vào danh sách chờ', pill: 'Danh sách chờ', tone: 'orange' as const, ok: true },
  { name: 'Đơn nam', note: 'Không phù hợp giới tính đăng ký', pill: 'Không đủ điều kiện', tone: 'gray' as const, ok: false },
];

export default function EventDetailPage() {
  const { id = '' } = useParams();
  const { me } = useAuth();
  const ev = useAsync(() => getEvent(id), [id]);
  const players = useAsync(listMembers);
  const [tab, setTab] = useState<Tab>('info');

  if (ev.loading) return <Loading />;
  if (ev.error) return <div className="container-app"><ErrorBox error={ev.error} /></div>;
  const e = ev.data;
  if (!e) return <div className="container-app py-16 text-center">Không tìm thấy sự kiện. <Link to="/su-kien">Về danh sách</Link></div>;
  const st = eventStatus(e);
  const start = new Date(e.startsAt);
  const dateStr = start.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const timeStr = start.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  const daysLeft = e.regDeadline ? Math.ceil((new Date(e.regDeadline).getTime() - Date.now()) / 86400000) : null;

  return (
    <div className="pb-[110px]">
      <div className="relative h-[clamp(190px,26vw,320px)] bg-paper-4"><ImagePlaceholder src={e.coverUrl} label="Banner sự kiện" /></div>
      <div className="container-app">
        <div className="card rounded-[18px] p-[clamp(18px,3vw,28px)] -mt-[46px] relative">
          <div className="flex flex-wrap gap-2 mb-3">
            <Pill tone="dark" className="font-display font-extrabold text-[11.5px] tracking-[0.8px] uppercase">{KIND_LABEL[e.kind]}</Pill>
            <Pill tone={st.tone}>{st.text}</Pill>
          </div>
          <h1 className="text-[clamp(24px,3.4vw,36px)] font-extrabold tracking-[-1.2px] leading-tight">{e.name}</h1>
          <div className="grid gap-[14px] mt-[18px] grid-cols-[repeat(auto-fit,minmax(160px,1fr))]">
            <Info label="Thời gian" value={`${dateStr} · ${timeStr}`} />
            <Info label="Địa điểm" value={e.place} />
            <Info label="Hạn đăng ký" value={e.regDeadline ? `${new Date(e.regDeadline).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}${daysLeft != null && daysLeft >= 0 ? ` · còn ${daysLeft} ngày` : ''}` : '—'} />
            <Info label="Phí tham gia" value={e.fee ? `${num(e.fee)}đ / nội dung` : 'Miễn phí'} />
          </div>
        </div>

        <div role="tablist" className="flex gap-[6px] overflow-x-auto mt-5 mb-4 border-b border-line">
          <UnderTab active={tab === 'info'} onClick={() => setTab('info')}>Thông tin &amp; lịch trình</UnderTab>
          <UnderTab active={tab === 'formats'} onClick={() => setTab('formats')}>Nội dung thi đấu</UnderTab>
          <UnderTab active={tab === 'players'} onClick={() => setTab('players')}>Người tham gia</UnderTab>
        </div>

        <div className="grid gap-4 items-start grid-cols-[repeat(auto-fit,minmax(290px,1fr))]">
          {tab === 'info' && (
            <section className="card p-5">
              <h2 className="text-[17px] font-extrabold mb-[10px]">Về sự kiện</h2>
              <p className="mb-3 text-[14.5px] leading-[1.65] text-muted-2">{e.description ?? e.formats}</p>
              {/* TODO: điều kiện tham gia & lịch trình nên là cột jsonb trong bảng events */}
              <h3 className="text-[15px] font-extrabold mt-4 mb-2">Điều kiện tham gia</h3>
              <ul className="m-0 pl-5 text-[14.5px] leading-[1.7] text-muted-2">
                <li>Là thành viên CLB tối thiểu 1 tháng</li><li>Đã thi đấu ít nhất 5 trận có xác nhận</li><li>Nội dung Nâng cao yêu cầu rating từ 1.650</li>
              </ul>
            </section>
          )}
          {tab === 'formats' && (
            <section className="card p-5">
              <h2 className="text-[17px] font-extrabold mb-[6px]">Nội dung thi đấu</h2>
              <p className="mb-[14px] text-[13.5px] text-muted">Chọn nội dung khi đăng ký. Nội dung không đủ điều kiện sẽ bị khoá kèm lý do.</p>
              <div className="flex flex-col gap-[10px]">
                {FORMATS_DEMO.map((f) => (
                  <div key={f.name} className={`flex items-center gap-3 p-[13px] rounded-xl border border-line-soft ${f.ok ? '' : 'opacity-60'}`}>
                    <div className="flex-1 min-w-0"><div className="font-bold text-[14.5px]">{f.name}</div><div className="text-[12.5px] text-muted mt-[2px]">{f.note}</div></div>
                    <Pill tone={f.tone}>{f.pill}</Pill>
                  </div>
                ))}
              </div>
            </section>
          )}
          {tab === 'players' && (
            <section className="card p-5">
              <h2 className="text-[17px] font-extrabold mb-[14px]">Đã đăng ký · {e.registered} người</h2>
              {(players.data ?? []).slice(0, 6).map((p) => (
                <Link key={p.id} to={`/thanh-vien/${p.id}`} className="flex items-center gap-3 py-[10px] border-b border-line-faint text-ink">
                  <Avatar name={p.fullName} size={38} />
                  <div className="flex-1 min-w-0"><div className="font-semibold text-[14.5px] truncate">{p.fullName}</div><div className="text-[12.5px] text-muted">{levelOf(p.rating)}</div></div>
                  <span className="font-display font-extrabold text-sm">{num(p.rating)}</span>
                </Link>
              ))}
              {e.waitlist > 0 && <div className="mt-[14px] text-[13.5px] text-muted">Danh sách chờ: {e.waitlist} người</div>}
            </section>
          )}

          <aside className="flex flex-col gap-[14px]">
            <div className="card p-[18px]">
              <div className="text-[13px] text-muted font-semibold">Trạng thái đăng ký của bạn</div>
              {me ? (
                <>
                  <div className="font-display font-extrabold text-[19px] mt-[6px] mb-1">Chưa đăng ký</div>
                  <div className="flex flex-col gap-2 mt-[14px]">
                    {/* TODO: mở modal chọn nội dung + partner rồi gọi registerForEvent() */}
                    <button type="button" className="btn-primary" disabled={e.state !== 'open'}>Đăng ký thi đấu</button>
                  </div>
                </>
              ) : (
                <div className="mt-3"><Link to="/dang-nhap" className="btn-primary w-full">Đăng nhập để đăng ký</Link></div>
              )}
            </div>
            <div className="card p-[18px]">
              <h3 className="text-[15.5px] font-extrabold mb-2">Thể lệ rút gọn</h3>
              <p className="m-0 text-sm leading-relaxed text-muted-2">Vòng bảng 1 game tới 15, loại trực tiếp 3 game tới 11, chung kết 3 game tới 15. Đổi sân khi một bên đạt 8 điểm ở game quyết định.</p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return <div><div className="text-[12.5px] text-muted font-semibold">{label}</div><div className="font-bold text-[14.5px] mt-[2px]">{value}</div></div>;
}
