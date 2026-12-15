import * as T from 'three';
import { noise } from '../world/height.js';

// The height field's noise repeats every 256 units. Integer frequencies
// keep both channels continuous across the mipmapped tile boundary.
export function weatherMap() {
  const n = 256,
    data = new Uint8Array(n * n * 2);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = 2 * (x + n * y);
      data[i] = Math.round(127.5 * (noise(x, y) + 1));
      data[i + 1] = Math.round(127.5 * (noise(x + 91, y + 173) + 1));
    }
  const tile = new T.DataTexture(data, n, n, T.RGFormat);
  tile.wrapS = tile.wrapT = T.RepeatWrapping;
  tile.magFilter = T.LinearFilter;
  tile.minFilter = T.LinearMipmapLinearFilter;
  tile.generateMipmaps = true;
  tile.needsUpdate = true;
  return tile;
}

export const weather = `
uniform sampler2D weatherMap;
uniform vec3 toward;
vec2 layerUV(vec3 p,vec3 ray) {
  float h=max(0.,3350.-p.y);
  return (p.xz+ray.xz*h/max(.045,ray.y))*vec2(.0000027,.0000021)+vec2(.523,.283);
}
float vapor(vec2 p){
  mat2 rot=mat2(.8,.6,-.6,.8);
  vec2 warp=texture2D(weatherMap,p*.72).rg-.5;
  p+=warp*.0025;
  float d=.5*texture2D(weatherMap,p).r;
  p=rot*p*2.07;
  d+=.25*texture2D(weatherMap,p).g;
  p=rot*p*2.13;
  d+=.15*texture2D(weatherMap,p).r;
  p=rot*p*2.15;
  d+=.082*texture2D(weatherMap,p).g;
  return d+.048*texture2D(weatherMap,rot*p*2.07).r-.015;
}
`;

export function skyDome(toward, map) {
  const dome = new T.Mesh(
    new T.SphereGeometry(35100, 48, 23),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { toward: { value: toward }, weatherMap: { value: map } },
      vertexShader: `varying vec3 dir;
      void main(){
        dir=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position.z=gl_Position.w;
      }`,
      fragmentShader: `${weather}
      varying vec3 dir;
      void main(){
        vec3 d=normalize(dir);
        float y=max(0.,d.y);
        float ds=max(0.,dot(d,toward));
        float forwardGlow=pow(ds,7.);
        vec3 horizon=mix(vec3(.465,.664,.79),vec3(1.,.902,.702),forwardGlow);
        vec3 c=mix(horizon,vec3(.038,.149,.343),1.-exp(-4.3*y));
        vec2 st=layerUV(cameraPosition,d);
        float shape=vapor(st)+.052*(texture2D(weatherMap,st*19.3).g-.5);
        vec2 cirrus=st*vec2(4.,8.5);
        float wisps=texture2D(weatherMap,cirrus+shape*.005).g;
        c+=vec3(.082,.09,.095)*smoothstep(.48,.95,wisps)*smoothstep(.19,.75,y);
        // Estimate the thickness on the sunward side of the same cloud.
        float edge=vapor(st+toward.xz*vec2(.0015,.0022));
        float cover=smoothstep(.545,.774,shape)*smoothstep(.072,.26,y);
        float rim=smoothstep(-.06,.18,shape-edge);
        vec3 cloud=mix(vec3(.315,.421,.544),vec3(1.04,1.04,.983),rim);
        cloud+=vec3(1.,.86,.62)*forwardGlow*(.24+.40*rim);
        c=mix(c,cloud,.94*cover);
        c+=vec3(1.,.836,.598)*(.175*forwardGlow+.7*pow(ds,94.)+3.2*pow(ds,3600.)+11.*smoothstep(.999977,.99999,ds))*(1.-.84*cover);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
    })
  );
  dome.frustumCulled = false;
  // Draw behind opaque terrain so shaded sky pixels are rejected by early Z.
  dome.renderOrder = 999;
  return dome;
}

// Integrate the exponentially decreasing air density along the camera ray.
// World-space cloud coordinates are shared by the sky and its penumbra.
export const aerialPerspective = `${weather}
vec3 airLight(vec3 radiance,vec3 ray,float viewZ,float farClip){
  if(viewZ<12.||viewZ>=farClip*.99) return radiance;
  vec3 path=ray*viewZ;
  vec3 hit=eyeMatrix[3].xyz+path;
  float r=length(path);
  float distant=smoothstep(25.,190.,r);
  vec2 uvCloud=layerUV(hit,toward);
  float veil=textureLod(weatherMap,uvCloud,1.18).r;
  float overcast=smoothstep(.48,.84,veil);
  radiance*=1.-.245*distant*overcast;
  float rise=clamp(path.y*.0018,-8.,8.);
  float avg=abs(rise)<.005?1.-.5*rise:(1.-exp(-rise))/rise;
  float density=min(1.42,exp(-.0018*(eyeMatrix[3].y+75.))*avg);
  float thickness=max(0.,r-18.)*(.000044+.000147*density);
  vec3 extinction=exp(-vec3(.93,1.,1.12)*thickness);
  float ds=clamp(dot(path/r,toward),0.,1.);
  vec3 haze=mix(vec3(.141,.223,.31),vec3(.46,.452,.375),pow(ds,5.));
  haze+=vec3(.034,.031,.027)*distant*(1.-overcast);
  return radiance*extinction+haze*(1.-extinction);
}
`;
