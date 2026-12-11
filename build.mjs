import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { build } from 'esbuild';

const art = await readFile('assets/nocturne.webp');
const fontData = await readFile('assets/BarlowCondensed-Black.ttf');
const license = await readFile('assets/BarlowCondensed-LICENSE.txt', 'utf8');
const bundle = await build({
  entryPoints: ['src/app.ts'],
  bundle: true, write: false, format: 'iife', target: 'es2022', minify: true,
  define: { SAMPLE_IMAGE: JSON.stringify('data:image/webp;base64,' + art.toString('base64')) },
});
const template = await readFile('index.template.html', 'utf8');
const style = await readFile('src/style.css', 'utf8');
const fontFace = '@font-face{font-family:"Press Block";src:url(data:font/ttf;base64,' +
  fontData.toString('base64') + ') format("truetype");font-style:normal;font-weight:900;font-display:swap}';
const html = template.replace('/*STYLES*/', () => '/*' + license.replace(/[ \t]+$/gm, '') + '*/' + fontFace + style)
  .replace('/*APP*/', () => bundle.outputFiles[0].text.replaceAll('</script', '<\\/script'));
await mkdir('dist', {recursive:true});
await writeFile('dist/index.html', html);
