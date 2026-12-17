import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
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
// inline the photo textures so the viewer is one self-contained file
js = js.replace(/\.\/assets\/tex\/[a-z0-9_]+\.jpg/g, (f) => data(f, 'image/jpeg'))
let assets =
  'window.filmFile=' +
  JSON.stringify(JSON.parse(readFileSync('assets/timing.json', 'utf8'))).replaceAll('<', '\\u003c') +
  ';window.soundFile=' +
  JSON.stringify(data('assets/sound.m4a', 'audio/mp4')) +
  ';'
let html = readFileSync('index.html', 'utf8').replace(
  './assets/nunito-sans-latin-900-normal.woff2',
  data('assets/nunito-sans-latin-900-normal.woff2', 'font/woff2'),
)
html = html.replace(
  '<script type="module" src="./src/film.js"></script>',
  () => '<script type="module">' + (assets + js).replaceAll('</script', '<\\/script') + '</script>',
)
const licenses = ['assets/THREE-LICENSE.txt', 'assets/LICENSE'].map((f) => readFileSync(f, 'utf8')).join('\n')
writeFileSync('viewer.html', html + '\n<!--\n' + licenses + '\n-->')
