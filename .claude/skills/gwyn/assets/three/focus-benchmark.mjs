// A local, synthetic test chart with and without tracked focus. No project images or network.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { pathToFileURL, fileURLToPath } from 'node:url'
import * as T from 'three'

const modern = existsSync(new URL('./src/focus.js', import.meta.url))
const staticBest = (zs) => zs.reduce((s, z) => s + 1 / z, 0) / zs.reduce((s, z) => s + 1 / (z * z), 0)
const mean = (values) => values.reduce((s, x) => s + x, 0) / values.length

export async function numericBenchmark() {
  const lens = { blur: 16, max: 64 }
  // Clamp cannot engage for any fixed focus in [2,8]. Differentiating squared
  // blur gives the least-squares constant sum(1/z) / sum(1/z²).
  const zs = Array.from({ length: 241 }, (_, i) => 2 + i / 40)
  const best = staticBest(zs)
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(45, 1, 0.05, 500),
    obj = new T.Object3D()
  obj.name = 'marker'
  scene.add(obj)
  const api = modern ? await import('./src/focus.js') : null
  const radius = api?.blurRadius ?? ((z, f, p) => Math.min(p.max, p.blur * Math.abs(1 - f / z)))
  const rms = (tracked) =>
    Math.sqrt(
      mean(
        zs.map((z, i) => {
          obj.position.set(Math.sin(i / 24), 0, -z)
          const focus = tracked ? api.focusAt({ target: 'marker' }, scene, cam, i / 2) : best
          return radius(z, focus, lens) ** 2
        }),
      ),
    )
  return {
    poses: zs.length,
    width: 720,
    bestStatic: best,
    staticRMS: rms(false),
    trackedRMS: modern ? rms(true) : null,
  }
}

export async function renderedBenchmark(executablePath) {
  const { build } = await import('esbuild')
  const { default: puppeteer } = await import('puppeteer-core')
  const bundle = await build({
    stdin: {
      resolveDir: fileURLToPath(new URL('.', import.meta.url)),
      contents: `
      import * as T from 'three'
      import { bindRenderer, preloadWorld, present } from './src/photoreal.js'
      window.benchmark = async (best,modern) => {
        const width=240,height=160
        const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true})
        renderer.setSize(width,height)
        bindRenderer(renderer,width,height)
        await preloadWorld({world:{look:'stylized'}})
        const scene=new T.Scene(),cam=new T.PerspectiveCamera(50,width/height,.1,100)
        const canvas=document.createElement('canvas')
        canvas.width=width;canvas.height=height
        const ctx=canvas.getContext('2d',{willReadFrequently:true})
        const card=document.createElement('canvas')
        card.width=width;card.height=height
        const c=card.getContext('2d')
        for(let x=0;x<width;x+=2){
          c.fillStyle=x%4?'white':'black'
          c.fillRect(x,0,2,height)
        }
        const texture=new T.CanvasTexture(card)
        texture.magFilter=texture.minFilter=T.NearestFilter
        const subject=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:texture}))
        subject.name='chart'
        scene.add(subject)
        const heightAt=z=>z*2*Math.tan(25*Math.PI/180)
        function render(z,focus,quality='cinematic'){
          subject.position.z=-z
          const h=heightAt(z)
          subject.scale.set(h*width/height,h,1)
          const options={focus,blur:16,max:64}
          if(quality) options.quality=quality
          present(scene,cam,(z-2)*.5,options)
          ctx.drawImage(renderer.domElement,0,0)
          return Array.from(ctx.getImageData(40,80,160,1).data)
        }
        function contrast(pix){
          let a=0,b=0
          for(let i=0;i<pix.length;i+=4){
            if(i%16<8) a+=pix[i]; else b+=pix[i]
          }
          return Math.abs(a-b)/Math.max(1,a+b)
        }
        const tracked={target:'chart'}, depths=[2,3,4,5,6,7,8]
        // No new fields in this branch. The exact same calls run without tracked focus.
        const rows=depths.map(z=>render(z,best,null))
        const original=rows.map(contrast)
        const signatures=rows.map(p=>p.reduce((sum,x)=>(Math.imul(sum,31)+x)>>>0,0))
        if(!modern){renderer.dispose();return {original,signatures}}
        const fixed=depths.map(z=>contrast(render(z,best)))
        const sharp=depths.map(z=>contrast(render(z,tracked)))
        const a=render(5.25,tracked)
        render(2,tracked)
        const b=render(5.25,tracked)
        const pull={keys:[{frame:0,distance:2},{frame:3,distance:8}]}
        const pulled=contrast(render(8,pull))
        const legacy=contrast(render(5,best,'legacy'))
        const cinema=contrast(render(5,best))
        // Sharp red foreground in front of blue must remain red up to the edge.
        subject.material=new T.MeshBasicMaterial({color:0x0000ff})
        const occluder=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color:0xff0000}))
        occluder.scale.set(heightAt(2)*.5,heightAt(2),1)
        occluder.position.z=-2
        scene.add(occluder)
        const edge=render(8,2)
        const covered=render(8,tracked)
        const rgb=(p,x)=>p.slice((x-40)*4,(x-40)*4+3)
        scene.remove(occluder)
        subject.material=new T.MeshBasicMaterial({map:texture,depthWrite:false,alphaTest:.1})
        subject.userData.inked=true
        subject.name='ticker'
        let tickFrame
        scene.userData.photoreal={toneMapping:'neutral',exposure:1,post:false,
          ticks:[frame=>{tickFrame=frame;subject.position.z=-6;const h=heightAt(6);subject.scale.set(h*width/height,h,1)}]}
        const tickContrast=contrast(render(3.5,{target:'ticker'}))
        const enabled=subject.material.depthWrite && subject.material.alphaTest===.5
        present(scene,cam,.75,false)
        const restored=!subject.material.depthWrite && subject.material.alphaTest===.1
        renderer.dispose()
        return {original,signatures,fixed,sharp,tickFrame,tickContrast,enabled,restored,pulled,legacy,cinema,same:a.every((v,i)=>v===b[i]),
          foreground:rgb(edge,159),background:rgb(edge,162),bleed:rgb(covered,162)}
      }`,
    },
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: 'es2022',
  })
  const browser = await puppeteer.launch({
    executablePath,
    args: ['--enable-unsafe-swiftshader', '--disable-background-networking'],
    headless: true,
  })
  try {
    const page = await browser.newPage()
    await page.setOfflineMode(true)
    const errors = []
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await page.addScriptTag({ content: bundle.outputFiles[0].text })
    const best = staticBest([2, 3, 4, 5, 6, 7, 8])
    const m = await page.evaluate((best, modern) => window.benchmark(best, modern), best, modern)
    assert.deepEqual(errors, [])
    return {
      ...m,
      bestStatic: best,
      originalMean: mean(m.original),
      fixedMean: modern ? mean(m.fixed) : null,
      trackedMean: modern ? mean(m.sharp) : null,
    }
  } finally {
    await browser.close()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const chrome = process.env.GWYN_FOCUS_CHROME
  const result = { mode: modern ? 'tracking' : 'static only', numeric: await numericBenchmark() }
  if (chrome) result.rendered = await renderedBenchmark(chrome)
  console.log(JSON.stringify(result, null, 2))
}
