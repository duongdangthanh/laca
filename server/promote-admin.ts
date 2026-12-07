import { loadEnv } from 'vite';
import { openAtlasStore } from './atlas-store';
import { normalizePhone, RequestError } from './input';

async function promote() {
  const env = loadEnv('development', process.cwd(), '');
  if (!env.MONGODB_URI) throw new RequestError(503, 'Thiếu cấu hình MONGODB_URI.');
  const phone = normalizePhone(process.argv[2]);
  const db = openAtlasStore(env.MONGODB_URI, env.MONGODB_DB || 'laca');
  try {
    await db.ready();
    await db.accounts.approve({ phone }, true);
    console.log('Đã duyệt và cấp quyền admin.');
  } finally {
    await db.close();
  }
}

void promote().catch((error: unknown) => {
  console.error(error instanceof RequestError ? error.message : 'Không thể cập nhật tài khoản admin.');
  process.exitCode = 1;
});
