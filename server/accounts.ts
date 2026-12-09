import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { MongoServerError, type ClientSession, type Db, type MongoClient } from 'mongodb';
import type { Member, RegistrationInput } from '../src/lib/types';
import { RequestError } from './input';

type Account = {
  _id: string;
  phone: string;
  fullName: string;
  passwordHash: string;
  status: 'pending' | 'approved';
  role: NonNullable<Member['role']>;
  createdAt: Date;
};
type Profile = Omit<Member, 'id' | 'rank' | 'matches90d'> & { _id: string; unclaimed?: true };
const unclaimedMember = { unclaimed: true, role: 'member' } as const;

function initialProfile(fullName: string, joined: Date) {
  return {
    fullName, rating: 1500, matches: 0, wins: 0, ratingPublic: true,
    joinedAt: joined.toISOString().slice(0, 10),
  };
}

type Session = { _id: string; accountId: string; expiresAt: Date };
type Attempt = { _id: string; count: number; expiresAt: Date };
export const SESSION_SECONDS = 7 * 24 * 60 * 60;
const dummyHash = '00000000000000000000000000000000:' + '00'.repeat(64);

function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
      (error, key) => error ? reject(error) : resolve(key));
  });
}

async function verify(password: string, stored: string) {
  const [salt, hash] = stored.split(':');
  return timingSafeEqual(Buffer.from(hash, 'hex'), await derive(password, Buffer.from(salt, 'hex')));
}

function digest(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function createAccountStore(client: MongoClient, db: Db) {
  const accounts = db.collection<Account>('accounts');
  const sessions = db.collection<Session>('sessions');
  const attempts = db.collection<Attempt>('auth_attempts');
  const profiles = db.collection<Profile>('profiles');

  async function ready() {
    await Promise.all([
      accounts.createIndex({ phone: 1 }, { name: 'account_phone', unique: true }),
      sessions.createIndex({ expiresAt: 1 }, { name: 'session_expiry', expireAfterSeconds: 0 }),
      attempts.createIndex({ expiresAt: 1 }, { name: 'attempt_expiry', expireAfterSeconds: 0 }),
    ]);
  }

  async function checkLimit(action: 'signup' | 'login', address: string) {
    const interval = 300_000;
    const window = Math.floor(Date.now() / interval);
    const id = digest(`${action}:${address}:${window}`);
    const increment = () => attempts.findOneAndUpdate({ _id: id }, {
      $inc: { count: 1 },
      $setOnInsert: { expiresAt: new Date((window + 2) * interval) },
    }, { upsert: true, returnDocument: 'after' });
    let row;
    try {
      row = await increment();
    } catch (error) {
      if (!(error instanceof MongoServerError) || error.code !== 11000) throw error;
      row = await increment();
    }
    if ((row?.count ?? 0) > (action === 'signup' ? 10 : 40)) {
      throw new RequestError(429, 'Bạn đã gửi quá nhiều lần. Hãy thử lại sau vài phút.');
    }
  }

  function ensureProfile(account: Account, session: ClientSession) {
    return profiles.updateOne({ _id: account._id }, {
      $setOnInsert: initialProfile(account.fullName, account.createdAt),
      $set: { role: account.role },
    }, { session, upsert: true });
  }

  async function startSession(accountId: string, session?: ClientSession) {
    const token = randomBytes(32).toString('base64url');
    await sessions.insertOne({
      _id: digest(token), accountId,
      expiresAt: new Date(Date.now() + SESSION_SECONDS * 1000),
    }, { session });
    return token;
  }

  async function signup(input: RegistrationInput) {
    const salt = randomBytes(16);
    const hash = await derive(input.password, salt);
    const existingId = 'memberId' in input ? input.memberId : undefined;
    const id = existingId ?? randomUUID();
    const createdAt = new Date();
    try {
      return await client.withSession((session) => session.withTransaction(async () => {
        let fullName: string;
        if ('memberId' in input) {
          const profile = await profiles.findOneAndUpdate(
            { _id: id, ...unclaimedMember }, { $unset: { unclaimed: '' } },
            { session, projection: { fullName: 1 } },
          );
          if (!profile) throw new RequestError(409, 'Hồ sơ này đã được liên kết hoặc không còn trong danh sách. Hãy chọn lại.');
          fullName = profile.fullName;
        } else {
          fullName = input.fullName;
        }
        const account: Account = {
          _id: id, phone: input.phone, fullName, createdAt,
          passwordHash: salt.toString('hex') + ':' + hash.toString('hex'),
          role: 'member', status: 'approved',
        };
        await accounts.insertOne(account, { session });
        if (!existingId) await ensureProfile(account, session);
        return startSession(id, session);
      }, { writeConcern: { w: 'majority' }, timeoutMS: 15_000 }));
    } catch (error) {
      if (error instanceof MongoServerError && error.code === 11000 && error.keyPattern?.phone) {
        throw new RequestError(409, 'Số điện thoại này đã được đăng ký.');
      }
      throw error;
    }
  }

  async function login(phone: string, password: string) {
    const account = await accounts.findOne({ phone });
    if (!await verify(password, account?.passwordHash ?? dummyHash) || !account) {
      throw new RequestError(401, 'Số điện thoại hoặc mật khẩu chưa đúng.');
    }
    // Accounts registered before instant signup get their profile on the first successful login.
    if (account.status === 'pending') await activateAccount({ _id: account._id });
    return startSession(account._id);
  }

  async function viewer(token: string | undefined) {
    if (!token || !/^[\w-]{43}$/.test(token)) return null;
    const session = await sessions.findOne({ _id: digest(token), expiresAt: { $gt: new Date() } });
    if (!session) return null;
    const account = await accounts.findOne({ _id: session.accountId, status: 'approved' }, { projection: { role: 1 } });
    return account ? { id: account._id, role: account.role } : null;
  }

  async function logout(token: string | undefined) {
    if (token && /^[\w-]{43}$/.test(token)) await sessions.deleteOne({ _id: digest(token) });
  }

  async function activateAccount(filter: { _id: string } | { phone: string }, grantAdmin = false) {
    await client.withSession((session) => session.withTransaction(async () => {
      const account = await accounts.findOne(filter, { session });
      if (!account) throw new RequestError(404, 'Không tìm thấy tài khoản đã đăng ký.');
      if (!grantAdmin && account.status === 'approved') return;
      const role = grantAdmin ? 'admin' : account.role;
      await accounts.updateOne({ _id: account._id }, { $set: { status: 'approved', role } }, { session });
      await ensureProfile({ ...account, role }, session);
    }, { writeConcern: { w: 'majority' }, timeoutMS: 15_000 }));
  }

  return {
    ready, checkLimit, signup, login, viewer, logout,
    async createMember(fullName: string) {
      const id = randomUUID();
      await profiles.insertOne({ _id: id, ...initialProfile(fullName, new Date()), ...unclaimedMember });
      return { id, fullName };
    },
    async listUnclaimedMembers() {
      const rows = await profiles.find(unclaimedMember, { projection: { fullName: 1 } })
        .sort({ fullName: 1, _id: 1 }).toArray();
      return rows.map(({ _id, fullName }) => ({ id: _id, fullName }));
    },
    grantAdmin: (filter: { _id: string } | { phone: string }) => activateAccount(filter, true),
    async findAccount(phone: string) {
      const account = await accounts.findOne({ phone }, {
        projection: { phone: 1, fullName: 1, role: 1 },
      });
      if (!account) return null;
      const profile = await profiles.findOne({ _id: account._id }, { projection: { fullName: 1 } });
      return { id: account._id, phone: account.phone, fullName: profile?.fullName ?? account.fullName, role: account.role };
    },
  };
}
