import { readFileSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';
let html = readFileSync('dist/index.html', 'utf8').replace(/<link rel="(icon|manifest)".*?>/g, '');
html = html
  .replace(/<link rel="stylesheet"[^>]+href="([^"]+)"[^>]*>/g, (_, path) => {
    const css = readFileSync('dist' + path, 'utf8').replace(
      /url\(["']?(\/[^"')]+)["']?\)/g,
      (_, asset) => {
        const mime = { '.png': 'image/png', '.woff': 'font/woff', '.svg': 'image/svg+xml' }[
          extname(asset)
        ];
        if (!mime) throw Error(asset);
        return (
          'url(data:' + mime + ';base64,' + readFileSync('dist' + asset).toString('base64') + ')'
        );
      },
    );
    return '<style>' + css + '</style>';
  })
  .replace(
    /<script [^>]*src="([^"]+)"[^>]*><\/script>/g,
    (_, path) => '<script type="module">' + readFileSync('dist' + path, 'utf8') + '</script>',
  );
if (process.argv.includes('--preview')) writeFileSync('dist/Nucleo-Pulso.html', html);
else writeFileSync('Nucleo-Complicidad.html', html);
