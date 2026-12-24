#!/usr/bin/env node
import {mkdirSync,cpSync,readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join,resolve} from 'node:path'
const [op,target,...options]=process.argv.slice(2)
const type=['--ricks','--ricks-film'].includes(options[0])?options.shift():''
const [mode,draft,...rest]=options
if(op!=='init'||!target||(mode && mode!=='--factual')||rest.length||(type==='--ricks-film'&&mode))
  throw Error('Usage: node three.mjs init NEW_DIRECTORY [--ricks] [--factual [SELECTION.json]] | init NEW_DIRECTORY --ricks-film')
const root=resolve(target)
const d=draft?JSON.parse(readFileSync(draft,'utf8')):null
if (draft && (!d?.timing || !d?.evidence?.length || !['event','explanation'].includes(d.kind)))
  throw Error('Expected facts.mjs select output')
// A Funny Clyde story is made as a Photorealistic film, never on the Ricks bridge.
if (type && d?.format === 'funny')
  throw Error('A Funny Clyde selection opens a Photorealistic project. Leave out '+type)
// Story type. A selected Ricks story brings its own choice. Each layer adds to the one before it.
const ricks=!!type||d?.look==='ricks'
const layers=['three',...(ricks?['ricks']:[]),...(type==='--ricks-film'?['ricks-film']:[])]
mkdirSync(root)
for(const layer of layers)cpSync(fileURLToPath(new URL('../assets/'+layer+'/',import.meta.url)),root,{recursive:true})
if (mode) {
  const p={
    kind:d?.kind??'explanation',question:d?.mystery??'',change:'',heldConstant:'',
    result:d?.reveal??'',callback:d?.timing.continuity??'',limits:'',take:'',words:'',
    before:null,test:null,after:null,reaction:null,
    sources:d?.evidence??[]
  }
  const timing=d?.timing??{fps:30,durationInFrames:1950,title:'',throughline:'',continuity:'',scenes:[],phrases:[],review:[]}
  // Step 4 · world generation starts photoreal. Fill it from references and world.mjs before npm run check.
  const world={look:'photoreal',place:'',period:'',date:'',time:'',sun:null,scale:'metre',reference:'',reconstruction:'',assets:[]}
  const file=join(root,'assets','timing.json')
  // A Ricks fable is invented, so it has no factual proof to stage. Its sources stay in direction.json.
  const {vignette,captionStyle}=JSON.parse(readFileSync(file,'utf8'))
  const own=ricks?{vignette,captionStyle,world:{look:'ricks'}}:{world:timing.world??world,proof:p}
  writeFileSync(file,JSON.stringify({...timing,...own},null,2)+'\n')
  if(d) writeFileSync(join(root,'direction.json'),JSON.stringify(d,null,2)+'\n')
}
console.log('Created',ricks?'Ricks':'Three.js','project at',root)
console.log(ricks?'Read references/ricks.md in the skill. Run npm ci and npm run check, then replace the '+(type==='--ricks-film'?'example film.':'sample shot.'):mode?'Complete the world (Step 4) and factual plan, and replace the sample shots before running npm run check.':'Run npm ci and npm run check. Read README.md before replacing the short rig test.')
