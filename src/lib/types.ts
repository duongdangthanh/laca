export type Level = 'Mới bắt đầu' | 'Phong trào' | 'Trung cấp' | 'Nâng cao';
export type EventKind = 'train' | 'mini' | 'tour';
export type EventState = 'open' | 'live' | 'done';

export const TEAM_SIZE = {
  'Đánh đơn': 1,
  'Đôi nam': 2,
  'Đôi nữ': 2,
  'Đôi nam nữ': 2,
  'Đồng đội 3v3': 3,
  'Đồng đội 4v4': 4,
  'Đồng đội 6v6': 6,
} as const;
export type MatchFormat = keyof typeof TEAM_SIZE;
export const FORMATS = Object.keys(TEAM_SIZE) as MatchFormat[];

export interface Member {
  id: string;
  fullName: string;
  gender?: 'nam' | 'nu';
  handedness?: 'Tay phải' | 'Tay trái';
  bio?: string;
  rating: number;
  matches: number;
  wins: number;
  rank?: number | null;
  matches90d?: number;
  ratingPublic?: boolean;
  joinedAt?: string;
  role?: 'member' | 'admin';
}

export type ProfileInput = Pick<Member, 'fullName' | 'gender' | 'handedness' | 'bio'> & { ratingPublic: boolean };

export interface ClubEvent {
  id: string;
  name: string;
  kind: EventKind;
  state: EventState;
  startsAt: string; // ISO
  endsAt?: string | null;
  place: string;
  formats: string;
  capacity: number;
  registered: number;
  waitlist: number;
  regDeadline?: string | null;
  fee?: number | null;
  description?: string;
  coverUrl?: string | null;
}

export interface MatchGame { a: number; b: number }

export interface RatingPerformance {
  actual: number;
  expected: number;
}

export interface RatingTx {
  id: string;
  matchId: string;
  won: boolean;
  title: string;
  meta: string;
  before: number;
  delta: number;
  after: number;
  performance?: RatingPerformance;
  createdAt: string;
}

export interface Notification {
  id: string;
  icon: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  link?: string | null;
}

export interface NewMatchInput {
  id: string;
  playedAt: string;
  format: MatchFormat;
  teamA: string[];
  teamB: string[];
  games: MatchGame[];
}

export interface AdminCandidate {
  id: string;
  fullName: string;
  phone: string;
  role: NonNullable<Member['role']>;
}

export type MemberOption = Pick<Member, 'id' | 'fullName'>;

export type RegistrationInput = {
  phone: string;
  password: string;
} & ({ fullName: string } | { memberId: string });
