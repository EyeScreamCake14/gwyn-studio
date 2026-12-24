import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const docs = [
  'SKILL.md',
  ...readdirSync(join(root, 'references'))
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((f) => 'references/' + f),
]
const read = (f) => readFileSync(f, 'utf8')
// The subject words of the measured reference film, kept in ROT13 so they never appear in the skill itself.
const rot13 = (s) => s.replace(/[a-z]/gi, (c) => String.fromCharCode((c.charCodeAt(0) & 96) + ((c.charCodeAt(0) & 31) + 12) % 26 + 1))
// Project-specific vocabulary stays outside the distributable skill.
const termsFile = process.env.CLYDE_ORIGINALITY_TERMS_FILE
const extra = termsFile ? read(termsFile).split(/\r?\n/).map((s) => s.trim()).filter(Boolean) : []
if (termsFile && !extra.length) throw Error('Expected at least one local originality term')
const subjects = ['fcrne', 'fuvryq', 'hafgbccnoyr', 'haoernxnoyr'].map(rot13)
const escapeTerm = (term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const banned = new RegExp([...subjects, ...extra].map(escapeTerm).join('|'), 'gi')
const hits = (text) => text.split('\n').flatMap((line, i) => [...line.matchAll(banned)].map((m) => i + 1 + ': ' + m[0]))

// Links outside code: [text](target) or [text](<target> "title"). Schemes are external.
const prose = (text) => text.replace(/^```[\s\S]*?^```/gm, '').replace(/`[^`\n]*`/g, '')
const links = (file) =>
  [...prose(read(file)).matchAll(/\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)]
    .map((m) => m[1])
    .filter((href) => !/^[a-z][a-z0-9+.-]*:/i.test(href))
    .map((href) => {
      const [path, fragment] = href.split('#')
      return { href, path, fragment, target: path ? resolve(dirname(file), decodeURIComponent(path)) : file }
    })
// GitHub heading anchors: lower case, punctuation dropped, spaces to hyphens, repeats numbered.
function anchors(file) {
  const seen = new Map(),
    out = new Set()
  for (const [, heading] of prose(read(file)).matchAll(/^#{1,6}\s+(.+?)\s*#*$/gm)) {
    const slug = heading
      .toLowerCase()
      .replace(/[^\p{L}\p{N} _-]/gu, '')
      .replace(/ /g, '-')
    const n = seen.get(slug) ?? 0
    seen.set(slug, n + 1)
    out.add(n ? slug + '-' + n : slug)
  }
  return out
}

test('The matcher is case-insensitive and finds the words inside longer ones', () => {
  const [a, b, c, d] = ['fcrne', 'fuvryq', 'hafgbccnoyr', 'haoernxnoyr'].map(rot13)
  assert.equal(hits(['A ' + a.toUpperCase(), 'x' + b + 's', c[0].toUpperCase() + c.slice(1), d + '.'].join('\n')).length, 4)
  for (const term of extra) assert.ok(hits('prefix' + term.toUpperCase() + 's').length > 0)
  const literal = new RegExp(escapeTerm('a.b+'))
  assert.ok(literal.test('a.b+'))
  assert.ok(!literal.test('azbb'))
  assert.deepEqual(hits('Appear, shelf and a stoppable, breakable test.'), [])
})

test("SKILL.md and every reference keep the measured film's subject words out", () => {
  assert.ok(docs.length > 10)
  for (const f of docs) assert.deepEqual(hits(read(join(root, f))), [], f + ' names the reference film')
})

test('A16 scan release files, tools, code and bundled assets',()=>{
  const files=['CHANGELOG.md','agents/openai.yaml','assets/three/README.md','assets/three/CINEMATOGRAPHY.md']
  for(const dir of ['scripts','assets/three','assets/three/src','assets/three/assets','assets/ricks','assets/ricks/src','assets/ricks/src/style','assets/ricks/assets','assets/ricks-film','assets/ricks-film/src','assets/ricks-film/assets']){
    for(const f of readdirSync(join(root,dir),{withFileTypes:true})){
      if(f.isFile()&&(/\.(m?js|json|md|html|woff2|txt)$/.test(f.name)||f.name==='LICENSE'))files.push(dir+'/'+f.name)
    }
  }
  for(const f of files)assert.deepEqual(hits(read(join(root,f))),[],f)
})

test('Ricks Clips is the directing reference in the skill, launcher and measured study', () => {
  const channel = 'https://www.youtube.com/@RicksClips3000'
  const study = read(join(root, 'references/ricksclips-measured.md'))
  for (const file of ['SKILL.md', 'agents/openai.yaml', 'references/ricksclips-measured.md']) {
    assert.ok(read(join(root, file)).includes(channel), file)
  }
  assert.ok(study.includes('https://www.youtube.com/shorts/PLe2Gu3FDuA'))
  const retired = new RegExp(rot13('fraf[ _-]*oybk|envyebnq-nanylfvf'), 'i')
  for (const f of [...docs, 'agents/openai.yaml']) {
    assert.doesNotMatch(f, retired)
    assert.doesNotMatch(read(join(root, f)), retired, f)
  }
})

test('The workflow and production guides point to the same study', () => {
  const measured = join(root, 'references', 'ricksclips-measured.md')
  assert.ok(existsSync(measured))
  const guides = ['japan-facts', 'facts-cli', 'factual-shorts', 'explainer-direction', 'three', 'world', 'motion-review', 'vertical-prompts']
  for (const f of ['SKILL.md', ...guides.map((name) => 'references/' + name + '.md')])
    assert.ok(
      links(join(root, f)).some((l) => l.target === measured),
      f + ' should link to references/ricksclips-measured.md',
    )
})

test('Every relative link in SKILL.md and the references names a file that exists', () => {
  let n = 0
  for (const f of docs)
    for (const l of links(join(root, f))) {
      if (!l.path) continue
      n++
      assert.ok(existsSync(l.target), f + ' links to a missing file: ' + l.href)
    }
  assert.ok(n > 50, 'expected the documents to have links, found ' + n)
})

test('Every link to a heading in a Markdown file names a heading that exists', () => {
  for (const f of docs)
    for (const l of links(join(root, f)))
      if (l.fragment && l.target.endsWith('.md') && existsSync(l.target))
        assert.ok(anchors(l.target).has(l.fragment), f + ' links to a missing heading: ' + l.href)
})
