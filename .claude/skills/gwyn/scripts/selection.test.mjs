import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
test('A factual project carries the approved topic to the plan. Classic test remains available.',()=>{
  const root=mkdtempSync(join(tmpdir(),'gwyn-transfer-'))
  const run=(...args)=>execFileSync(process.execPath,[fileURLToPath(new URL('./three.mjs', import.meta.url)),'init',...args],{stdio:'pipe'})
  const read=p=>JSON.parse(readFileSync(join(p,'assets','timing.json')))
  try{
    let d=join(root,'d.json'),t=join(root,'test'),a=join(root,'a'),b=join(root,'b')
    run(t);assert.ok(read(t).demo);assert.equal(read(t).world.look,'photoreal')
    run(a,'--factual');assert.equal(read(a).durationInFrames,1950);assert.equal(read(a).proof.test,null)
    assert.equal(read(a).world.look,'photoreal');assert.equal(read(a).world.scale,'metre');assert.deepEqual(read(a).world.assets,[])
    writeFileSync(d,JSON.stringify({title:'Clock',kind:'event',timing:{durationInFrames:600},evidence:[{claim:'x'}],mystery:'How?'}))
    run(b,'--factual',d);assert.equal(read(b).proof.question,'How?');assert.equal(read(b).durationInFrames,600)
    assert.throws(()=>run(b))
    assert.throws(()=>run(join(root,'bad'),'--unknown'))
  } finally {rmSync(root,{force:true,recursive:true})}
})
