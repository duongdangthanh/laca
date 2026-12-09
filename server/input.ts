import { gameWins } from '../src/lib/format';
import { TEAM_SIZE, type MatchFormat, type NewMatchInput, type ProfileInput, type RegistrationInput } from '../src/lib/types';

export class RequestError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
}

function object(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new RequestError(400, 'Dữ liệu gửi lên không hợp lệ.');
  }
  return value as Record<string, unknown>;
}

export async function readJson(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new RequestError(400, 'Thiếu dữ liệu gửi lên.');
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 128 * 1024) {
        await reader.cancel();
        throw new RequestError(413, 'Dữ liệu gửi lên quá lớn.');
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } finally {
    reader.releaseLock();
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new RequestError(400, 'Dữ liệu gửi lên không hợp lệ.');
  }
}

export function parseMatch(value: unknown): NewMatchInput {
  const { id, playedAt, format, teamA, teamB, games } = object(value);
  const date = typeof playedAt === 'string' ? Date.parse(playedAt) : NaN;
  if (!isUuid(id) || !Number.isFinite(date) || date > Date.now()) {
    throw new RequestError(400, 'Mã trận hoặc thời điểm thi đấu không hợp lệ.');
  }
  if (typeof format !== 'string' || !Object.prototype.hasOwnProperty.call(TEAM_SIZE, format)) {
    throw new RequestError(400, 'Thể thức thi đấu không hợp lệ.');
  }
  const matchFormat = format as MatchFormat;
  function parseTeam(team: unknown): string[] {
    if (!Array.isArray(team) || team.length !== TEAM_SIZE[matchFormat] || !team.every(isUuid)) {
      throw new RequestError(400, `Mỗi đội cần đúng ${TEAM_SIZE[matchFormat]} người chơi hợp lệ.`);
    }
    return team.map((id: string) => id.toLowerCase()).sort();
  }
  const first = parseTeam(teamA);
  const second = parseTeam(teamB);
  if (new Set([...first, ...second]).size !== first.length + second.length) {
    throw new RequestError(400, 'Mỗi người chỉ có thể xuất hiện một lần trong trận.');
  }
  if (!Array.isArray(games) || !games.length) {
    throw new RequestError(400, 'Trận cần ít nhất một game.');
  }
  const score = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 2_147_483_647;
  const scores = games.map((item) => {
    const { a, b } = object(item);
    if (!score(a) || !score(b) || a === b) throw new RequestError(400, 'Mỗi game cần hai điểm nguyên hợp lệ và một đội thắng.');
    return { a, b };
  });
  const wins = gameWins(scores);
  if (wins.a === wins.b) throw new RequestError(400, 'Số game thắng đang hòa. Cần có một đội thắng trận.');
  return { id: id.toLowerCase(), playedAt: new Date(date).toISOString(), format: matchFormat, teamA: first, teamB: second, games: scores };
}

function text(value: unknown, label: string, max: number, required = false): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if ((value !== undefined && typeof value !== 'string') || trimmed.length > max || (required && !trimmed)) {
    throw new RequestError(400, `${label} không hợp lệ.`);
  }
  return trimmed;
}

export function parseProfile(value: unknown): ProfileInput {
  const row = object(value);
  const { gender, handedness, ratingPublic } = row;
  if (gender !== undefined && gender !== 'nam' && gender !== 'nu') throw new RequestError(400, 'Giới tính không hợp lệ.');
  if (handedness !== undefined && handedness !== 'Tay phải' && handedness !== 'Tay trái') throw new RequestError(400, 'Tay thuận không hợp lệ.');
  if (typeof ratingPublic !== 'boolean') throw new RequestError(400, 'Cài đặt công khai lịch sử không hợp lệ.');
  return {
    fullName: text(row.fullName, 'Họ và tên', 100, true),
    bio: text(row.bio, 'Giới thiệu', 500) || undefined,
    gender,
    handedness,
    ratingPublic,
  };
}

export function normalizePhone(value: unknown): string {
  let phone = typeof value === 'string' ? value.trim().replace(/[\s().-]/g, '') : '';
  if (/^0[0-9]{9}$/.test(phone)) phone = '+84' + phone.slice(1);
  if (/^84[0-9]{9}$/.test(phone)) phone = '+' + phone;
  if (!/^\+[1-9][0-9]{7,14}$/.test(phone)) {
    throw new RequestError(400, 'Nhập số điện thoại trong nước hoặc số có mã quốc gia.');
  }
  return phone;
}

export function parseAccountPhone(value: unknown): string {
  return normalizePhone(object(value).phone);
}

export function parseCredentials(value: unknown, signup: boolean) {
  const row = object(value);
  const phone = normalizePhone(row.phone);
  const { password } = row;
  if (typeof password !== 'string' || !password || password.length > 128 || (signup && password.length < 8)) {
    throw new RequestError(400, signup ? 'Mật khẩu cần từ 8 đến 128 ký tự.' : 'Mật khẩu không hợp lệ.');
  }
  return { phone, password };
}

export function parseMemberName(value: unknown): string {
  return text(object(value).fullName, 'Họ và tên', 100, true);
}

export function parseRegistration(value: unknown): RegistrationInput {
  const { memberId } = object(value);
  const credentials = parseCredentials(value, true);
  if (memberId === undefined) return { ...credentials, fullName: parseMemberName(value) };
  if (!isUuid(memberId)) throw new RequestError(400, 'Mã thành viên không hợp lệ.');
  return { ...credentials, memberId: memberId.toLowerCase() };
}
