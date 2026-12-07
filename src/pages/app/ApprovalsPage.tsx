import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { approveAccount, findApprovedAccount, grantAdmin, listPendingAccounts } from '@/lib/api';
import type { ApprovedAccount } from '@/lib/types';
import { useAsync } from '@/lib/useAsync';
import { ErrorBox, Loading } from '@/components/ui';

export default function ApprovalsPage() {
  const { me } = useAuth();
  const isAdmin = me?.role === 'admin';
  const pending = useAsync(() => isAdmin ? listPendingAccounts() : Promise.resolve([]), [isAdmin]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [message, setMessage] = useState('');
  const [phone, setPhone] = useState('');
  const [candidate, setCandidate] = useState<ApprovedAccount | null>(null);

  async function run(action: string, work: () => Promise<void>) {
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

  function findCandidate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCandidate(null);
    void run('lookup', async () => {
      const account = await findApprovedAccount(phone);
      if (!account) throw new Error('Không tìm thấy tài khoản đã được duyệt với số điện thoại này.');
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

      <section aria-labelledby="pending-accounts" className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 id="pending-accounts" className="text-[19px] font-extrabold">Duyệt tài khoản</h2>
          <button type="button" className="btn-outline" disabled={pending.loading || busy !== null}
            onClick={() => pending.reload()}>Làm mới</button>
        </div>
        {pending.loading ? <Loading /> : pending.error ? <ErrorBox error={pending.error} /> : (
          <div className="card overflow-hidden">
            {!pending.data?.length && <p className="p-5 text-muted">Chưa có tài khoản chờ duyệt.</p>}
            {pending.data?.map((account) => (
              <div key={account.id} className="flex flex-wrap justify-between items-center gap-3 border-b border-line-faint last:border-0 p-4">
                <div>
                  <div className="font-semibold">{account.fullName}</div>
                  <div className="text-sm text-muted">{account.phone} · {new Date(account.createdAt).toLocaleDateString('vi-VN')}</div>
                </div>
                <button type="button" className="btn-primary" aria-label={`Duyệt ${account.fullName}`}
                  disabled={busy !== null} onClick={() => run(account.id, async () => {
                    await approveAccount(account.id);
                    await pending.reload();
                    setMessage(`Đã duyệt tài khoản của ${account.fullName}.`);
                  })}>{busy === account.id ? 'Đang duyệt…' : 'Duyệt'}</button>
              </div>
            ))}
          </div>
        )}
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
