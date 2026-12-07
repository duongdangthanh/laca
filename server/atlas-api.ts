import { openAtlasStore } from './atlas-store';
import { SESSION_SECONDS } from './accounts';
import { isUuid, parseAccountPhone, parseCredentials, parseJoinRequest, parseMatch, parseProfile, readJson, RequestError } from './input';

const SESSION_COOKIE = 'laca_session';

type AtlasEnvironment = { MONGODB_URI?: string; MONGODB_DB?: string };

function sessionToken(request: Request) {
  const cookie = request.headers.get('cookie')?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(SESSION_COOKIE + '='));
  return cookie?.slice(SESSION_COOKIE.length + 1);
}

function cookie(token: string, maxAge: number, url: URL) {
  const secure = url.protocol === 'https:' ? '; Secure' : '';
  return `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure}`;
}

function json(data: unknown, status = 200, setCookie?: string) {
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  if (setCookie) headers.set('Set-Cookie', setCookie);
  return Response.json(data, { status, headers });
}

export function createAtlasHandler(env: AtlasEnvironment) {
  let store: ReturnType<typeof openAtlasStore> | undefined;
  return async (request: Request, address = 'unavailable'): Promise<Response> => {
    try {
      const url = new URL(request.url);
      const origin = request.headers.get('origin');
      if (request.method !== 'GET' && origin && origin !== url.origin) {
        throw new RequestError(403, 'Nguồn yêu cầu không hợp lệ.');
      }
      if (!env.MONGODB_URI) throw new RequestError(503, 'Máy chủ chưa cấu hình kết nối MongoDB.');
      const db = store ??= openAtlasStore(env.MONGODB_URI, env.MONGODB_DB || 'laca');
      await db.ready();

      async function requireViewer(admin = false) {
        const viewer = await db.accounts.viewer(sessionToken(request));
        if (!viewer) throw new RequestError(401, 'Bạn cần đăng nhập.');
        if (admin && viewer.role !== 'admin') throw new RequestError(403, 'Tài khoản này không có quyền quản lý.');
        return viewer;
      }

      function idParam() {
        const id = url.searchParams.get('id');
        if (!isUuid(id)) throw new RequestError(400, 'Mã thành viên không hợp lệ.');
        return id.toLowerCase();
      }

      switch (request.method + ' ' + url.searchParams.get('resource')) {
        case 'POST signup':
          await db.accounts.checkLimit('signup', address);
          await db.accounts.signup(parseCredentials(await readJson(request), true));
          return json({ ok: true }, 201);
        case 'POST login': {
          await db.accounts.checkLimit('login', address);
          const { phone, password } = parseCredentials(await readJson(request), false);
          const token = await db.accounts.login(phone, password);
          return json({ ok: true }, 200, cookie(token, SESSION_SECONDS, url));
        }
        case 'POST logout':
          await db.accounts.logout(sessionToken(request));
          return json({ ok: true }, 200, cookie('', 0, url));
        case 'GET me': {
          const viewer = await db.accounts.viewer(sessionToken(request));
          return json(viewer ? await db.getMember(viewer.id) : null);
        }
        case 'GET members':
          return json(await db.listMembers());
        case 'GET member':
          return json(await db.getMember(idParam()));
        case 'PATCH profile': {
          const viewer = await requireViewer();
          await db.updateProfile(viewer.id, parseProfile(await readJson(request)));
          return json({ ok: true });
        }
        case 'POST match':
          return json(await db.recordMatch(parseMatch(await readJson(request))), 201);
        case 'GET history': {
          const id = idParam();
          const member = await db.getProfile(id);
          if (!member) return json([]);
          if (!member.ratingPublic) {
            const viewer = await db.accounts.viewer(sessionToken(request));
            if (viewer?.id !== id && viewer?.role !== 'admin') return json([]);
          }
          return json(await db.history(id));
        }
        case 'GET notifications':
          return json(await db.notifications((await requireViewer()).id));
        case 'PATCH notifications':
          await db.markNotificationsRead((await requireViewer()).id);
          return json({ ok: true });
        case 'GET pending':
          await requireViewer(true);
          return json(await db.accounts.pending());
        case 'POST approve':
          await requireViewer(true);
          await db.accounts.approve({ _id: idParam() });
          return json({ ok: true });
        case 'POST admin-candidate':
          await requireViewer(true);
          return json(await db.accounts.findApproved(parseAccountPhone(await readJson(request))));
        case 'POST grant-admin':
          await requireViewer(true);
          await db.accounts.grantAdmin(idParam());
          return json({ ok: true });
        case 'POST join':
          await db.addJoinRequest(parseJoinRequest(await readJson(request)));
          return json({ ok: true }, 201);
        default:
          throw new RequestError(404, 'Không tìm thấy chức năng này.');
      }
    } catch (error) {
      if (error instanceof RequestError) return json({ error: error.message }, error.status);
      console.error('Laca Atlas API', error instanceof Error ? error.name : 'UnknownError');
      return json({ error: 'Máy chủ chưa thể xử lý yêu cầu. Thử lại sau.' }, 503);
    }
  };
}
