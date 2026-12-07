import type { Level, EventKind, MatchGame } from './types';

/** Trình độ suy ra từ rating (xem design: khối "Rating và trình độ hoạt động thế nào?") */
export function levelOf(rating: number): Level {
  if (rating < 1400) return 'Mới bắt đầu';
  if (rating < 1600) return 'Phong trào';
  if (rating < 1750) return 'Trung cấp';
  return 'Nâng cao';
}

/** 1796 -> "1.796" (định dạng Việt Nam) */
export const num = (n: number) => n.toLocaleString('vi-VN');

export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

export function initials(name: string) {
  return name.split(' ').filter(Boolean).slice(-2).map((w) => w[0]).join('').toUpperCase();
}

export const KIND_LABEL: Record<EventKind, string> = { train: 'Tập luyện', mini: 'Mini Game', tour: 'Giải đấu lớn' };

const pad = (n: number) => String(n).padStart(2, '0');
export function ddmm(iso: string) {
  const d = new Date(iso);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
}
export function ddmmyyyy(iso: string) {
  const d = new Date(iso);
  return `${ddmm(iso)}/${d.getFullYear()}`;
}
export function hhmm(iso: string) {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export function monthShort(iso: string) {
  return `TH${new Date(iso).getMonth() + 1}`;
}

export function timeAgo(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'Vừa xong';
  if (diff < 3600) return `${Math.floor(diff / 60)} phút trước`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} giờ trước`;
  if (diff < 172800) return 'Hôm qua';
  return `${Math.floor(diff / 86400)} ngày trước`;
}

export function gameWins(games: MatchGame[]) {
  return {
    a: games.filter((g) => g.a > g.b).length,
    b: games.filter((g) => g.b > g.a).length,
  };
}

/** Rating social theo tỷ lệ điểm. Giữ khớp với record_social_match trong migration 0003. */
export function socialRatingChange(teamA: number, teamB: number, games: MatchGame[]) {
  let pointsA = 0;
  let pointsB = 0;
  for (const game of games) {
    pointsA += game.a;
    pointsB += game.b;
  }

  const actual = pointsA / (pointsA + pointsB);
  const exponent = Math.max(-16, Math.min(16, (teamB - teamA) / 800));
  const expected = 1 / (1 + 10 ** exponent);
  const change = 48 * (actual - expected);
  const magnitude = Math.round(Number(Math.abs(change).toFixed(10)));
  const delta = magnitude === 0 ? 0 : Math.sign(change) * magnitude;
  return { actual, expected, delta };
}

const pointShare = new Intl.NumberFormat('vi-VN', { style: 'percent', maximumFractionDigits: 1 });

export function pointShareComparison({ actual, expected }: { actual: number; expected: number }) {
  return `${pointShare.format(actual)} điểm số thực tế so với ${pointShare.format(expected)} kỳ vọng`;
}

/** Chuyển dãy số thành points cho <polyline> trong viewBox 600 x h */
export function sparkPoints(vals: number[], top: number, bottom: number) {
  if (vals.length < 2) return '';
  const min = Math.min(...vals), max = Math.max(...vals), span = max - min || 1;
  return vals
    .map((v, i) => `${((600 / (vals.length - 1)) * i).toFixed(1)},${(bottom - ((v - min) / span) * (bottom - top)).toFixed(1)}`)
    .join(' ');
}
