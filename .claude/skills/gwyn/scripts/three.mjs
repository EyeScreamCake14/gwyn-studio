#!/usr/bin/env node
import {mkdirSync,cpSync,readdirSync,readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join,resolve} from 'node:path'
const [op,target,mode,draft,...rest]=process.argv.slice(2)
if(op!=='init'||!target||(mode && mode!=='--factual')||rest.length)
  throw Error('Usage: node three.mjs init NEW_DIRECTORY [--factual [SELECTION.json]]')
const root=resolve(target), src=fileURLToPath(new URL('../assets/three/',import.meta.url))
const d=draft?JSON.parse(readFileSync(draft,'utf8')):null
if (draft && (!d?.timing || !d?.evidence?.length || !['event','explanation'].includes(d.kind)))
  throw Error('Expected facts.mjs select output')
mkdirSync(root)
for(const file of readdirSync(src))cpSync(join(src,file),join(root,file),{recursive:true,force:false,errorOnExist:true})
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
  writeFileSync(join(root,'assets','timing.json'),JSON.stringify({...timing,world:timing.world??world,proof:p},null,2)+'\n')
  if(d) writeFileSync(join(root,'direction.json'),JSON.stringify(d,null,2)+'\n')
}
console.log('Created Three.js project at',root)
console.log(mode?'Complete the world (Step 4) and factual plan, and replace the sample shots before running npm run check.':'Run npm ci and npm run check. Read README.md before replacing the short rig test.')
