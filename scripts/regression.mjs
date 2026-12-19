import { promisify } from 'node:util';
import { preview } from 'vite';
import { execFile } from 'node:child_process';

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
try {
  const url = server.resolvedUrls.local[0];
  async function run(script, mobile = '0') {
    const result = await promisify(execFile)(process.execPath, ['scripts/' + script + '.mjs'], {
      env: { ...process.env, URL: url, MOBILE: mobile },
    });
    console.log(result.stdout);
  }
  await run('playtest');
  await run('playtest', '1');
  for (const name of ['cartuchos', 'reacciones', 'decks', 'complicidad', 'audio']) await run(name + '-ui');
} finally {
  await server.close();
}
