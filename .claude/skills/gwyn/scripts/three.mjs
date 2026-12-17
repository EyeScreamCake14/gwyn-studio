#!/usr/bin/env node
import {mkdirSync,cpSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join,resolve} from 'node:path'
const [op,target,...rest]=process.argv.slice(2)
if(op!=='init'||!target||rest.length) throw Error('Usage: node three.mjs init NEW_DIRECTORY')
const root=resolve(target), src=fileURLToPath(new URL('../assets/three/',import.meta.url))
mkdirSync(root)
for(const file of readdirSync(src))cpSync(join(src,file),join(root,file),{recursive:true,force:false,errorOnExist:true})
console.log('Created Three.js project at',root)
console.log('Run npm ci and npm run check. Read README.md before replacing the short rig test.')
