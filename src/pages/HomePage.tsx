import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAsync } from '@/lib/useAsync';
import { getLeaderboard, sendJoinRequest } from '@/lib/api';
import { levelOf, num } from '@/lib/format';
import { Avatar, ErrorBox, ImagePlaceholder, Loading } from '@/components/ui';

export default function HomePage() {
  const board = useAsync(getLeaderboard);
  const top = board.data?.ranked.slice(0, 5) ?? [];
  const memberCount = (board.data?.ranked.length ?? 0) + (board.data?.unranked.length ?? 0);

  return (
    <>
      {/* HERO */}
      <section className="max-w-[1280px] mx-auto px-[clamp(16px,4vw,40px)] pt-[clamp(28px,5vw,64px)]">
        <div className="grid gap-[clamp(28px,4vw,56px)] items-center grid-cols-[repeat(auto-fit,minmax(min(100%,320px),1fr))]">
          <div>
            <div className="inline-flex items-center gap-2 pl-2 pr-3 py-[6px] rounded-full bg-pink-softer text-pink-text text-[13px] font-semibold mb-5">
              <span className="w-2 h-2 rounded-full bg-pink" /> Câu lạc bộ Pickleball · Sinh hoạt 4 buổi/tuần
            </div>
            <h1 className="text-[clamp(38px,6.4vw,68px)] leading-[1.06] font-black tracking-[-2px] uppercase">
              Chơi thật.<br />Đấu thật.<br />
              <span className="text-pink-text px-[2px]" style={{ background: 'linear-gradient(to top,#FFC6DA 0,#FFC6DA 0.18em,transparent 0.18em)' }}>Tiến bộ thật.</span>
            </h1>
            <p className="mt-[22px] text-[clamp(16px,1.5vw,18.5px)] leading-relaxed text-muted-2 max-w-[46ch]">
              Laca Team là nơi những người chơi Pickleball ở mọi trình độ cùng tập luyện, thi đấu và theo dõi sự tiến bộ của mình. Mỗi trận đấu đều được ghi nhận, mỗi điểm rating đều có lý do.
            </p>
            <div className="flex flex-wrap gap-3 mt-7">
              <a href="#gioi-thieu" className="btn-primary text-base px-6 min-h-[52px] shadow-btn-lg">Khám phá CLB</a>
              <a href="#tham-gia" className="btn-outline text-base px-6 min-h-[52px]">Tham gia Laca Team</a>
            </div>
          </div>
          <div className="relative">
            <div className="relative rounded-[20px] overflow-hidden bg-paper-4 aspect-[4/5] min-h-[340px]">
              <ImagePlaceholder src="/club-practice.jpg" alt="Buổi tập của câu lạc bộ Laca Team" />
            </div>
            <div className="absolute -left-[10px] bottom-6 bg-ink text-pink-light px-[18px] py-[14px] rounded-[14px] font-display font-extrabold text-sm tracking-[0.4px] uppercase shadow-lg">
              Sân KingKong · Thứ 6 · 19:30
            </div>
          </div>
        </div>
      </section>

      {/* STATS */}
      <section className="max-w-[1280px] mx-auto mt-[clamp(32px,5vw,64px)] px-[clamp(16px,4vw,40px)]">
        <div className="relative overflow-hidden bg-ink rounded-[20px] p-[clamp(22px,3vw,34px)] grid gap-[clamp(18px,3vw,28px)] grid-cols-[repeat(auto-fit,minmax(180px,1fr))]">
          <div className="absolute inset-0 pointer-events-none" style={{ background: 'repeating-linear-gradient(90deg,rgba(255,255,255,0.09) 0 2px,transparent 2px 120px)' }} />
          {[
            [board.data ? memberCount : '—', 'Thành viên', false],
            [board.data ? board.data.ranked.length : '—', 'Có thứ hạng chính thức', true],
          ].map(([v, l, hl]) => (
            <div key={String(l)} className="relative">
              <div className={`font-display font-black text-[clamp(34px,4.5vw,46px)] tracking-[-1.5px] leading-none ${hl ? 'text-pink-light' : 'text-white'}`}>{String(v)}</div>
              <div className="mt-[6px] text-sm font-medium text-[#ABACB2]">{String(l)}</div>
            </div>
          ))}
        </div>
      </section>

      {/* RANKING + FEATURED MATCH */}
      <section id="bxh" className="max-w-[1280px] mx-auto mt-[clamp(48px,7vw,88px)] px-[clamp(16px,4vw,40px)]">
        <div className="grid gap-[clamp(24px,3vw,40px)] items-start grid-cols-[repeat(auto-fit,minmax(min(100%,320px),1fr))]">
          <div>
            <div className="eyebrow">Bảng xếp hạng</div>
            <h2 className="text-[clamp(26px,3.4vw,38px)] font-extrabold tracking-[-1.2px] mb-2">Thành viên dẫn đầu</h2>
            <p className="mb-5 text-[15px] leading-relaxed text-muted-2 max-w-[44ch]">Rating được cập nhật khi ghi nhận trận social. Thành viên cần ít nhất 10 trận social trong 90 ngày để được xếp hạng.</p>
            <div className="card rounded-[18px] overflow-hidden">
              {board.loading && <Loading />}
              {board.error && <ErrorBox error={board.error} />}
              {board.data && !top.length && <p className="p-4 text-muted">Chưa có thành viên đủ điều kiện xếp hạng.</p>}
              {top.map((m, i) => (
                <Link to={`/thanh-vien/${m.id}`} key={m.id} className={`flex items-center gap-[14px] px-4 py-[14px] border-b border-line-faint last:border-0 text-ink ${i === 0 ? 'bg-pink-softer' : ''}`}>
                  <div className={`w-[34px] font-display text-center ${i < 3 ? 'font-black text-xl text-pink-text' : 'font-extrabold text-[17px] text-muted-4'}`}>{m.rank}</div>
                  <Avatar name={m.fullName} size={44} />
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-[15.5px] truncate">{m.fullName}</div>
                    <div className="text-[12.5px] text-muted">{levelOf(m.rating)} · {m.matches} trận</div>
                  </div>
                  <div className="text-right flex-none w-[78px] font-display font-extrabold text-lg tracking-[-0.5px]">{num(m.rating)}</div>
                </Link>
              ))}
            </div>
            <Link to="/bang-xep-hang" className="inline-flex items-center min-h-[44px] mt-[14px] font-semibold text-[15px]">Xem bảng xếp hạng đầy đủ →</Link>
          </div>

          <div id="ket-qua" className="card rounded-[18px] p-5">
            <h3 className="text-[17px] font-extrabold mb-[6px]">Ghi nhận trận social</h3>
            <p className="mb-4 text-[14.5px] leading-relaxed text-muted-2">Người chơi, trọng tài hoặc người xem đều có thể gửi tỷ số. Rating thay đổi theo tỷ lệ điểm thực tế so với kỳ vọng dựa trên rating trung bình của hai đội.</p>
            <Link to="/nhap-ket-qua" className="btn-primary">Nhập kết quả</Link>
          </div>

        </div>
      </section>

      {/* MEMBERS */}
      <section id="thanh-vien" className="max-w-[1280px] mx-auto mt-[clamp(48px,7vw,88px)] px-[clamp(16px,4vw,40px)]">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div><div className="eyebrow">Con người</div><h2 className="text-[clamp(28px,3.6vw,40px)] font-extrabold tracking-[-1.2px]">Thành viên Laca Team</h2></div>
          <Link to="/bang-xep-hang" className="font-semibold text-[15px] min-h-[44px] flex items-center">Xem tất cả {memberCount} thành viên →</Link>
        </div>
        <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(210px,1fr))]">
          {[...top, ...(board.data?.unranked ?? [])].slice(0, 4).map((m) => (
            <Link key={m.id} to={`/thanh-vien/${m.id}`} className="card rounded-[18px] overflow-hidden block text-ink hover:border-pink hover:shadow-card">
              <div className="h-[190px] bg-paper-4"><ImagePlaceholder src={m.avatarUrl} alt={m.fullName} label="Ảnh thành viên" /></div>
              <div className="p-[14px]">
                <div className="font-bold text-base">{m.fullName}</div>
                <div className="text-[13px] text-muted mt-[2px]">{levelOf(m.rating)}{m.handedness ? ` · ${m.handedness}` : ''}</div>
                <div className="flex items-center gap-2 mt-[10px]"><span className="font-display font-extrabold text-[15px]">{num(m.rating)}</span><span className="text-[12.5px] text-muted">{m.rank ? `#${m.rank} · ` : ''}{m.matches} trận</span></div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* STORY */}
      <section id="gioi-thieu" className="max-w-[1280px] mx-auto mt-[clamp(48px,7vw,88px)] px-[clamp(16px,4vw,40px)]">
        <div className="card rounded-[22px] p-[clamp(24px,4vw,44px)] grid gap-[clamp(24px,4vw,44px)] items-center grid-cols-[repeat(auto-fit,minmax(280px,1fr))]">
          <div>
            <div className="eyebrow">Câu chuyện Laca</div>
            <h2 className="text-[clamp(24px,3vw,34px)] font-extrabold tracking-[-1px] leading-tight mb-[14px]">Bắt đầu từ 6 người và một sân thuê tối thứ sáu</h2>
            <p className="mb-[14px] text-[15.5px] leading-relaxed text-muted-2">Năm 2023, vài người bạn rủ nhau ra sân sau giờ làm. Ba năm sau, Laca Team có 86 thành viên, lịch tập bốn buổi mỗi tuần, hệ thống rating riêng và một giải đấu thường niên.</p>
            <p className="m-0 text-[15.5px] leading-relaxed text-muted-2">Chúng tôi giữ một nguyên tắc: ai cũng có sân để chơi, và ai cũng biết mình đang tiến bộ tới đâu.</p>
            <div className="flex flex-wrap gap-[10px] mt-[22px]">
              {['Ghép sân theo trình độ', 'Rating minh bạch', 'Không phân biệt trình độ'].map((t) => (
                <span key={t} className="px-[14px] py-2 rounded-full bg-pink-soft text-pink-deep text-[13.5px] font-semibold">{t}</span>
              ))}
            </div>
          </div>
          <div id="album" className="grid grid-cols-2 grid-rows-[120px_120px] gap-3">
            <div className="row-span-2 rounded-[14px] overflow-hidden bg-paper-4"><ImagePlaceholder src="/club-court.jpg" alt="Sân pickleball" /></div>
            <div className="rounded-[14px] overflow-hidden bg-paper-4"><ImagePlaceholder src="/club-paddles.jpg" alt="Vợt pickleball" /></div>
            <div className="rounded-[14px] overflow-hidden bg-paper-4"><ImagePlaceholder src="/club-members.jpg" alt="Thành viên câu lạc bộ" /></div>
          </div>
        </div>
      </section>

      <JoinSection />
    </>
  );
}

function JoinSection() {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setErr(null);
    try {
      await sendJoinRequest({ fullName: String(f.get('fullName')), phone: String(f.get('phone')), level: String(f.get('level')), note: String(f.get('note') || '') });
      setSent(true);
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }

  return (
    <section id="tham-gia" className="max-w-[1280px] mx-auto mt-[clamp(48px,7vw,88px)] px-[clamp(16px,4vw,40px)]">
      <div className="relative overflow-hidden bg-ink rounded-[22px] p-[clamp(28px,5vw,56px)] text-center">
        <div className="absolute inset-0 pointer-events-none" style={{ background: 'repeating-linear-gradient(135deg,rgba(255,255,255,0.06) 0 2px,transparent 2px 90px)' }} />
        <div className="relative max-w-[640px] mx-auto">
          <h2 className="text-[clamp(28px,4vw,44px)] font-black tracking-[-1.5px] text-white uppercase leading-[1.05]">Ra sân cùng Laca Team</h2>
          <p className="mt-4 mb-7 text-[16.5px] leading-relaxed text-[#F7CADA]">Điền form quan tâm, ban điều hành sẽ liên hệ và xếp bạn vào buổi tập thử phù hợp trình độ. Không cần kinh nghiệm, chỉ cần đúng giờ.</p>
          {sent ? (
            <div className="bg-white rounded-2xl p-5 text-win font-bold">Đã gửi! Ban điều hành sẽ liên hệ bạn sớm.</div>
          ) : open ? (
            <form onSubmit={onSubmit} className="bg-white rounded-2xl p-5 text-left grid gap-3">
              <label className="text-[13.5px] font-semibold">Họ tên<input name="fullName" required className="input mt-1" /></label>
              <label className="text-[13.5px] font-semibold">Số điện thoại / Zalo<input name="phone" required inputMode="tel" className="input mt-1" /></label>
              <label className="text-[13.5px] font-semibold">Trình độ hiện tại
                <select name="level" className="input mt-1"><option>Chưa chơi bao giờ</option><option>Mới bắt đầu</option><option>Phong trào</option><option>Trung cấp</option><option>Nâng cao</option></select>
              </label>
              <label className="text-[13.5px] font-semibold">Ghi chú<textarea name="note" rows={2} className="input mt-1 py-3" /></label>
              {err && <div className="text-danger text-sm font-semibold">{err}</div>}
              <button disabled={busy} className="btn-primary">{busy ? 'Đang gửi…' : 'Gửi đăng ký'}</button>
            </form>
          ) : (
            <div className="flex flex-wrap gap-3 justify-center">
              <button type="button" onClick={() => setOpen(true)} className="btn-primary text-base px-[26px] min-h-[52px] shadow-btn-lg">Xin gia nhập CLB</button>
              <a href="#" className="btn text-base px-[26px] min-h-[52px] bg-transparent text-white border-[1.5px] border-white/40 hover:border-pink-light hover:text-pink-light">Liên hệ ban điều hành</a>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
