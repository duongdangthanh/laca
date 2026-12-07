import type { IncomingMessage, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import type { Plugin } from 'vite';
import { createAtlasHandler } from './atlas-api';

export function atlasApiPlugin(env: { MONGODB_URI?: string; MONGODB_DB?: string }): Plugin {
  const handle = createAtlasHandler(env);

  function configure(server: {
    middlewares: { use: (fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => unknown };
  }) {
    server.middlewares.use((req, res, next) => {
      const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
      if (url.pathname !== '/api/laca') return next();

      async function respond() {
        const method = req.method ?? 'GET';
        const headers = new Headers();
        for (const [name, value] of Object.entries(req.headers)) {
          if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : value);
        }
        const init: RequestInit & { duplex?: 'half' } = { headers, method };
        if (method !== 'GET' && method !== 'HEAD') {
          init.body = Readable.toWeb(req) as ReadableStream<Uint8Array>;
          init.duplex = 'half';
        }
        const result = await handle(new Request(url, init), req.socket.remoteAddress);
        res.writeHead(result.status, Object.fromEntries(result.headers));
        res.end(Buffer.from(await result.arrayBuffer()));
      }

      void respond().catch(() => {
        if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ error: 'Không thể xử lý yêu cầu.' }));
      });
    });
  }

  return { name: 'laca-atlas-api', configureServer: configure, configurePreviewServer: configure };
}
