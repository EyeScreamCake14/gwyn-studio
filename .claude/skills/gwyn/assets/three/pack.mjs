import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
const plan = JSON.parse(readFileSync('assets/timing.json', 'utf8'))
const kinds = {
  hdr: 'image/vnd.radiance',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gltf: 'model/gltf+json',
  glb: 'model/gltf-binary',
  bin: 'application/octet-stream',
}
const bundle = await build({
  entryPoints: ['src/film.js'],
  bundle: true,
  write: false,
  format: 'esm',
  target: 'es2022',
  minify: true,
  legalComments: 'inline',
})
const data = (f, type) => 'data:' + type + ';base64,' + readFileSync(f).toString('base64')
let js = bundle.outputFiles[0].text
let assets =
  'window.filmFile=' +
  JSON.stringify(plan).replaceAll('<', '\\u003c') +
  ';window.soundFile=' +
  JSON.stringify(data('assets/sound.m4a', 'audio/mp4')) +
  ';window.worldFiles=' +
  JSON.stringify(
    Object.fromEntries(
      (plan.world?.assets ?? []).flatMap((a) =>
        a.files.map((f) => [
          f.path,
          data(f.path, kinds[f.path.split('.').pop().toLowerCase()] ?? 'application/octet-stream'),
        ]),
      ),
    ),
  ) +
  ';'
let html = readFileSync('index.html', 'utf8').replace(
  './assets/nunito-sans-latin-900-normal.woff2',
  data('assets/nunito-sans-latin-900-normal.woff2', 'font/woff2'),
)
html = html.replace(
  './assets/montserrat-latin-800-normal.woff2',
  data('assets/montserrat-latin-800-normal.woff2', 'font/woff2'),
)
html = html.replace(
  '<script type="module" src="./src/film.js"></script>',
  () => '<script type="module">' + (assets + js).replaceAll('</script', '<\\/script') + '</script>',
)
const licenses = ['assets/Montserrat-OFL.txt', 'assets/THREE-LICENSE.txt', 'assets/LICENSE']
  .map((f) => readFileSync(f, 'utf8'))
  .join('\n')
writeFileSync('viewer.html', html + '\n<!--\n' + licenses + '\n-->')
