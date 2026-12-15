import { aerialPerspective } from './atmosphere.js';
import { sunlight } from '../world/land.js';
import { highlightPass } from './diffusion.js';
import { url } from '../core/resources.js';
import { sceneScale } from './quality.js';
import * as T from 'three';

// The camera feeds a display-referred RGB signal to the receiver. Only the
// video has limited bandwidth. The flight controller adds its own sharp OSD.
function makeReceiver(renderer, quad, ortho, screen, grade) {
  const signal = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const sensor = new T.ShaderMaterial({
    uniforms: grade.uniforms,
    vertexShader: grade.vertexShader,
    fragmentShader: grade.fragmentShader,
    defines: { FPV_SENSOR: 1 },
    toneMapped: false,
    depthTest: false,
    depthWrite: false
  });
  const u = {
    feed: { value: signal.texture },
    overlay: { value: null },
    showOSD: { value: false },
    displaySize: { value: new T.Vector2() },
    mode: { value: 0 },
    weak: { value: 0 },
    clockSec: { value: 0 }
  };
  const receiver = new T.ShaderMaterial({
    uniforms: u,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    vertexShader: grade.vertexShader,
    fragmentShader: `varying vec2 px;
   uniform sampler2D feed,overlay;
   uniform vec2 displaySize;
   uniform float mode,weak,clockSec;
   uniform bool showOSD;

   float hash21(vec2 p){
     vec3 h=fract(p.xyx*vec3(.1031,.1030,.0973));
     h+=dot(h,h.yzx+33.33);
     return fract((h.x+h.y)*h.z);
   }
   vec4 letters(vec2 st){
     if(!showOSD)return vec4(0.);
     // Keep pixel-font stems solid, interpolating only at a texel boundary.
     vec2 dim=vec2(textureSize(overlay,0));
     // Preserve the PAL glyph aspect on narrow displays. Anchor the three
     // independent instrument regions to the upper edge, reticle and lower
     // edge so the virtual sticks keep the center of the view clear.
     float fit=min(1.,displaySize.x/(displaySize.y*1.30));
     if(fit<1.){
       float anchor=st.y<.25?.10:(st.y>.75?.90:.50);
       st.y=anchor+(st.y-anchor)/fit;
       if(st.y<0.||st.y>1.|| (anchor<.25&&st.y>.25) ||
          (anchor>.75&&st.y<.75) || (anchor==.5&&abs(st.y-.5)>.25))
         return vec4(0.);
     }
     vec2 at=st*dim-.5;
     vec2 edge=.5*min(vec2(1.),dim/(displaySize*vec2(1.,fit)));
     vec2 uv=(floor(at)+.5+smoothstep(.5-edge,.5+edge,fract(at)))/dim;
     return texture2D(overlay,uv);
   }
   float band(float y,float center,float width){
     float d=abs(fract(y-center+.5)-.5);
     return 1.-smoothstep(.0,width,d);
   }
   vec3 decode(vec2 uv,float loss,float tear,float flutter){
     const vec3 lum=vec3(.299,.587,.114);
     const vec2 dx=vec2(1./720.,0.);
     vec3 c=texture2D(feed,uv).rgb;
     vec3 a=texture2D(feed,uv-1.15*dx).rgb;
     vec3 b=texture2D(feed,uv+1.15*dx).rgb;
     vec3 tail=texture2D(feed,uv-(3.1+1.6*tear)*dx).rgb;
     vec3 lead=texture2D(feed,uv+2.85*dx).rgb;
     // PAL luma keeps the edge, chroma is horizontally averaged and delayed.
     float y=dot(.78*c+.11*(a+b),lum);
     vec3 low=.24*c+.29*a+.21*b+.16*tail+.10*lead;
     vec3 chroma=low-vec3(dot(low,lum));
     float echo=dot(tail,lum)-y;
     y+=echo*(.025+.055*loss+.16*tear);
     y=(y-.46)*1.045+.46;
     chroma*=1.035-.17*loss-.56*tear;
     chroma+=vec3(.44,-.34,.60)*flutter*(.45*echo+.026)*(.07+loss*.44+tear);
     return vec3(y)+chroma;
   }
   void main(){
     vec4 glyph=vec4(0.);
     if(mode<.5){
       glyph=letters(px);
       gl_FragColor=vec4(texture2D(feed,px).rgb*(1.-glyph.a)+glyph.rgb,1.);
       return;
     }
     float loss=mode>1.5?.62+.38*weak:.045+.67*weak;
     float field=floor(clockSec*50.);
     float line=floor(px.y*576.);
     float row=hash21(vec2(line,field));
     float flutter=2.*row-1.;
     float phase=clockSec*.186+.052*sin(clockSec*2.13);
     float hum=band(px.y,phase,.046+.031*loss);
     float rip=band(px.y,.71-.84*phase,.009+.014*loss);
     float tear=loss*loss*max(hum,rip)*(.38+.62*row);
     float burst=tear*smoothstep(.39,.95,hash21(vec2(line+193.,field)));
     // Mild camera barrel distortion precedes the receiver's horizontal sync.
     vec2 d=px-.5;
     vec2 uv=.5+d*(.946+.108*dot(d,d));
     float jitter=(.075+.51*loss)*flutter+(.035+.27*loss)*sin(line*.14+field*.39);
     uv.x+=(jitter+tear*(4.2*flutter+2.9*hum-4.1*rip)+3.3*burst)/720.;
     vec3 rgb=decode(uv,loss,tear,flutter);
     vec2 cell=floor(px*vec2(864.,576.));
     float snow=hash21(cell+vec2(13.,3.)*field)-.5;
     float speck=hash21(vec2(floor(cell.x*.31)+field*3.,line+field));
     float streak=smoothstep(.965,1.,speck);
     rgb+=burst*(snow*.74+flutter*.13)+streak*tear*.52;
     // Inject the lettering into the video before horizontal sync jitter.
     // Keep it independent of camera optics and share the signal dropout.
     vec2 osdUV=px+vec2((jitter+tear*(4.2*flutter+2.9*hum-4.1*rip)+3.3*burst)/720.,0.);
     vec2 offset=vec2(.64/720.,0.);
     glyph=.73*letters(osdUV)+.17*letters(osdUV-offset)+.10*letters(osdUV+offset);
     glyph*=1.-.52*burst;
     rgb=rgb*(1.-glyph.a)+glyph.rgb*.965;
     // Through the same link, with reduced snow over the flight instruments.
     float scan=cos(px.y*1809.55737)*smoothstep(420.,740.,displaySize.y);
     float veil=1.-.65*glyph.a;
     rgb*=1.-(.5+.5*scan)*(.059+.037*loss)*veil;
     rgb+=veil*(snow*(.037+.139*loss*loss+.38*tear)+flutter*(.005+.035*loss));
     gl_FragColor=vec4(clamp(rgb,0.,1.),1.);
   }`
  });
  let revision = -1;
  return (size, video) => {
    const { mode = 0, noise = 0, time = 0, osd } = video;
    signal.setSize(mode ? Math.min(size.x, 720) : size.x, mode ? Math.min(size.y, 576) : size.y);
    u.displaySize.value.copy(size);
    u.mode.value = mode;
    u.weak.value = T.MathUtils.clamp(noise, 0, 1);
    u.clockSec.value = time % 2048;
    u.showOSD.value = !!osd;
    if (osd && revision !== video.revision) {
      revision = video.revision;
      if (u.overlay.value?.image !== osd) {
        u.overlay.value?.dispose();
        const t = new T.CanvasTexture(osd);
        t.generateMipmaps = false;
        t.minFilter = t.magFilter = T.LinearFilter;
        t.premultiplyAlpha = true;
        u.overlay.value = t;
      }
      u.overlay.value.needsUpdate = true;
    }
    quad.material = sensor;
    renderer.setRenderTarget(signal);
    renderer.render(screen, ortho);
    quad.material = receiver;
    renderer.setRenderTarget(null);
    renderer.render(screen, ortho);
    quad.material = grade;
  };
}

export function makeLens(renderer, scene, camera, clouds) {
  const full = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const size = new T.Vector2();
  const capable = renderer.extensions.has('EXT_color_buffer_float');
  const buffer = new T.WebGLRenderTarget(1, 1, {
    type: capable ? T.HalfFloatType : T.UnsignedByteType,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    samples: capable ? 4 : 0
  });
  const u = {
    weatherMap: { value: clouds },
    toward: { value: sunlight },
    nearHalo: { value: null },
    wideHalo: { value: null },
    sunShadow: { value: null },
    shadowClip: { value: new T.Matrix4() },
    eyeMatrix: { value: camera.matrixWorld },
    strength: { value: 0 },
    focus: { value: 0 },
    beauty: { value: buffer.texture },
    zMap: { value: buffer.depthTexture },
    frame: { value: new T.Vector2() },
    lens: { value: new T.Vector3() },
    amt: { value: 1 }
  };
  const mat = new T.ShaderMaterial({
    uniforms: u,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 px;
 void main(){px=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `uniform sampler2D beauty,zMap,nearHalo,wideHalo;
 #ifdef FPV_SENSOR
   #include <tonemapping_pars_fragment>
 #endif
 uniform vec2 frame;
 uniform vec3 lens;
 uniform float amt,focus,strength;
 uniform highp sampler2DShadow sunShadow;
 uniform mat4 shadowClip,eyeMatrix;
 ${aerialPerspective}
 varying vec2 px;
 float metric(vec2 p){
   float z=texture2D(zMap,p).x;
   return lens.x*lens.y/max(.00001,lens.x+(1.-z)*(lens.y-lens.x));
 }
 float surface(float z,float scale,vec2 offset){
   float d=(z-metric(px+offset*frame))/scale;
   return clamp((d-.039)*1.41,-.92,1.)*(1.-smoothstep(.86,4.9,abs(d)));
 }
 void main(){
   vec3 col=texture2D(beauty,px).rgb;
   float z=metric(px),occ=0.;
   float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
   float phase=grain*2.4;
   vec2 dir=vec2(cos(phase),sin(phase));
   vec3 focal=col;
   float disk=focus>10.?clamp(40.*(1./z-1./focus),0.,4.):focus<0.?2.24*(1.-smoothstep(11.,24.,z)):0.;
   disk*=.000946/frame.y;
   for(int j=0;j<10;j++){
    if(disk>.16)focal+=texture2D(beauty,px+dir*disk*sqrt(.05+.1*float(j))*frame).rgb;
    float rad=(float(j)+1.)*.1;
    vec2 stepPx=(1.55+rad*rad*22.)*dir;
    float scale=length(stepPx)*z*frame.y*lens.z;
    float a=surface(z,scale,stepPx);
    float b=surface(z,scale,-stepPx);
    occ+=max(.0,a+b);

    dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
   }
   float loss=min(.56,occ*.078)*(1.-smoothstep(62.,410.,z));
   if(disk>.16)col=focal/11.;
   col*=1.-loss*amt;
   vec3 eyeD=mat3(eyeMatrix)*vec3((px-.5)*vec2(frame.y/frame.x,1.)*lens.z,-1.);
   col=airLight(col,eyeD,z,lens.y);
   if(strength>.001){
     float reach=min(focus>10.?63.:11.,z);
     vec3 start=(shadowClip*eyeMatrix[3]).xyz;
     vec3 march=(shadowClip*vec4(eyeD,0.)).xyz*reach/18.;
     float sunshine=0.;
     for(int i=0;i<18;i++){
       vec3 l=start+march*(float(i)+grain);
       if(all(lessThan(abs(l.xy-.5),vec2(.497)))&&l.z<1.&&l.z>.0)
        sunshine+=texture(sunShadow,l);
     }
     float intoSun=max(.0,dot(normalize(eyeD),toward));
     float d=reach*strength;
     col=col*exp(-.0027*d)+vec3(.54,.639,.748)*.000271*d;
     col+=vec3(1.,.783,.459)*sunshine*d*.000034*(.85+3.3*pow(intoSun,3.));
   }
   // Filter the large halo again at its native texel scale.
   vec2 haloStep=.81/vec2(textureSize(wideHalo,0));
   vec3 bloom=texture2D(wideHalo,px+haloStep).rgb+texture2D(wideHalo,px-haloStep).rgb+
    texture2D(wideHalo,px+vec2(haloStep.x,-haloStep.y)).rgb+texture2D(wideHalo,px+vec2(-haloStep.x,haloStep.y)).rgb;
   col+=vec3(1.,.94,.859)*(.049*texture2D(nearHalo,px).rgb+.019*bloom);
   // Separate cool shade and warm direct light without tinting the sky.
   float light=dot(col,vec3(.2126,.7152,.0722));
   float shade=(1.-smoothstep(.015,.155,light))*(1.-smoothstep(40.,146.,z));
   col*=mix(vec3(1.),vec3(.91,1.016,1.113),shade);
   vec2 e=2.*px-1.;
   col*=1.-.111*dot(e,e)*amt;
   col=mix(vec3(dot(col,vec3(.27,.56,.17))),col,1.-.106*amt);
   col*=mix(vec3(1.023,1.,.977),vec3(1.),smoothstep(23.,110.,z));
   #ifdef FPV_SENSOR
     // Three disables screen tone mapping for offscreen targets.
     gl_FragColor=sRGBTransferOETF(vec4(ACESFilmicToneMapping(col),1.));
   #else
     gl_FragColor=vec4(col,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   #endif
   vec3 seed=fract(gl_FragCoord.xyx*vec3(.12337,.10486,.10943));
   seed+=dot(seed,seed.yzx+32.71);
   float noiseV=fract((seed.x+seed.y)*seed.z);
   gl_FragColor.rgb+=((noiseV-.5)*.008+vec3(.01,.016,.019))*amt;
   gl_FragColor.rgb=mix(gl_FragColor.rgb,(gl_FragColor.rgb-.385)*1.04+.385,amt);
 }`
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), mat);
  full.add(quad);
  const diffusion = highlightPass(renderer, full, ortho, quad, buffer);
  u.nearHalo.value = diffusion.narrow;
  u.wideHalo.value = diffusion.wide;
  let receive;
  return function expose(far, sun, dist, inside, video = null) {
    if (!video && (!capable || far)) {
      renderer.render(scene, camera);
      return;
    }
    renderer.getDrawingBufferSize(size);
    const scale = sceneScale(size.x, size.y, video?.mode);
    buffer.setSize(Math.max(1, Math.floor(size.x * scale)), Math.max(1, Math.floor(size.y * scale)));
    u.frame.value.set(1 / buffer.width, 1 / buffer.height);
    u.lens.value.set(camera.near, camera.far, 2 * Math.tan((camera.fov * Math.PI) / 360));
    u.amt.value = 0.974;
    u.focus.value = dist < 58 && dist > 25 ? dist * 0.96 : dist > 11 && dist < 16 ? -1 : 0;
    u.strength.value = sun.castShadow && camera.position.length() < 70 ? (inside ? 1.23 : 0.72) : 0;
    renderer.setRenderTarget(buffer);
    renderer.render(scene, camera);
    diffusion.draw();
    renderer.setRenderTarget(null);
    u.sunShadow.value = sun.shadow.map?.depthTexture;
    u.shadowClip.value.copy(sun.shadow.matrix);
    if (video) {
      receive ??= makeReceiver(renderer, quad, ortho, full, mat);
      receive(size, video);
    } else renderer.render(full, ortho);
  };
}
export function facade(renderer, scene, house, room, car) {
  if (BAKE_REFLECTION) {
    const cube = new T.WebGLCubeRenderTarget(512, {
      type: T.HalfFloatType,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter
    });
    const mirror = new T.CubeCamera(0.16, 34040, cube);
    mirror.position.set(-11.82, 2.06, -3.7);
    const before = house.visible,
      model = room?.visible;
    house.visible = false;
    if (room) room.visible = false;
    mirror.update(renderer, scene);
    house.visible = before;
    if (room) room.visible = model;
    // Pixel rows are already in WebGL cubemap order. Preserve them on upload
    // and encode highlights up to 8.0 in the square root domain.
    const pixels = new Uint16Array(512 * 512 * 4);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const frame = ctx.createImageData(512, 512);
    const faces = [];
    for (let face = 0; face < 6; face++) {
      renderer.readRenderTargetPixels(cube, 0, 0, 512, 512, pixels, face);
      for (let i = 0; i < pixels.length; i++) {
        frame.data[i] =
          i % 4 === 3 ? 255 : Math.sqrt(Math.max(0, T.DataUtils.fromHalfFloat(pixels[i])) / 8) * 255;
      }
      ctx.putImageData(frame, 0, 0);
      faces.push(canvas.toDataURL('image/webp', 0.97));
    }
    cube.dispose();
    window.bakedFaces = faces;
    return;
  }
  const reflections = new T.CubeTextureLoader().load(
    Array.from({ length: 6 }, (_, i) => url('reflections/view-' + i + '.webp'))
  );
  reflections.colorSpace = T.NoColorSpace;
  car?.traverse((o) => {
    if (o.material?.name !== '旅行车烟色玻璃') return;
    const m = o.material;
    m.needsUpdate = true;
    m.onBeforeCompile = (s) => {
      s.uniforms.trees = { value: reflections };
      s.fragmentShader =
        'uniform samplerCube trees;\n' +
        s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
       vec3 d=normalize(-vViewPosition);
       vec3 r=inverseTransformDirection(reflect(d,normal),viewMatrix);
       vec3 outside=textureLod(trees,r,.99).rgb;outside=8.*outside*outside;
       float f=pow(1.-abs(dot(d,normal)),3.);
       outgoingLight=mix(outgoingLight*.29,outside*vec3(.47,.568,.601),.464+f*.471);
       diffuseColor.a=.717+.26*f;
       #include <opaque_fragment>`
        );
    };
  });
  house.traverse((o) => {
    if (!o.isMesh || !o.material.userData.facade) return;
    const m = o.material;
    m.onBeforeCompile = (s) => {
      s.uniforms.cabinView = { value: reflections };
      s.fragmentShader =
        'uniform samplerCube cabinView;\n' +
        s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
       vec3 d=normalize(-vViewPosition);
       vec3 r=inverseTransformDirection(reflect(d,normal),viewMatrix);
       vec3 outside=textureLod(cabinView,r,.76).rgb;outside=8.*outside*outside;
       float fresnel=pow(1.-abs(dot(d,normal)),3.);
       outgoingLight=mix(outgoingLight*.273,outside*vec3(.733,.877,.919),.796+fresnel*.202);
       diffuseColor.a=min(.94,diffuseColor.a*1.59+.132+.41*fresnel);
       if(cameraPosition.x> -26.15 && cameraPosition.x<2.28 && cameraPosition.z> -2.97 && cameraPosition.z<12.02 && cameraPosition.y<5.)diffuseColor.a=.091;
       #include <opaque_fragment>`
        );
    };
    m.needsUpdate = true;
  });
}

export function reflectLake(renderer, scene, camera, elevation) {
  const plane = new T.Plane(),
    clip = new T.Vector4(),
    corner = new T.Vector4();
  const lake = scene.getObjectByName('镜湖'),
    rCam = new T.PerspectiveCamera();
  const frame = new T.WebGLRenderTarget(980, 560, {
    type: renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType
  });
  const X = new T.Matrix4(),
    ahead = new T.Vector3(),
    go = { value: 0 },
    material = lake.material;
  // One small periodic spectrum is shared by both short-wave layers. Store
  // slopes in RG and elevation in B. Mipmaps filter the chop at grazing angles.
  const n = 128,
    field = new Float32Array(n * n),
    data = new Uint8Array(4 * n * n);
  const { sin, cos } = Math;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const a = (x * Math.PI * 2) / n,
        b = (y * Math.PI * 2) / n;
      const u = a + 0.16 * sin(2 * b + a) + 0.084 * cos(4 * a - 3 * b);
      field[x + n * y] =
        sin(7 * u + 2 * b) +
        0.53 * cos(11 * u - 4 * b) +
        0.42 * sin(17 * u + 3 * b + sin(7 * b)) +
        0.19 * cos(27 * u - 9 * b);
    }
  const at = (x, y) => field[(x & (n - 1)) + n * (y & (n - 1))];
  const encode = (x) => Math.round(127.5 + 127.5 * Math.min(1, Math.max(-1, x)));
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = 4 * (x + n * y);
      data[i] = encode(0.45 * (at(x + 1, y) - at(x - 1, y)));
      data[i + 1] = encode(0.62 * (at(x, y + 1) - at(x, y - 1)));
      data[i + 2] = encode(at(x, y) * 0.46);
      data[i + 3] = 255;
    }
  const waves = new T.DataTexture(data, n, n);
  waves.wrapS = waves.wrapT = T.RepeatWrapping;
  waves.magFilter = T.LinearFilter;
  waves.minFilter = T.LinearMipmapLinearFilter;
  waves.generateMipmaps = true;
  waves.needsUpdate = true;
  const seconds = { value: 0 };
  const shared = `varying vec4 Pwater;
    varying vec2 surf;
    varying vec2 swell;
    varying float depthM;
    uniform float lakeTime;
  `;
  lake.receiveShadow = true;
  material.onBeforeCompile = (s) => {
    s.uniforms.valleyImage = { value: frame.texture };
    s.uniforms.mirrorMatrix = { value: X };
    s.uniforms.activeLake = go;
    s.uniforms.lakeTime = seconds;
    s.uniforms.waveTile = { value: waves };
    s.vertexShader =
      shared +
      'attribute float bottom; uniform mat4 mirrorMatrix;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `
        surf=position.xz;
        // Long, low waves travel on two headings. Shoals damp the displacement.
        vec2 k1=vec2(.148,-.074);
        vec2 k2=vec2(.062,.191);
        float a=dot(k1,surf)-lakeTime*.94;
        float b=dot(k2,surf)-lakeTime*1.29;
        float damping=.19+.81*smoothstep(.0,6.,bottom);
        transformed.y=(.089*sin(a)+.047*sin(b))*damping;
        swell=(.089*cos(a)*k1+.047*cos(b)*k2)*damping;
        depthM=bottom+transformed.y;
        Pwater=mirrorMatrix*modelMatrix*vec4(transformed,1.);
        #include <project_vertex>`
      );
    s.fragmentShader =
      shared +
      'uniform sampler2D valleyImage, waveTile; uniform float activeLake;\n' +
      s.fragmentShader
        .replace(
          '#include <shadowmap_pars_fragment>',
          '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>'
        )
        .replace(
          '#include <opaque_fragment>',
          `
        vec3 eye=normalize(vViewPosition);
        float rangeM=length(vViewPosition);
        vec2 wind=mat2(.8,.6,-.6,.8)*surf;
        vec2 crossWind=mat2(.96,-.28,.28,.96)*surf;
        vec3 gust=texture2D(waveTile,wind*vec2(.0029,.0013)-vec2(.0031,.0015)*lakeTime).rgb;
        vec3 chop=texture2D(waveTile,wind*.067-gust.rg*.12-vec2(.075,.009)*lakeTime).rgb*2.-1.;
        vec3 fine=texture2D(waveTile,crossWind*.273+gust.gb*.25-vec2(.135,.022)*lakeTime).rgb*2.-1.;
        float nearBank=1.-smoothstep(.5,9.,depthM);
        // Short ripples disappear into the mip chain in an aerial view.
        // Longer wind rows keep their direction and break up distant reflections.
        vec3 rows=texture2D(waveTile,wind*vec2(.0084,.0049)+gust.rg*.097-vec2(.011,.004)*lakeTime).rgb*2.-1.;
        float breeze=.43+1.05*gust.b+.18*nearBank;
        vec2 slope=swell+breeze*(mat2(.8,-.6,.6,.8)*(chop.rg*.097+rows.rg*.055)+mat2(.96,.28,-.28,.96)*fine.rg*.054);
        vec3 waterN=mat3(viewMatrix)*normalize(vec3(-slope.x,1.,-slope.y));
        float cosine=clamp(dot(waterN,eye),0.,1.);
        float fresnel=.022+.978*pow(1.-cosine,4.92);
        float sunlit=getShadowMask();
        // Project the perturbed ray into the existing reflection, rotating the
        // ripples with the FPV camera when the quad banks.
        vec3 reflected=reflect(-eye,waterN);
        vec3 flatRay=reflect(-eye,viewMatrix[1].xyz);
        vec2 coord=vec2(.5)+.5*Pwater.xy/max(.01,Pwater.w);
        float nearView=1.-smoothstep(84.,770.,rangeM);
        vec2 distortion=(reflected.xy-flatRay.xy)*(.094+.076*nearView);
        vec2 uv=clamp(coord+distortion,.002,.998);
        vec2 smear=normalize(viewMatrix[1].xy+vec2(.0001))*mix(.0045,.0014,nearView);
        vec3 lakeView=texture2D(valleyImage,uv).rgb*.52+.24*(texture2D(valleyImage,uv+smear).rgb+texture2D(valleyImage,uv-smear).rgb);
        vec3 sky=mix(vec3(.115,.287,.371),lakeView,activeLake);
        float h=max(0.,depthM+.092*chop.b+.047*fine.b);
        vec3 bottomTint=mix(vec3(.113,.102,.063),vec3(.029,.121,.105),smoothstep(0.,1.8,h));
        vec3 depthTint=mix(bottomTint,vec3(.008,.053,.065),smoothstep(.8,8.,h));
        vec3 through=depthTint*(.38+.62*sunlit)*(.81+.26*gust.b+.11*chop.b+.1*rows.b);
        float rough=.11+.15*gust.b;
        outgoingLight=mix(through,sky*vec3(.75,.87,.898),.043+(1.-rough)*fresnel);
        // Isolated, moving crests in the shoals. Avoid a solid shoreline band.
        float strand=1.-smoothstep(.018,.17,abs(h-.23-.095*chop.b));
        float foam=strand*smoothstep(.1,.62,fine.b+.49*chop.b+.45*gust.r);
        outgoingLight+=vec3(.176,.204,.187)*foam*nearView;
        #if NUM_DIR_LIGHTS > 0
          vec3 halfSun=normalize(eye+directionalLights[0].direction);
          float glint=clamp(dot(waterN,halfSun),.0,1.);
          outgoingLight+=vec3(1.,.89,.72)*(.056*pow(glint,85.)+.96*pow(glint,1400.))*nearView*sunlit;
        #endif
        #include <opaque_fragment>`
        );
  };
  return () => {
    seconds.value = performance.now() * 0.001;
    const p = camera.position;
    const visible = Math.hypot(p.x + 742, p.z + 675) < 840 && p.y > elevation && p.y < 550;
    go.value = visible ? 1 : 0;
    if (!visible) return;
    rCam.position.set(p.x, elevation * 2 - p.y, p.z);
    camera.getWorldDirection(ahead);
    ahead.y *= -1;
    rCam.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    rCam.up.y *= -1;
    rCam.lookAt(ahead.add(rCam.position));
    rCam.updateMatrixWorld();
    rCam.near = camera.near;
    rCam.far = camera.far;
    rCam.projectionMatrix.copy(camera.projectionMatrix);
    X.multiplyMatrices(rCam.projectionMatrix, rCam.matrixWorldInverse);
    // Oblique near plane. The reflected camera must not see the lake bed or
    // submerged portions of pier posts through the water.
    plane.normal.set(0, 1, 0);
    plane.constant = -elevation;
    plane.applyMatrix4(rCam.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const projection = rCam.projectionMatrix.elements;
    corner.set(
      Math.sign(clip.x) / projection[0],
      Math.sign(clip.y) / projection[5],
      -1,
      (1 + projection[10]) / projection[14]
    );
    const divisor = clip.dot(corner);
    if (divisor > 0.0001) {
      clip.multiplyScalar(2 / divisor);
      projection[2] = clip.x;
      projection[6] = clip.y;
      projection[10] = clip.z + 1;
      projection[14] = clip.w;
    }
    rCam.projectionMatrixInverse.copy(rCam.projectionMatrix).invert();
    lake.visible = false;
    renderer.setRenderTarget(frame);
    renderer.render(scene, rCam);
    renderer.setRenderTarget(null);
    lake.visible = true;
  };
}
