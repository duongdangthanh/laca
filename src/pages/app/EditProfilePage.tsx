import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { updateProfile } from '@/lib/api';
import type { ProfileInput } from '@/lib/types';

export default function EditProfilePage() {
  const { me, refreshProfile, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!me) return null;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const fullName = String(data.get('fullName')).trim();
    if (!fullName) { setError('Nhập họ và tên.'); return; }
    setSaved(false);
    setError(null);
    setBusy(true);
    try {
      await updateProfile({
        fullName,
        gender: (data.get('gender') || undefined) as ProfileInput['gender'],
        handedness: (data.get('handedness') || undefined) as ProfileInput['handedness'],
        bio: String(data.get('bio')).trim() || undefined,
        ratingPublic: data.has('ratingPublic'),
      });
      await refreshProfile();
      setSaved(true);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container-app max-w-[680px] py-8">
      <h1 className="text-[26px] font-extrabold mb-4">Thông tin cá nhân</h1>
      <form onSubmit={save} onChange={() => { setSaved(false); setError(null); }} className="card p-5 grid gap-4">
        <label className="font-semibold text-sm">Họ và tên
          <input name="fullName" required maxLength={100} autoComplete="name" defaultValue={me.fullName} className="input mt-1" />
        </label>
        <label className="font-semibold text-sm">Giới tính
          <select name="gender" defaultValue={me.gender ?? ''} className="input mt-1">
            <option value="">Chưa chọn</option><option value="nam">Nam</option><option value="nu">Nữ</option>
          </select>
        </label>
        <label className="font-semibold text-sm">Tay thuận
          <select name="handedness" defaultValue={me.handedness ?? ''} className="input mt-1">
            <option value="">Chưa chọn</option><option value="Tay phải">Tay phải</option><option value="Tay trái">Tay trái</option>
          </select>
        </label>
        <label className="font-semibold text-sm">Giới thiệu
          <textarea name="bio" rows={4} maxLength={500} defaultValue={me.bio} className="input mt-1 py-2" />
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="ratingPublic" defaultChecked={me.ratingPublic} className="mt-1" />
          <span><strong>Công khai lịch sử rating</strong><br />Điểm hiện tại và thứ hạng vẫn hiển thị trên bảng xếp hạng.</span>
        </label>
        {error && <p role="alert" className="text-danger text-sm">{error}</p>}
        {saved && <p role="status" className="text-win text-sm">Đã lưu thông tin cá nhân.</p>}
        <div className="flex flex-wrap gap-2">
          <button disabled={busy} className="btn-primary">{busy ? 'Đang lưu…' : 'Lưu thay đổi'}</button>
          <Link to={`/thanh-vien/${me.id}`} className="btn-outline">Xem hồ sơ công khai</Link>
        </div>
      </form>
      {me.role === 'admin' && <Link to="/app/quan-ly-tai-khoan" className="btn-outline mt-4 mr-2">Quản lý tài khoản</Link>}
      <button type="button" className="btn-outline mt-4"
        onClick={() => signOut().catch((cause: Error) => setError(cause.message))}>Đăng xuất</button>
    </div>
  );
}
