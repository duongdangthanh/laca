import { useState } from 'react';
import { useAsync } from '@/lib/useAsync';
import { listEvents } from '@/lib/api';
import type { EventKind, EventState } from '@/lib/types';
import { Chip, ErrorBox, EventCard, Loading } from '@/components/ui';

const TABS: [string, EventState | null][] = [['Tất cả', null], ['Đang mở đăng ký', 'open'], ['Đang diễn ra', 'live'], ['Đã kết thúc', 'done']];
const TYPES: [string, EventKind | null][] = [['Tất cả loại', null], ['Tập luyện', 'train'], ['Mini Game', 'mini'], ['Giải đấu lớn', 'tour']];

export default function EventsPage() {
  const { data, loading, error } = useAsync(listEvents);
  const [tab, setTab] = useState<EventState | null>(null);
  const [type, setType] = useState<EventKind | null>(null);
  const list = (data ?? []).filter((e) => (!tab || e.state === tab) && (!type || e.kind === type));

  return (
    <div className="container-app pt-[clamp(18px,3vw,32px)] pb-24">
      <h1 className="h-page">Sự kiện</h1>
      <p className="mt-2 mb-5 text-[15px] text-muted-2 max-w-[56ch]">Buổi tập, Mini Game nội bộ và giải đấu lớn của Laca Team. Thành viên đăng nhập có thể đăng ký trực tiếp tại đây.</p>
      <div className="flex gap-2 overflow-x-auto pb-1 mb-4">
        {TABS.map(([l, v]) => (
          <button key={l} type="button" onClick={() => setTab(v)} aria-pressed={tab === v}
            className={`px-[15px] py-[10px] rounded-full text-[13.5px] font-semibold whitespace-nowrap min-h-[44px] ${tab === v ? 'bg-pink text-white border-0' : 'bg-white text-muted-6 border-[1.5px] border-line-strong'}`}>{l}</button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 mb-5">
        {TYPES.map(([l, v]) => <Chip key={l} active={type === v} onClick={() => setType(v)}>{l}</Chip>)}
      </div>
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : list.length ? (
        <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(280px,1fr))]">{list.map((e) => <EventCard key={e.id} e={e} />)}</div>
      ) : (
        <div className="bg-white border border-dashed border-line-strong rounded-2xl px-6 py-12 text-center">
          <div className="text-[34px] mb-[10px]" aria-hidden="true">🏓</div>
          <h3 className="text-lg font-extrabold mb-[6px]">Chưa có sự kiện nào ở trạng thái này</h3>
          <p className="mb-4 text-[14.5px] text-muted">Lịch sinh hoạt thường được công bố vào đầu tuần. Bật thông báo để không bỏ lỡ.</p>
          <button type="button" onClick={() => { setTab(null); setType(null); }} className="btn-outline">Xem tất cả sự kiện</button>
        </div>
      )}
    </div>
  );
}
