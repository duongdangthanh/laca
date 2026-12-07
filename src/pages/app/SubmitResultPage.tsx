import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { useAsync } from '@/lib/useAsync';
import { listMembers, submitMatch } from '@/lib/api';
import { FORMATS, TEAM_SIZE, type MatchFormat, type MatchGame } from '@/lib/types';
import { gameWins, levelOf, num } from '@/lib/format';
import { Chip, ErrorBox, Loading, cx } from '@/components/ui';

const STEP_NAMES = ['Thể thức', 'Đội hình', 'Điểm số', 'Kiểm tra'];
type P = { id: string; fullName: string };
const DEFAULT_GAMES: MatchGame[] = [{ a: 0, b: 0 }];
const MAX_SCORE = 2_147_483_647;

function localDateTime() {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export default function SubmitResultPage({ memberLayout = false }: { memberLayout?: boolean }) {
  const { me, refreshProfile } = useAuth();
  const members = useAsync(listMembers);
  const [step, setStep] = useState(1);
  const [playedAt, setPlayedAt] = useState(localDateTime);
  const [matchId, setMatchId] = useState(() => crypto.randomUUID());
  const [format, setFormat] = useState<MatchFormat>('Đánh đơn');
  const [teamA, setTeamA] = useState<P[]>([]);
  const [teamB, setTeamB] = useState<P[]>([]);
  const [games, setGames] = useState<MatchGame[]>(DEFAULT_GAMES);
  const [query, setQuery] = useState('');
  const [showBlock, setShowBlock] = useState(false);
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const taken = new Set([...teamA, ...teamB].map((p) => p.id));
  const q = query.trim().toLowerCase();
  const pick = (members.data ?? []).filter((m) => !taken.has(m.id) && (!q || m.fullName.toLowerCase().includes(q)));
  const wins = gameWins(games);

  const size = TEAM_SIZE[format];
  const validDate = Number.isFinite(new Date(playedAt).getTime()) && playedAt <= localDateTime();
  let blocker: string | null = null;
  if (step === 1 && !validDate) blocker = 'Chọn thời điểm đã thi đấu.';
  if (step === 2 && (teamA.length !== size || teamB.length !== size)) blocker = `Mỗi đội cần đúng ${size} người.`;
  if (step === 3) {
    if (!games.length) blocker = 'Cần ít nhất một game.';
    else if (games.some((g) => [g.a, g.b].some((score) => !Number.isInteger(score) || score < 0 || score > MAX_SCORE))) {
      blocker = 'Nhập điểm nguyên hợp lệ cho cả hai đội.';
    } else if (games.some((g) => g.a === g.b)) blocker = 'Mỗi game cần có một đội thắng.';
    else if (wins.a === wins.b) blocker = 'Số game thắng đang hòa. Cần có một đội thắng trận.';
  }

  function changeScore(i: number, side: 'a' | 'b', value: number) {
    setGames((current) => current.map((game, index) => index === i ? { ...game, [side]: value } : game));
  }

  function selectFormat(nextFormat: MatchFormat) {
    setFormat(nextFormat);
    setTeamA((team) => team.slice(0, TEAM_SIZE[nextFormat]));
    setTeamB((team) => team.slice(0, TEAM_SIZE[nextFormat]));
  }

  function reset() {
    setSubmitted(false);
    setStep(1);
    setMatchId(crypto.randomUUID());
    setPlayedAt(localDateTime());
    setTeamA([]);
    setTeamB([]);
    setGames(DEFAULT_GAMES);
    setQuery('');
    setErr(null);
  }

  async function next() {
    if (blocker) { setShowBlock(true); return; }
    setShowBlock(false);
    if (step < STEP_NAMES.length) { setStep(step + 1); return; }
    setBusy(true); setErr(null);
    try {
      await submitMatch({ id: matchId, playedAt: new Date(playedAt).toISOString(), format, teamA: teamA.map((p) => p.id), teamB: teamB.map((p) => p.id), games });
      setSubmitted(true);
      if (me) void refreshProfile();
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }

  if (submitted) {
    return (
      <div className="max-w-[760px] mx-auto px-[clamp(14px,3vw,28px)] py-[clamp(16px,3vw,28px)]">
        <div className="card rounded-[18px] px-6 py-8 text-center">
          <div className="w-14 h-14 rounded-full bg-win-bg text-win flex items-center justify-center text-[26px] mx-auto mb-[14px]">✓</div>
          <h1 className="text-[22px] font-extrabold mb-2">Đã ghi nhận kết quả</h1>
          <p className="mx-auto mb-[18px] text-[14.5px] text-muted-2 max-w-[44ch]">Đã tính rating cho tất cả người chơi theo tỷ số của trận.</p>
          <div className="flex flex-wrap gap-[10px] justify-center">
            <button type="button" onClick={reset} className="btn-primary">Nhập trận khác</button>
            <Link to="/bang-xep-hang" className="btn-outline">Xem bảng xếp hạng</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="max-w-[760px] mx-auto px-[clamp(14px,3vw,28px)] pt-[clamp(16px,3vw,28px)] pb-8">
        <div className="flex items-center justify-between gap-3 mb-[6px]">
          <h1 className="text-[clamp(20px,2.6vw,26px)] font-extrabold tracking-[-0.8px]">Nhập kết quả trận social</h1>
          <span className="text-[13px] text-muted font-semibold flex-none">Bước {step}/{STEP_NAMES.length} · {STEP_NAMES[step - 1]}</span>
        </div>
        <div className="flex gap-[6px] mt-[14px] mb-5" aria-hidden="true">
          {STEP_NAMES.map((name, i) => <div key={name} className={cx('flex-1 h-[6px] rounded-full', i < step ? 'bg-pink' : 'bg-line')} />)}
        </div>

        {step === 1 && (
          <>
            <h2 className="text-[17px] font-extrabold mb-3">Thể thức thi đấu</h2>
            <div className="flex flex-wrap gap-[10px]">{FORMATS.map((f) => <Chip key={f} active={format === f} onClick={() => selectFormat(f)}>{f}</Chip>)}</div>
            <p className="mt-3 text-sm text-muted">Mỗi đội {size} người.</p>
            <label className="block mt-4 text-sm font-semibold">Thời điểm thi đấu
              <input type="datetime-local" required max={localDateTime()} value={playedAt} onChange={(e) => setPlayedAt(e.target.value)} className="input mt-1" />
            </label>
          </>
        )}

        {step === 2 && (
          <>
            <h2 className="text-[17px] font-extrabold mb-1">Thành viên hai đội</h2>
            <p className="mb-[14px] text-sm text-muted">Chọn người chơi cho cả hai đội. Mỗi người chỉ có thể thuộc một đội.</p>
            <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(240px,1fr))]">
              <TeamBox label="ĐỘI A" dark list={teamA} onRemove={(id) => setTeamA((t) => t.filter((p) => p.id !== id))} empty="Chưa có thành viên" />
              <TeamBox label="ĐỘI B" list={teamB} onRemove={(id) => setTeamB((t) => t.filter((p) => p.id !== id))} empty="Chọn đối thủ từ danh sách dưới" />
            </div>
            <div className="mt-4">
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm thành viên theo tên…" aria-label="Tìm thành viên" className="input" />
              <div className="mt-[10px] card rounded-[14px] overflow-hidden">
                {members.loading && <Loading />}
                {members.error && <ErrorBox error={members.error} />}
                {pick.map((m) => (
                  <div key={m.id} className="flex items-center gap-3 px-3 py-[10px] border-b border-line-faint">
                    <div className="w-9 h-9 rounded-full bg-paper-4 flex-none" aria-hidden="true" />
                    <div className="flex-1 min-w-0"><div className="font-semibold text-[14.5px] truncate">{m.fullName}</div><div className="text-[12.5px] text-muted">{levelOf(m.rating)} · {num(m.rating)}</div></div>
                    <div className="flex gap-[6px] flex-none">
                      <button type="button" aria-label={`Thêm ${m.fullName} vào Đội A`} disabled={teamA.length >= size} onClick={() => setTeamA((t) => [...t, m])} className="w-11 h-11 disabled:opacity-40 rounded-[10px] border-[1.5px] border-ink bg-white text-ink font-extrabold">A</button>
                      <button type="button" aria-label={`Thêm ${m.fullName} vào Đội B`} disabled={teamB.length >= size} onClick={() => setTeamB((t) => [...t, m])} className="w-11 h-11 disabled:opacity-40 rounded-[10px] border-[1.5px] border-line-strong bg-white text-muted-6 font-extrabold">B</button>
                    </div>
                  </div>
                ))}
                {!members.loading && !members.error && !pick.length && (
                  <div className="px-4 py-[26px] text-center text-sm text-muted">
                    {members.data?.length ? 'Không còn thành viên phù hợp để chọn.' : 'Thành viên sẽ xuất hiện sau khi admin duyệt tài khoản.'}
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h2 className="text-[17px] font-extrabold mb-1">Điểm từng game</h2>
            <p className="mb-[14px] text-sm text-muted">Nhập điểm cuối mỗi game. Game phải có một bên thắng, không được hoà.</p>
            <div className="flex flex-col gap-[10px]">
              {games.map((g, i) => {
                const tie = g.a === g.b;
                return (
                  <div key={i} className={cx('bg-white border-[1.5px] rounded-[14px] p-[14px]', tie ? 'border-danger-border' : 'border-line')}>
                    <div className="flex items-center justify-between mb-[10px]">
                      <span className="font-display font-extrabold text-[13.5px] tracking-[0.5px]">GAME {i + 1}</span>
                      <button type="button" onClick={() => setGames((gs) => gs.filter((_, k) => k !== i))} className="bg-transparent border-0 text-danger text-[13px] font-semibold cursor-pointer min-h-8">Xóa game</button>
                    </div>
                    <div className="flex items-center gap-[10px]">
                      <ScoreInput label="Đội A" v={g.a} other={g.b} onChange={(value) => changeScore(i, 'a', value)} />
                      <ScoreInput label="Đội B" v={g.b} other={g.a} onChange={(value) => changeScore(i, 'b', value)} />
                    </div>
                    {tie && <div className="mt-[10px] text-[13px] text-danger font-semibold">Hai đội không thể cùng điểm trong một game.</div>}
                  </div>
                );
              })}
            </div>
            <button type="button" onClick={() => setGames((gs) => [...gs, { a: 0, b: 0 }])} className="mt-3 w-full p-[14px] rounded-xl border-[1.5px] border-dashed border-line-strong bg-white font-bold text-[14.5px] min-h-[50px] hover:border-pink hover:text-pink-text">+ Thêm game</button>
          </>
        )}

        {step === 4 && (
          <>
            <h2 className="text-[17px] font-extrabold mb-[14px]">Kiểm tra lại</h2>
            <div className="bg-ink text-white rounded-2xl p-[18px]">
              <div className="flex justify-between text-[12.5px] text-muted-5 mb-[14px]">
                <span>{format}</span>
                <span>{new Date(playedAt).toLocaleString('vi-VN')}</span>
              </div>
              <ReviewRow win={wins.a > wins.b} names={teamA.map((p) => p.fullName).join(' & ')} scores={games.map((g) => g.a)} />
              <ReviewRow win={wins.b > wins.a} names={teamB.map((p) => p.fullName).join(' & ')} scores={games.map((g) => g.b)} muted />
              <div className="mt-[14px] pt-3 border-t border-white/10 text-[13px] text-pink-pale font-semibold">
                {wins.a > wins.b ? `Đội A thắng ${wins.a}–${wins.b}` : `Đội B thắng ${wins.b}–${wins.a}`} · Rating sẽ cập nhật khi ghi nhận trận
              </div>
            </div>
            <div className="mt-[14px] bg-warn-bg border border-warn-border rounded-xl p-[14px] text-[13.5px] text-warn-text leading-[1.55]">Kiểm tra thời điểm, đội hình và tỷ số trước khi gửi. Rating được tính ngay dựa trên tỷ lệ điểm của cả trận.</div>
            {err && <div role="alert" className="mt-3 text-danger text-sm font-semibold">{err}</div>}
          </>
        )}
      </div>

      <div className={cx("sticky bg-white/95 backdrop-blur border-t border-line px-[clamp(14px,3vw,28px)] py-3", memberLayout ? "bottom-[72px] md:bottom-0" : "bottom-0")}>
        <div className="max-w-[760px] mx-auto flex items-center gap-[10px]">
          <button type="button" onClick={() => { setStep(Math.max(1, step - 1)); setShowBlock(false); }} disabled={step === 1 || busy}
            className="btn-outline min-h-[52px] disabled:opacity-45">Quay lại</button>
          <button type="button" onClick={next} disabled={busy}
            className={cx('flex-1 btn min-h-[52px] text-[15.5px]', blocker ? 'bg-line-soft text-muted-4' : 'bg-pink text-white shadow-btn-lg')}>
            {busy ? 'Đang gửi…' : step === STEP_NAMES.length ? 'Ghi nhận kết quả' : 'Tiếp tục'}
          </button>
        </div>
        {blocker && showBlock && <div role="alert" className="max-w-[760px] mx-auto mt-2 text-[13px] text-danger font-semibold">{blocker}</div>}
      </div>
    </>
  );
}

function TeamBox({ label, list, onRemove, empty, dark }: { label: string; list: P[]; onRemove: (id: string) => void; empty: string; dark?: boolean }) {
  return (
    <div className={cx('bg-white rounded-[14px] p-[14px] border-[1.5px]', dark ? 'border-ink' : 'border-line')}>
      <div className="flex items-center justify-between mb-[10px]">
        <span className="font-display font-black text-sm tracking-[0.6px]">{label}</span>
        <span className="text-[12.5px] text-muted font-semibold">{list.length} thành viên</span>
      </div>
      <div className="flex flex-col gap-2">
        {list.map((p) => (
          <div key={p.id} className="flex items-center gap-[10px] px-[10px] py-[9px] bg-paper-2 rounded-[10px]">
            <div className="w-8 h-8 rounded-full bg-[#E4DFE1] flex-none" aria-hidden="true" />
            <span className="flex-1 min-w-0 font-semibold text-sm truncate">{p.fullName}</span>
            <button type="button" aria-label={`Bỏ ${p.fullName}`} onClick={() => onRemove(p.id)} className="w-[30px] h-[30px] rounded-lg border-0 bg-line-soft text-muted-3 flex-none">✕</button>
          </div>
        ))}
        {!list.length && <div className="p-[14px] border border-dashed border-line-strong rounded-[10px] text-[13.5px] text-muted text-center">{empty}</div>}
      </div>
    </div>
  );
}

function ScoreInput({ label, v, other, onChange }: { label: string; v: number; other: number; onChange: (value: number) => void }) {
  const color = v === other ? 'border-danger-border' : 'border-line-strong';
  return (
    <label className="flex-1 min-w-0 text-[12.5px] text-muted font-semibold">
      {label}
      <input type="number" inputMode="numeric" min={0} max={MAX_SCORE} step={1} value={Number.isNaN(v) ? '' : v}
        onFocus={(event) => event.currentTarget.select()} onChange={(event) => onChange(event.target.valueAsNumber)}
        className={cx('input mt-[6px] h-12 text-center font-display font-black text-[22px] text-ink', color)} />
    </label>
  );
}

function ReviewRow({ win, names, scores, muted }: { win: boolean; names: string; scores: number[]; muted?: boolean }) {
  return (
    <div className="flex items-center gap-3 py-3 border-t border-white/10">
      <span className={cx('w-[26px] h-[26px] rounded-[7px] font-display font-black text-xs flex items-center justify-center flex-none', win ? 'bg-pink text-white' : 'bg-white/15 text-[#DEDFE2]')}>{win ? 'T' : 'B'}</span>
      <div className={cx('flex-1 min-w-0 font-bold text-[15px]', muted && 'text-[#DEDFE2]')}>{names || 'Chưa có thành viên'}</div>
      <div className={cx('font-display font-black text-[19px] tracking-[1px] flex gap-2', muted && 'text-muted-5')}>{scores.map((s, i) => <span key={i}>{s}</span>)}</div>
    </div>
  );
}
