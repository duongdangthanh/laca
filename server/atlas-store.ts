import { MongoClient, MongoServerError, type Db, type Document } from 'mongodb';
import { ddmm, gameWins, socialRatingChange } from '../src/lib/format';
import type { MatchGame, MatchFormat, Member, NewMatchInput, Notification, ProfileInput, RatingTx } from '../src/lib/types';
import { createAccountStore } from './accounts';
import { RequestError, parseJoinRequest } from './input';

type Profile = Omit<Member, 'id' | 'rank' | 'matches90d'> & { _id: string; lastRatedAt?: Date };
type Player = {
  profileId: string;
  team: 'A' | 'B';
  ratingBefore: number;
  delta: number;
  ratingAfter: number;
  readAt?: Date;
};
type Match = {
  _id: string;
  format: MatchFormat;
  playedAt: Date;
  createdAt: Date;
  games: MatchGame[];
  players: Player[];
  winner: Player['team'];
  actualA: number;
  expectedA: number;
};

export function openAtlasStore(uri: string, database: string) {
  const client = new MongoClient(uri, {
    appName: 'laca-team',
    maxPoolSize: 4,
    maxIdleTimeMS: 30_000,
    serverSelectionTimeoutMS: 5_000,
    waitQueueTimeoutMS: 5_000,
    socketTimeoutMS: 10_000,
  });
  const db: Db = client.db(database);
  const profiles = db.collection<Profile>('profiles');
  const matches = db.collection<Match>('matches');
  const joinRequests = db.collection('join_requests');
  const accounts = createAccountStore(client, db);
  let indexes: Promise<void> | undefined;

  function ready() {
    indexes ??= Promise.all([
      accounts.ready(),
      profiles.createIndex({ rating: -1 }, { name: 'profile_rating' }),
      matches.createIndexes([
        { key: { 'players.profileId': 1, playedAt: -1 }, name: 'player_played_at' },
        { key: { 'players.profileId': 1, createdAt: -1, _id: -1 }, name: 'player_history' },
      ]),
    ]).then(() => undefined).catch((error: unknown) => {
      indexes = undefined;
      throw error;
    });
    return indexes;
  }

  function memberStats(id?: string) {
    const cutoff = new Date(Date.now() - 90 * 86_400_000);
    const pipeline: Document[] = [
      { $lookup: {
        from: 'matches', localField: '_id', foreignField: 'players.profileId',
        pipeline: [{ $match: { playedAt: { $gte: cutoff } } }, { $count: 'count' }],
        as: 'recent',
      } },
      { $set: { matches90d: { $ifNull: [{ $first: '$recent.count' }, 0] } } },
      { $set: { eligible: { $gte: ['$matches90d', 10] } } },
      { $setWindowFields: { partitionBy: '$eligible', sortBy: { rating: -1 }, output: { rank: { $rank: {} } } } },
      { $project: {
        _id: 0, id: '$_id', fullName: 1, gender: 1, handedness: 1, bio: 1, avatarUrl: 1, role: 1, joinedAt: 1,
        rating: 1, ratingPublic: 1, matches: 1, wins: 1, matches90d: 1, rank: { $cond: ['$eligible', '$rank', null] },
      } },
      id ? { $match: { id } } : { $sort: { rating: -1, id: 1 } },
    ];
    return profiles.aggregate<Member>(pipeline);
  }

  function sameResult(match: Match, input: NewMatchInput): string {
    const ids = (team: Player['team']) => match.players.filter((player) => player.team === team).map((player) => player.profileId).sort();
    if (match.format !== input.format || match.playedAt.toISOString() !== input.playedAt
      || JSON.stringify(ids('A')) !== JSON.stringify(input.teamA)
      || JSON.stringify(ids('B')) !== JSON.stringify(input.teamB)
      || JSON.stringify(match.games) !== JSON.stringify(input.games)) {
      throw new RequestError(409, 'Trận này đã được ghi nhận với kết quả khác.');
    }
    return match._id;
  }

  async function recordMatch(input: NewMatchInput): Promise<string> {
    const ids = [...input.teamA, ...input.teamB];
    const score = gameWins(input.games);
    const winner = score.a > score.b ? 'A' : 'B';

    try {
      return await client.withSession((session) => session.withTransaction(async () => {
        const existing = await matches.findOne({ _id: input.id }, { session });
        if (existing) return sameResult(existing, input);

        const people = await profiles.find({ _id: { $in: ids } }, { session }).toArray();
        if (people.length !== ids.length) throw new RequestError(400, 'Không tìm thấy một hoặc nhiều người chơi.');

        const createdAt = new Date(Math.max(Date.now(), ...people.map((player) => (player.lastRatedAt?.getTime() ?? 0) + 1)));
        const teamA = people.filter((player) => input.teamA.includes(player._id));
        const teamB = people.filter((player) => input.teamB.includes(player._id));
        const average = (team: Profile[]) => team.reduce((total, player) => total + player.rating, 0) / team.length;
        const rating = socialRatingChange(average(teamA), average(teamB), input.games);
        const result = (team: Player['team'], delta: number) => (person: Profile): Player => ({
          profileId: person._id, team, ratingBefore: person.rating, delta, ratingAfter: person.rating + delta,
        });
        const players = [...teamA.map(result('A', rating.delta)), ...teamB.map(result('B', rating.delta === 0 ? 0 : -rating.delta))];

        await matches.insertOne({
          _id: input.id, format: input.format, playedAt: new Date(input.playedAt), createdAt,
          games: input.games, winner, actualA: rating.actual, expectedA: rating.expected, players,
        }, { session });
        await profiles.bulkWrite(players.map((player) => ({
          updateOne: {
            filter: { _id: player.profileId },
            update: { $inc: { rating: player.delta, matches: 1, wins: Number(player.team === winner) }, $set: { lastRatedAt: createdAt } },
          },
        })), { session });
        return input.id;
      }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' }, timeoutMS: 15_000 }));
    } catch (error) {
      if (error instanceof MongoServerError && error.code === 11000) {
        const existing = await matches.findOne({ _id: input.id });
        if (existing) return sameResult(existing, input);
      }
      throw error;
    }
  }

  function recentMatches(id: string, limit: number) {
    return matches.find({ 'players.profileId': id }).sort({ createdAt: -1, _id: -1 }).limit(limit).toArray();
  }

  return {
    ready,
    accounts,
    close: () => client.close(),
    listMembers: () => memberStats().toArray(),
    getMember: (id: string) => memberStats(id).next(),
    getProfile: (id: string) => profiles.findOne({ _id: id }),
    async updateProfile(id: string, { fullName, gender, handedness, bio, ratingPublic }: ProfileInput) {
      await profiles.updateOne({ _id: id }, {
        $set: { fullName, ratingPublic, ...(gender && { gender }), ...(handedness && { handedness }), ...(bio && { bio }) },
        $unset: { ...(!gender && { gender: '' }), ...(!handedness && { handedness: '' }), ...(!bio && { bio: '' }) },
      });
    },
    recordMatch,
    async history(id: string): Promise<RatingTx[]> {
      const recent = await recentMatches(id, 100);
      const rivalsOf = (match: Match, player: Player) => match.players.filter((rival) => rival.team !== player.team);
      const ids = [...new Set(recent.flatMap((match) => rivalsOf(match, match.players.find((p) => p.profileId === id)!)
        .map((player) => player.profileId)))];
      const people = await profiles.find({ _id: { $in: ids } }, { projection: { fullName: 1 } }).toArray();
      const names = new Map(people.map((profile) => [profile._id, profile.fullName]));
      return recent.map((match) => {
        const player = match.players.find((entry) => entry.profileId === id)!;
        const won = player.team === match.winner;
        const rivalNames = rivalsOf(match, player).map(({ profileId }) => names.get(profileId) ?? 'Thành viên Laca').join(' & ');
        return {
          id: `${match._id}-${id}`, matchId: match._id, won,
          title: `${won ? 'Thắng' : 'Thua'} · ${rivalNames}`,
          meta: `${match.format} · Trận social · ${ddmm(match.playedAt.toISOString())}`,
          before: player.ratingBefore, delta: player.delta, after: player.ratingAfter, createdAt: match.createdAt.toISOString(),
          performance: player.team === 'A'
            ? { actual: match.actualA, expected: match.expectedA }
            : { actual: 1 - match.actualA, expected: 1 - match.expectedA },
        };
      });
    },
    async notifications(id: string): Promise<Notification[]> {
      return (await recentMatches(id, 50)).map((match) => {
        const player = match.players.find((entry) => entry.profileId === id)!;
        return {
          id: match._id, icon: '📈', title: 'Trận social đã được ghi nhận',
          body: `Rating ${player.ratingBefore} → ${player.ratingAfter}`,
          link: '/app/rating', createdAt: match.createdAt.toISOString(), read: Boolean(player.readAt),
        };
      });
    },
    async markNotificationsRead(id: string) {
      await matches.updateMany({ players: { $elemMatch: { profileId: id, readAt: null } } },
        { $set: { 'players.$[player].readAt': new Date() } },
        { arrayFilters: [{ 'player.profileId': id, 'player.readAt': null }] });
    },
    async addJoinRequest(input: ReturnType<typeof parseJoinRequest>) {
      await joinRequests.insertOne({ ...input, createdAt: new Date(), handled: false });
    },
  };
}
