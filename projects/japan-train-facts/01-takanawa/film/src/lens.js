import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { Vector2 } from 'three'
import { focusAt } from './focus.js'

export const lensQuality = (dof) =>
  dof && (dof.quality ?? (typeof dof.focus === 'number' ? 'legacy' : 'cinematic'))

// Visible-depth approximation. The local disc always gets a full sample budget,
// even when the maximum allowed blur is much larger. A second disc gathers
// foreground coverage independently so a blurred near edge can cross a sharp plane.
const cinematic = `varying vec2 tex;
 uniform sampler2D tDiffuse,depthMap;
 uniform vec2 size, planes;
 uniform float focus,blur,limit;
 float distanceAt(vec2 p){
  float d=texture2D(depthMap,p).x;
  return planes.x*planes.y/(planes.x+(1.-d)*(planes.y-planes.x));
 }
 float radius(float z){return min(limit,blur*abs(1.-focus/z))*size.x/720.;}
 void main(){
  vec3 base=texture2D(tDiffuse,tex).rgb;
  float center=distanceAt(tex), r=radius(center), extent=limit*size.x/720.;
  if(extent<.25 || blur==0.){gl_FragColor=vec4(base,1.);return;}
  // Fetch color and nearest-filtered depth from the same texel. Bilinear
  // color sampling here would sneak a sharp neighbor across a depth edge.
  vec3 sum=base, front=vec3(0.);
  float weight=1., coverage=0.;
  if(r>.25){
   for(int i=0;i<48;i++){
    float k=float(i)+.5, a=k*2.39996323, d=r*sqrt(k/48.);
    vec2 uv=(floor(tex*size+vec2(cos(a),sin(a))*d)+.5)/size;
    float z=distanceAt(uv);
    // Never pull hidden background over the silhouette of a nearer surface.
    float same=1.-smoothstep(.008,.025,abs(1.-z/center));
    float covers=1.-smoothstep(radius(z)-.5,radius(z)+.5,d);
    float w=same*covers;
    sum+=w*texture2D(tDiffuse,uv).rgb; weight+=w;
   }
  }
  // Uniform radial steps sample fine silhouettes. The 2*t factor accounts
  // for the increasing area of the annuli. No per-frame jitter.
  for(int i=0;i<48;i++){
   float k=float(i)+.5, a=k*2.39996323+1.2, t=k/48., d=extent*t;
   vec2 uv=(floor(tex*size+vec2(cos(a),sin(a))*d)+.5)/size;
   float z=distanceAt(uv);
   if(z>=center || z>=focus)continue;
   float c=radius(z);
   if(c<=.25 || d>c+.5)continue;
   float nearWeight=smoothstep(.008,.025,1.-z/center);
   float w=nearWeight*(1.-smoothstep(c-.5,c+.5,d))*smoothstep(.25,1.,c);
   w*=2.*t*extent*extent/max(c*c,1.);
   front+=w*texture2D(tDiffuse,uv).rgb; coverage+=w;
  }
  vec3 local=mix(base,sum/weight,smoothstep(.25,1.,r));
  gl_FragColor=vec4(mix(local,front/max(coverage,.0001),min(coverage/48.,1.)),1.);
 }`

// All radii use pixels at 720 wide. Reconstruct eye distance from perspective depth.
export function lensPass(camera, w, h, dof) {
  const { focus, blur, max } = dof
  const pass = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      depthMap: { value: null },
      size: { value: new Vector2(w, h) },
      planes: { value: new Vector2(camera.near, camera.far) },
      focus: { value: typeof focus === 'number' ? focus : camera.near },
      blur: { value: blur },
      limit: { value: max },
    },
    vertexShader: `varying vec2 tex;
 void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:
      lensQuality(dof) === 'cinematic'
        ? cinematic
        : `varying vec2 tex;
 uniform sampler2D tDiffuse,depthMap;
 uniform vec2 size, planes;
 uniform float focus, blur,limit;
 float distanceAt(vec2 p){
  float d=texture2D(depthMap,p).x;
  return planes.x*planes.y/(planes.y-d*(planes.y-planes.x));
 }
 float radius(float z){return min(limit,blur*abs(1.-focus/z))*size.x/720.;}
 void main(){
  float center=distanceAt(tex), r=radius(center);
  vec3 base=texture2D(tDiffuse,tex).rgb, front=vec3(0.);
  float weight=1.,coverage=0., extent=limit*size.x/720.;
  for(int i=0;i<48;i++){
   float k=float(i)+.5,a=k*2.39996323,d=extent*sqrt(k/48.);
   vec2 uv=tex+vec2(cos(a),sin(a))*d/size;
   float z=distanceAt(uv),c=radius(z);
   if(d>c)continue;
   vec3 sampleColor=texture2D(tDiffuse,uv).rgb;
   if(z<center*.98 && z<focus){
    float area=extent*extent/max(c*c,1.);
    front+=area*sampleColor;coverage+=area;
   }else if(d<=r && (z<center*1.02||center>=focus)){
    base+=sampleColor;weight++;
   }
  }
  gl_FragColor=vec4(mix(base/weight,front/max(coverage,.0001),min(coverage/48.,1.)),1.);
 }`,
  })
  pass.setLens = (options, scene, frame) => {
    pass.uniforms.focus.value = focusAt(options.focus, scene, camera, frame)
    pass.uniforms.blur.value = options.blur
    pass.uniforms.limit.value = options.max
  }
  const draw = pass.render.bind(pass)
  pass.render = (renderer, write, read, ...args) => {
    pass.uniforms.depthMap.value = read.depthTexture
    pass.uniforms.planes.value.set(camera.near, camera.far)
    draw(renderer, write, read, ...args)
  }
  return pass
}
