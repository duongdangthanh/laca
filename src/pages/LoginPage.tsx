import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { isMock, listUnclaimedMembers } from '@/lib/api';
import { useAsync } from '@/lib/useAsync';
import { ME_ID, members } from '@/data/mock';
import { Loading } from '@/components/ui';

export default function LoginPage({ register = false }: { register?: boolean }) {
  const { me, loading, error, refreshProfile, signIn, signUp, signInDemo } = useAuth();
  const location = useLocation();
  const requested = (location.state as { from?: string } | null)?.from;
  const from = requested && /^\/app(?:[/?#]|$)/.test(requested) ? requested : '/app';
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [demoId, setDemoId] = useState(ME_ID);
  const [selected, setSelected] = useState('');
  const roster = useAsync(() => register && !isMock ? listUnclaimedMembers() : Promise.resolve([]), [register]);
  const isNewMember = selected === 'new';
  const validSelection = isNewMember || roster.data?.some((member) => member.id === selected);

  if (loading) return <Loading />;
  if (me) return <Navigate to={from} replace />;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const phone = String(fields.get('phone') ?? '');
    const password = String(fields.get('password') ?? '');
    const fullName = String(fields.get('fullName') ?? '').trim();
    if (register && (!validSelection || (isNewMember && !fullName))) return;
    setBusy(true);
    setErr(null);
    try {
      if (register) {
        await signUp(isNewMember ? { phone, password, fullName } : { phone, password, memberId: selected });
      } else {
        await signIn(phone, password);
      }
    } catch (cause) {
      setErr((cause as Error).message);
      if (register && !isNewMember) void roster.reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-[440px] mx-auto px-4 py-12">
      <h1 className="text-[28px] font-extrabold tracking-[-0.8px] mb-2">{register ? 'Đăng ký thành viên' : 'Đăng nhập thành viên'}</h1>
      {error ? (
        <div className="card p-5 grid gap-3">
          <p role="alert">{error}</p>
          <button type="button" onClick={refreshProfile} className="btn-primary">Thử lại</button>
        </div>
      ) : isMock ? (
        <div className="card p-5 grid gap-3">
          <p className="text-muted-2 text-sm">Hãy chọn một thành viên mẫu để thử ứng dụng.</p>
          <label className="text-sm font-semibold">Thành viên demo
            <select className="input mt-1" value={demoId} onChange={(e) => setDemoId(e.target.value)}>
              {members.map((member) => <option key={member.id} value={member.id}>{member.fullName}</option>)}
            </select>
          </label>
          <button type="button" className="btn-primary" onClick={() => signInDemo(demoId)}>Đăng nhập demo</button>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="card p-5 grid gap-3">
          {register && (
            <>
              <label className="text-sm font-semibold">Tôi là
                <select value={selected} onChange={(event) => { setSelected(event.target.value); setErr(null); }}
                  disabled={busy || roster.loading} required className="input mt-1">
                  <option value="">{roster.loading ? 'Đang tải danh sách…' : 'Chọn tên của bạn'}</option>
                  {roster.data?.map((member) => (
                    <option key={member.id} value={member.id}>{member.fullName}</option>
                  ))}
                  <option value="new">Chưa được tạo</option>
                </select>
              </label>
              <p className="text-muted-2 text-sm">Chọn tên có sẵn để giữ điểm và lịch sử trận của bạn.</p>
              {roster.error && (
                <p className="text-danger text-sm" role="alert">Chưa tải được danh sách.{' '}
                  <button type="button" className="font-semibold underline" onClick={roster.reload}>Tải lại</button>
                </p>
              )}
              {isNewMember && <label className="text-sm font-semibold">Họ và tên<input name="fullName" autoComplete="name" required maxLength={100} className="input mt-1" /></label>}
            </>
          )}
          <label className="text-sm font-semibold">Số điện thoại<input name="phone" type="tel" required autoComplete="username" maxLength={32} className="input mt-1" /></label>
          <label className="text-sm font-semibold">Mật khẩu<input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} required minLength={register ? 8 : undefined} maxLength={128} className="input mt-1" /></label>
          <button disabled={busy || (register && !validSelection)} className="btn-primary">{busy ? 'Đang xử lý…' : register ? 'Đăng ký' : 'Đăng nhập'}</button>
        </form>
      )}
      {err && <p role="alert" className="text-danger mt-3 text-sm font-semibold">{err}</p>}
      {!isMock && <p className="mt-5 text-sm">{register ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}{' '}
        <Link to={register ? '/dang-nhap' : '/dang-ky'} state={{ from }} className="font-bold text-pink-text">{register ? 'Đăng nhập' : 'Đăng ký'}</Link>
      </p>}
    </div>
  );
}
