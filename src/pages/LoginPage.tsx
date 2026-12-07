import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { isMock } from '@/lib/api';
import { ME_ID, members } from '@/data/mock';
import { Loading } from '@/components/ui';

export default function LoginPage({ register = false }: { register?: boolean }) {
  const { me, loading, error, refreshProfile, signIn, signUp, signInDemo } = useAuth();
  const location = useLocation();
  const requested = (location.state as { from?: string } | null)?.from;
  const from = requested && /^\/app(?:[/?#]|$)/.test(requested) ? requested : '/app';
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [demoId, setDemoId] = useState(ME_ID);

  if (loading) return <Loading />;
  if (me) return <Navigate to={from} replace />;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const phone = String(fields.get('phone') ?? '');
    const password = String(fields.get('password') ?? '');
    const fullName = String(fields.get('fullName') ?? '').trim();
    if (register && !fullName) { setErr('Nhập họ và tên.'); return; }
    setBusy(true);
    setErr(null);
    try {
      if (register) {
        await signUp(phone, password, fullName);
        setSent(true);
      } else {
        await signIn(phone, password);
      }
    } catch (cause) {
      setErr((cause as Error).message);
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
      ) : sent ? (
        <div className="card p-5 grid gap-3">
          <p role="status">Đã đăng ký. Bạn có thể đăng nhập sau khi admin duyệt tài khoản.</p>
          <Link to="/dang-nhap" state={{ from }} className="btn-primary">Về trang đăng nhập</Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="card p-5 grid gap-3">
          {register && <p className="text-muted-2 text-sm">Admin sẽ duyệt trước khi bạn có thể đăng nhập. Mật khẩu cần ít nhất 8 ký tự.</p>}
          {register && <label className="text-sm font-semibold">Họ và tên<input name="fullName" autoComplete="name" required maxLength={100} className="input mt-1" /></label>}
          <label className="text-sm font-semibold">Số điện thoại<input name="phone" type="tel" required autoComplete="username" maxLength={32} className="input mt-1" /></label>
          <label className="text-sm font-semibold">Mật khẩu<input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} required minLength={register ? 8 : undefined} maxLength={128} className="input mt-1" /></label>
          <button disabled={busy} className="btn-primary">{busy ? 'Đang xử lý…' : register ? 'Đăng ký' : 'Đăng nhập'}</button>
        </form>
      )}
      {err && <p role="alert" className="text-danger mt-3 text-sm font-semibold">{err}</p>}
      {!isMock && !sent && <p className="mt-5 text-sm">{register ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}{' '}
        <Link to={register ? '/dang-nhap' : '/dang-ky'} state={{ from }} className="font-bold text-pink-text">{register ? 'Đăng nhập' : 'Đăng ký'}</Link>
      </p>}
    </div>
  );
}
