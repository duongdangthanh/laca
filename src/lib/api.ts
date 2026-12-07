import * as mock from '@/data/mock';
import { demoMembers, demoRatingHistory, recordDemoMatch, saveDemoProfile } from './demo';
import type { ApprovedAccount, ClubEvent, Member, NewMatchInput, Notification, PendingAccount, ProfileInput, RatingTx } from './types';

export const isMock = import.meta.env.VITE_DATA_BACKEND !== 'atlas';
export const DEMO_KEY = 'laca-demo';

const delay = <T,>(value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), 120));

async function atlas<T>(resource: string, options: { method?: string; id?: string; input?: unknown } = {}): Promise<T> {
  const query = new URLSearchParams({ resource });
  if (options.id) query.set('id', options.id);
  const result = await fetch(`/api/laca?${query}`, {
    method: options.method ?? 'GET',
    credentials: 'same-origin',
    headers: options.input === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: options.input === undefined ? undefined : JSON.stringify(options.input),
  });
  if (!result.headers.get('Content-Type')?.includes('application/json')) {
    throw new Error('Không tìm thấy máy chủ dữ liệu của Laca.');
  }
  const data = await result.json();
  if (!result.ok) throw new Error(data?.error ?? 'Không thể xử lý yêu cầu.');
  return data as T;
}

export function demoUserId() {
  const id = localStorage.getItem(DEMO_KEY);
  return id === '1' ? mock.ME_ID : id;
}

export async function registerAccount(phone: string, password: string, fullName: string) {
  await atlas('signup', { method: 'POST', input: { phone, password, fullName } });
}

export async function loginAccount(phone: string, password: string) {
  await atlas('login', { method: 'POST', input: { phone, password } });
}

export async function logoutAccount() {
  await atlas('logout', { method: 'POST' });
}

export async function getOwnMember(): Promise<Member | null> {
  if (!isMock) return atlas('me');
  const id = demoUserId();
  return id ? getMember(id) : null;
}

export async function listPendingAccounts(): Promise<PendingAccount[]> {
  return atlas('pending');
}

export async function approveAccount(id: string) {
  await atlas('approve', { method: 'POST', id });
}

export async function findApprovedAccount(phone: string): Promise<ApprovedAccount | null> {
  return atlas('admin-candidate', { method: 'POST', input: { phone } });
}

export async function grantAdmin(id: string) {
  await atlas('grant-admin', { method: 'POST', id });
}

export async function listMembers(): Promise<Member[]> {
  return isMock ? delay(demoMembers()) : atlas('members');
}

export async function getMember(id: string): Promise<Member | null> {
  if (isMock) return delay(demoMembers().find((member) => member.id === id) ?? null);
  return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id) ? atlas('member', { id }) : null;
}

export async function updateProfile(input: ProfileInput): Promise<void> {
  if (!isMock) {
    await atlas('profile', { method: 'PATCH', input });
    return;
  }
  const id = demoUserId();
  if (!id) throw new Error('Bạn cần đăng nhập để cập nhật hồ sơ.');
  saveDemoProfile(id, input);
}

export async function getLeaderboard(): Promise<{ ranked: Member[]; unranked: Member[] }> {
  const all = await listMembers();
  return {
    ranked: all.filter((member) => member.rank != null).sort((a, b) => a.rank! - b.rank!),
    unranked: all.filter((member) => member.rank == null),
  };
}

// Các màn sự kiện tạm ẩn và chỉ dùng dữ liệu thiết kế.
export async function listEvents(): Promise<ClubEvent[]> {
  return delay(mock.events);
}

export async function getEvent(id: string): Promise<ClubEvent | null> {
  return delay(mock.events.find((event) => event.id === id) ?? null);
}

export async function submitMatch(input: NewMatchInput): Promise<string> {
  return isMock ? delay(recordDemoMatch(input)) : atlas('match', { method: 'POST', input });
}

export async function getRatingHistory(id: string): Promise<RatingTx[]> {
  if (isMock) return delay(demoRatingHistory(id, demoUserId()));
  return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id) ? atlas('history', { id }) : [];
}

let mockNoti = mock.notifications.filter((notification) => notification.link === '/app/rating');

export async function listNotifications(): Promise<Notification[]> {
  if (!isMock) return atlas('notifications');
  return delay(demoUserId() === mock.ME_ID ? mockNoti : []);
}

export async function markAllNotificationsRead(): Promise<void> {
  if (!isMock) {
    await atlas('notifications', { method: 'PATCH' });
    return;
  }
  mockNoti = mockNoti.map((notification) => ({ ...notification, read: true }));
}

export async function sendJoinRequest(input: { fullName: string; phone: string; level: string; note?: string }) {
  if (!isMock) await atlas('join', { method: 'POST', input });
  return true;
}
