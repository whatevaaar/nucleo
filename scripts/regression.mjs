import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { preview } from 'vite';
import { execFile } from 'node:child_process';

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
try {
  const url = server.resolvedUrls.local[0];
  async function run(script, mobile = '0', address = url) {
    const result = await promisify(execFile)(process.execPath, ['scripts/' + script + '.mjs'], {
      env: { ...process.env, URL: address, MOBILE: mobile },
    });
    console.log(result.stdout);
  }
  await run('arena-layout');
  if (process.env.TEST_WEBKIT === '1') await run('mobile-smoke');
  await run('playtest');
  await run('playtest', '1');
  for (const name of ['cartuchos', 'reacciones', 'decks', 'complicidad', 'audio', 'feel', 'direct', 'reader', 'card-faces', 'ratio', 'signatures', 'agency', 'favorite', 'league', 'memory']) await run(name + '-ui');
  await run('cohesion-ui');
  await run('practice-ui');
  await run('muse-ui');
  await run('album-ui');
  await run('duet-ui');
  await run('habitat-ui');
  await run('repair-ui');
  const standalone = 'dist/Nucleo-Pulso.html';
  await promisify(execFile)(process.execPath, ['scripts/standalone.mjs', '--preview']);
  await run('audio-ui', '1', pathToFileURL(standalone).href);
} finally {
  await server.close();
}
