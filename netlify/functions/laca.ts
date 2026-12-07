import { createAtlasHandler } from '../../server/atlas-api';

const handle = createAtlasHandler({
  MONGODB_URI: process.env.MONGODB_URI,
  MONGODB_DB: process.env.MONGODB_DB,
});

export default function handler(request: Request, context: { ip?: string }) {
  return handle(request, context.ip);
}
