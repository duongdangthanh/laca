import { cp } from 'node:fs/promises';

await cp(new URL('../pickleball/', import.meta.url), new URL('../dist/pickleball/', import.meta.url), {
  recursive: true,
});
