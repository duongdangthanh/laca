import { Link } from 'react-router-dom';
import { useAsync } from '@/lib/useAsync';
import { listNotifications, markAllNotificationsRead } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import { Loading, cx } from '@/components/ui';

export default function NotificationsPage() {
  const { data, loading, reload } = useAsync(listNotifications);
  if (loading) return <Loading />;
  const list = data ?? [];

  return (
    <div className="max-w-[760px] mx-auto px-[clamp(14px,3vw,32px)] pt-[clamp(18px,3vw,32px)] pb-24">
      <div className="flex items-center justify-between gap-3 mb-[18px]">
        <h1 className="text-[clamp(22px,3vw,30px)] font-extrabold tracking-[-1px]">Thông báo</h1>
        <button type="button" onClick={async () => { await markAllNotificationsRead(); reload(); }} className="link-more text-sm min-h-11">Đánh dấu đã đọc</button>
      </div>
      <div className="card overflow-hidden">
        {!list.length && <div className="p-8 text-center text-muted">Chưa có thông báo nào.</div>}
        {list.map((n) => {
          const inner = (
            <>
              <div className={cx('w-[38px] h-[38px] rounded-[11px] flex items-center justify-center text-[17px] flex-none', n.read ? 'bg-paper-3' : 'bg-pink-soft')} aria-hidden="true">{n.icon}</div>
              <div className="flex-1 min-w-0">
                <div className={cx('text-[14.5px] leading-snug', n.read ? 'font-semibold text-muted-6' : 'font-bold text-ink')}>{n.title}</div>
                <div className="text-[13.5px] text-muted-2 mt-[2px] leading-normal">{n.body}</div>
                <div className="text-[12.5px] text-muted-4 mt-1">{timeAgo(n.createdAt)}</div>
              </div>
              {!n.read && <span className="w-[9px] h-[9px] rounded-full bg-pink flex-none mt-[6px]" aria-label="Chưa đọc" />}
            </>
          );
          const cls = cx('flex gap-3 px-4 py-[14px] border-b border-line-faint', !n.read && 'bg-[#FFF9FB]');
          return n.link ? <Link key={n.id} to={n.link} className={cls}>{inner}</Link> : <div key={n.id} className={cls}>{inner}</div>;
        })}
      </div>
    </div>
  );
}
