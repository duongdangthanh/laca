import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { createMember, findAdminCandidate, grantAdmin } from '@/lib/api';
import type { AdminCandidate } from '@/lib/types';
import { ErrorBox } from '@/components/ui';

export default function AccountManagementPage() {
  const { me } = useAuth();
  const isAdmin = me?.role === 'admin';
  const [busy, setBusy] = useState<'create' | 'lookup' | 'grant' | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [message, setMessage] = useState('');
  const [phone, setPhone] = useState('');
  const [candidate, setCandidate] = useState<AdminCandidate | null>(null);

  async function run(action: NonNullable<typeof busy>, work: () => Promise<void>) {
    setBusy(action);
    setError(null);
    setMessage('');
    try {
      await work();
    } catch (cause) {
      setError(cause as Error);
    } finally {
      setBusy(null);
    }
  }

  function addMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fullName = String(new FormData(form).get('fullName') ?? '');
    void run('create', async () => {
      const member = await createMember(fullName);
      form.reset();
      setMessage(`Đã tạo thành viên ${member.fullName}.`);
    });
  }

  function findCandidate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCandidate(null);
    void run('lookup', async () => {
      const account = await findAdminCandidate(phone);
      if (!account) throw new Error('Không tìm thấy tài khoản với số điện thoại này.');
      setCandidate(account);
    });
  }

  if (!isAdmin) return (
    <div className="container-app py-8">
      <p className="mb-4">Màn quản lý tài khoản dành cho Admin.</p>
      <Link to="/app" className="btn-outline">Về tổng quan</Link>
    </div>
  );

  return (
    <div className="container-app max-w-[760px] py-8">
      <h1 className="text-[26px] font-extrabold mb-4">Quản lý tài khoản</h1>
      {message && <p role="status" className="text-win mb-4">{message}</p>}
      {error && <div role="alert"><ErrorBox error={error} /></div>}

      <section aria-labelledby="create-member" className="mb-6">
        <h2 id="create-member" className="text-[19px] font-extrabold mb-3">Tạo thành viên</h2>
        <div className="card p-4">
          <p className="text-sm text-muted-2 mb-3">Thành viên có thể được ghi kết quả ngay. Khi đăng ký, họ chọn tên này để liên kết tài khoản.</p>
          <form onSubmit={addMember} className="flex flex-wrap items-end gap-3">
            <label className="flex-1 min-w-[160px] text-sm font-semibold">Họ và tên
              <input name="fullName" className="input mt-1" required maxLength={100} disabled={busy !== null} />
            </label>
            <button className="btn-primary" disabled={busy !== null}>
              {busy === 'create' ? 'Đang tạo…' : 'Tạo thành viên'}
            </button>
          </form>
        </div>
      </section>

      <section aria-labelledby="grant-admin">
        <h2 id="grant-admin" className="text-[19px] font-extrabold mb-3">Cấp quyền Admin</h2>
        <div className="card p-4">
          <form onSubmit={findCandidate} className="flex flex-wrap items-end gap-3">
            <label className="flex-1 min-w-[160px] text-sm font-semibold">Số điện thoại thành viên
              <input type="tel" required maxLength={32} value={phone} className="input mt-1"
                disabled={busy !== null} onChange={(event) => {
                  setPhone(event.target.value);
                  setCandidate(null);
                  setError(null);
                  setMessage('');
                }} />
            </label>
            <button type="submit" className="btn-outline" disabled={busy !== null}>{busy === 'lookup' ? 'Đang tìm…' : 'Tìm thành viên'}</button>
          </form>

          {candidate && (
            <div className="mt-4 pt-4 border-t border-line-faint flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-semibold">{candidate.fullName}</div>
                <div className="text-sm text-muted">{candidate.phone}{candidate.role === 'admin' && ' · Admin'}</div>
              </div>
              {candidate.role === 'member' && (
                <button type="button" className="btn-primary" disabled={busy !== null}
                  aria-label={`Cấp quyền Admin cho ${candidate.fullName}`}
                  onClick={() => run('grant', async () => {
                    await grantAdmin(candidate.id);
                    setCandidate({ ...candidate, role: 'admin' });
                    setMessage(`Đã cấp quyền Admin cho ${candidate.fullName}.`);
                  })}>{busy === 'grant' ? 'Đang cấp quyền…' : 'Cấp quyền Admin'}</button>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
