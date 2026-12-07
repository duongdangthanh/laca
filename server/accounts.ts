import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { MongoServerError, type Db, type MongoClient } from 'mongodb';
import type { Member } from '../src/lib/types';
import { RequestError, parseCredentials } from './input';

type Account = {
  _id: string;
  phone: string;
  fullName: string;
  passwordHash: string;
  status: 'pending' | 'approved';
  role: NonNullable<Member['role']>;
  createdAt: Date;
  approvedAt?: Date;
};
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
  const profiles = db.collection<Omit<Member, 'id' | 'rank' | 'matches90d'> & { _id: string }>('profiles');

  async function ready() {
    await Promise.all([
      accounts.createIndexes([
        { key: { phone: 1 }, name: 'account_phone', unique: true },
        { key: { status: 1, createdAt: 1 }, name: 'pending_accounts' },
      ]),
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

  async function signup(input: ReturnType<typeof parseCredentials>) {
    const salt = randomBytes(16);
    const hash = await derive(input.password, salt);
    try {
      await accounts.insertOne({
        _id: randomUUID(), phone: input.phone, fullName: input.fullName!,
        passwordHash: salt.toString('hex') + ':' + hash.toString('hex'),
        role: 'member', status: 'pending', createdAt: new Date(),
      });
    } catch (error) {
      if (error instanceof MongoServerError && error.code === 11000) {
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
    if (account.status !== 'approved') throw new RequestError(403, 'Tài khoản đang chờ admin duyệt.');
    const token = randomBytes(32).toString('base64url');
    await sessions.insertOne({
      _id: digest(token), accountId: account._id,
      expiresAt: new Date(Date.now() + SESSION_SECONDS * 1000),
    });
    return token;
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

  async function approve(filter: { _id: string; status?: Account['status'] } | { phone: string }, promote = false) {
    await client.withSession((session) => session.withTransaction(async () => {
      const account = await accounts.findOne(filter, { session });
      if (!account) {
        const message = 'status' in filter
          ? 'Chỉ tài khoản đã được duyệt mới có thể được cấp quyền Admin.'
          : 'Không tìm thấy tài khoản đã đăng ký.';
        throw new RequestError(404, message);
      }
      const role = promote ? 'admin' : account.role;
      const approvedAt = account.approvedAt ?? new Date();
      await accounts.updateOne({ _id: account._id }, { $set: { status: 'approved', approvedAt, role } }, { session });
      await profiles.updateOne({ _id: account._id }, {
        $setOnInsert: {
          fullName: account.fullName, rating: 1500, matches: 0, wins: 0,
          ratingPublic: true, joinedAt: approvedAt.toISOString().slice(0, 10),
        },
        $set: { role },
      }, { session, upsert: true });
    }, { writeConcern: { w: 'majority' }, timeoutMS: 15_000 }));
  }

  return {
    ready, checkLimit, signup, login, viewer, logout, approve,
    grantAdmin: (id: string) => approve({ _id: id, status: 'approved' }, true),
    async findApproved(phone: string) {
      const account = await accounts.findOne({ phone, status: 'approved' }, {
        projection: { phone: 1, fullName: 1, role: 1 },
      });
      if (!account) return null;
      const profile = await profiles.findOne({ _id: account._id }, { projection: { fullName: 1 } });
      return { id: account._id, phone: account.phone, fullName: profile?.fullName ?? account.fullName, role: account.role };
    },
    async pending() {
      const rows = await accounts.find({ status: 'pending' }, { projection: { phone: 1, fullName: 1, createdAt: 1 } })
        .sort({ createdAt: 1, _id: 1 }).limit(100).toArray();
      return rows.map((row) => ({ id: row._id, phone: row.phone, fullName: row.fullName, createdAt: row.createdAt.toISOString() }));
    },
  };
}
