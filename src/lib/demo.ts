import { members, ME_ID, ratingTx } from '@/data/mock';
import { ddmm, gameWins, socialRatingChange } from './format';
import type { Member, NewMatchInput, ProfileInput, RatingPerformance, RatingTx } from './types';

const KEY = 'laca-demo-social';
type DemoMatch = NewMatchInput & { history: (RatingTx & { memberId: string })[] };
type DemoState = { profiles: Partial<Record<string, ProfileInput>>; matches: DemoMatch[] };

function read(): DemoState {
  const stored = localStorage.getItem(KEY);
  return stored ? JSON.parse(stored) as DemoState : { profiles: {}, matches: [] };
}

function save(state: DemoState) {
  localStorage.setItem(KEY, JSON.stringify(state));
}

export function demoMembers(): Member[] {
  const state = read();
  const cutoff = Date.now() - 90 * 86_400_000;
  const sorted = members.map((member) => ({
    ...member,
    ratingPublic: true,
    ...state.profiles[member.id],
    matches90d: member.rank == null ? member.matches : 10,
    rank: null as number | null,
  }));

  for (const match of state.matches) {
    for (const entry of match.history) {
      const member = sorted.find((m) => m.id === entry.memberId)!;
      member.rating += entry.delta;
      member.matches++;
      if (entry.won) member.wins++;
      if (Date.parse(match.playedAt) >= cutoff) member.matches90d++;
    }
  }
  sorted.sort((a, b) => b.rating - a.rating || a.fullName.localeCompare(b.fullName, 'vi'));
  const eligible = sorted.filter((member) => member.matches90d >= 10);
  eligible.forEach((member, index) => {
    const previous = eligible[index - 1];
    member.rank = previous?.rating === member.rating ? previous.rank : index + 1;
  });
  return sorted;
}

export function saveDemoProfile(id: string, profile: ProfileInput) {
  const state = read();
  state.profiles[id] = profile;
  save(state);
}

export function recordDemoMatch(input: NewMatchInput) {
  const state = read();
  const existing = state.matches.find((match) => match.id === input.id);
  if (existing) {
    if ((['format', 'playedAt', 'teamA', 'teamB', 'games'] as const)
      .some((key) => JSON.stringify(existing[key]) !== JSON.stringify(input[key]))) {
      throw new Error('Trận này đã được ghi nhận với kết quả khác.');
    }
    return existing.id;
  }

  const people = demoMembers();
  const teamA = input.teamA.map((id) => people.find((member) => member.id === id)!);
  const teamB = input.teamB.map((id) => people.find((member) => member.id === id)!);
  const average = (team: Member[]) => team.reduce((total, member) => total + member.rating, 0) / team.length;
  const { actual, expected, delta } = socialRatingChange(average(teamA), average(teamB), input.games);
  const wins = gameWins(input.games);
  const wonA = wins.a > wins.b;
  const createdAt = new Date().toISOString();

  function rate(team: Member[], opponents: Member[], won: boolean, delta: number, performance: RatingPerformance) {
    return team.map((member) => ({
      id: `${input.id}-${member.id}`, matchId: input.id, memberId: member.id, won, createdAt,
      title: `${won ? 'Thắng' : 'Thua'} · ${opponents.map((opponent) => opponent.fullName).join(' & ')}`,
      meta: `${input.format} · Trận social · ${ddmm(input.playedAt)}`,
      before: member.rating, delta, after: member.rating + delta, performance,
    }));
  }

  state.matches.push({
    ...input,
    history: [
      ...rate(teamA, teamB, wonA, delta, { actual, expected }),
      ...rate(teamB, teamA, !wonA, delta === 0 ? 0 : -delta, { actual: 1 - actual, expected: 1 - expected }),
    ],
  });
  save(state);
  return input.id;
}

export function demoRatingHistory(id: string, viewer: string | null): RatingTx[] {
  const state = read();
  if (viewer !== id && state.profiles[id]?.ratingPublic === false) return [];
  const history = state.matches.flatMap((match) => match.history).filter((entry) => entry.memberId === id).reverse();
  return [...history, ...(id === ME_ID ? ratingTx : [])];
}
