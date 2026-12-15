import * as T from 'three';
import { clamp, smooth, waterY } from './height.js';
import { surfaceSampler } from './surface.js';

const cells = 512,
  spacing = 24,
  span = cells * spacing;

// Sweep the sun-facing edge of the valley once. Each row inherits the height of
// the highest shadow caster on the previous row, displaced along the sun ray.
// The green channel records sheltered gullies and exposed spurs at two scales.
export function ridgeLight(sample, sun, n = cells, step = spacing) {
  const drift = sun.x / -sun.z,
    drop = step * (sun.y / -sun.z);
  const data = new Uint8Array(2 * n * n),
    alt = new Float32Array(n * n),
    horizon = new Float32Array(n);
  for (let z = 0; z < n; z++) {
    for (let x = 0; x < n; x++) {
      const i = z * n + x;
      const h = sample((x + 0.5 - n / 2) * step, (z + 0.5 - n / 2) * step);
      alt[i] = h;
      const shade = z && x + 1 < n ? horizon[x] * (1 - drift) + horizon[x + 1] * drift - drop : h;
      horizon[x] = Math.max(h, shade);
      data[2 * i] = 255 * (1 - smooth(0, step * 1.7, shade - h));
      data[2 * i + 1] = 128;
    }
  }
  for (let z = 7; z < n - 7; z++)
    for (let x = 7; x < n - 7; x++) {
      const i = z * n + x;
      const local = alt[i - 1] + alt[i + 1] + alt[i - n] + alt[i + n] - 4 * alt[i];
      const valley = alt[i - 7] + alt[i + 7] + alt[i - 7 * n] + alt[i + 7 * n] - 4 * alt[i];
      data[2 * i + 1] = Math.round(255 * clamp(0.5 + (local + 0.164 * valley) / (step * 4)));
    }
  return data;
}

// Reuse the mapped stone and aggregate as a metric height field. Limiting the
// gradient avoids sparkling at grazing angles and preserves the geometric edge.
export const surfaceRelief = `
  vec3 reliefNormal(vec3 n, vec3 point, float relief) {
    vec3 dx=dFdx(point),dy=dFdy(point);
    vec3 a=cross(dy,n), b=cross(n,dx);
    float det=dot(dx,a);
    vec3 slope=sign(det)*(dFdx(relief)*a+dFdy(relief)*b);
    return normalize(n-slope/max(max(abs(det),1.65*length(slope)),1e-9));
  }
`;

// Lithic strata and foliage textures are anchored to terrain vertices in world space.
export function stratum(mat, detail, assets, position, sun) {
  const data = ridgeLight(surfaceSampler(position), sun);
  const ridges = new T.DataTexture(data, cells, cells, T.RGFormat);
  ridges.minFilter = ridges.magFilter = T.LinearFilter;
  ridges.needsUpdate = true;
  mat.onBeforeCompile = (s) => {
    s.uniforms.ridgeMap = { value: ridges };
    s.uniforms.granule = { value: detail };
    s.uniforms.cragTex = { value: assets['granite-sierra'] };
    s.uniforms.stoneTex = { value: assets.granite };
    s.vertexShader =
      'varying vec2 st;varying vec3 hillPoint;varying vec3 hillNormal;\n' +
      s.vertexShader.replace(
        '#include <uv_vertex>',
        '#include <uv_vertex>\nst=uv;hillPoint=position;hillNormal=normal;'
      );
    s.fragmentShader =
      surfaceRelief +
      'varying vec2 st;varying vec3 hillPoint;varying vec3 hillNormal;uniform sampler2D granule,cragTex,stoneTex,ridgeMap;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
   vec3 P=hillPoint;vec3 N=normalize(hillNormal);
   vec3 f=texture2D(granule,st).rgb;
   float h=texture2D(granule,st*7.71).r;
   float g=texture2D(granule,st*.084).g;
   vec4 clumps=texture2D(granule,mat2(.177,-.159,.12,.157)*st);
   float crags=clumps.b;
   vec2 cell=texture2D(granule,st*.047).gb;
   vec2 uvRidge=P.xz/${span}.+.5;
   vec2 relief=texture2D(ridgeMap,uvRidge).rg;
   relief=mix(relief,vec2(1.,.5),smoothstep(.44,.5,max(abs(uvRidge.x-.5),abs(uvRidge.y-.5))));
   float gully=relief.g-.5;
   // Bend the low-frequency strata gently around the folds in the rock.
   // Preserve sharp grains in the foreground and fade them before aliasing.
   vec3 strataPoint=P+vec3(cell.x-.5,.35*(g-.5),cell.y-.5)*6.1;
   vec3 w=abs(N*N*N);w/=dot(w,vec3(1.));
   vec3 rockUV=strataPoint*.0217;
   vec3 rough=texture2D(stoneTex,rockUV.xz).rgb*w.y+
              texture2D(stoneTex,rockUV.xy+.26).rgb*w.z+
              texture2D(stoneTex,rockUV.zy+.51).rgb*w.x;
   float eyeRange=distance(P,cameraPosition);
   float closeWeight=1.-smoothstep(50.,172.,eyeRange);
   vec3 grit=vec3(.18);
   if(closeWeight>0.){
     vec3 fine=texture2D(stoneTex,P.xz*.33).rgb*w.y+
               texture2D(stoneTex,P.xy*.33).rgb*w.z+
               texture2D(stoneTex,P.zy*.33).rgb*w.x;
     grit=mix(grit,fine,closeWeight);
   }
   float talus=smoothstep(.10,.49,1.-N.y+.19*(crags-.5)+.13*(f.g-.5)-.21*gully+.14*(clumps.a-.5));
   float gritVal=dot(grit,vec3(.27,.53,.2)),roughVal=dot(rough,vec3(.27,.53,.2));
   float mottling=clamp(.44+gritVal*1.49+roughVal*1.13,.52,1.78);
   float dryRock=smoothstep(.31,.78,cell.x+.31*talus+.24*(crags-.5)-.5*gully);
   float moss=smoothstep(.37,.76,f.g*.39+g*.48+h*.25+.14*gully)*(1.-.86*talus);
   diffuseColor.rgb*=mix(vec3(1.,.89,.79),vec3(.51,.73,.56),moss);
   diffuseColor.rgb*=.71+.24*crags+.35*(g-.5);
   diffuseColor.rgb*=(.26+.75*f.r+.46*h+.25*g)*mottling;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.121,.111,.094)*mottling,.78*dryRock*talus);
   // The grass gives way to broken stone above the lake's wet margin.
   float level=P.y-(${waterY}.)+.92*(f.g-.5)+.62*(f.r-.5);
   vec2 bank=abs(P.xz+vec2(742.,675.))/vec2(641.,432.);
   float shore=(1.-smoothstep(.88,1.,max(bank.x,bank.y)))*(1.-smoothstep(.53,3.32,level));
   vec3 beach=vec3(.126,.107,.077)*mottling*(.64+.72*f.r);
   beach*=.40+.60*smoothstep(.1,.86,level);
   diffuseColor.rgb=mix(diffuseColor.rgb,beach,shore);
   float field=(gritVal*.018+roughVal*.066+.011*f.r+.0026*h)*(.68+1.86*talus);
   `
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
         vec3 bump=reliefNormal(normal,-vViewPosition,field);
         normal=normalize(mix(normal,bump,closeWeight));`
        );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <opaque_fragment>',
        `
   float depth=max(1.,5.-P.z);
   float sameSide=smoothstep(580.,1310.,depth)*(1.-smoothstep(2550.,3410.,depth));
   float u=(P.x/depth+.308)/.879;
   float massif=sameSide*(1.-smoothstep(.459,.84,abs(u-.5)+.078*(cell.r-.5)+.064*(g-.5)-.13*P.y/depth))*(1.-smoothstep(220.,1210.,length(cameraPosition.xz)));
   vec3 planeWeight=pow(abs(N),vec3(5.));
   planeWeight/=dot(planeWeight,vec3(1.));
   vec3 pL=P*.0039+vec3(.013*cell,.029*crags);
   vec2 span=vec2(.45,.409),b0=vec2(.50,.207);
   vec2 sideUV=abs(fract(pL.zy*vec2(1.23,1.77)+.17)*2.-1.)*span+b0;
   vec2 capUV=abs(fract(pL.xz*vec2(.87,1.47)) *2.-1.)*span+b0;
   vec2 faceUV=abs(fract(pL.xy*vec2(.88,1.71)+.71)*2.-1.)*span+b0;
   vec3 bed=planeWeight.x*texture2D(cragTex,sideUV).rgb+
            planeWeight.y*texture2D(cragTex,capUV).rgb+planeWeight.z*texture2D(cragTex,faceUV).rgb;
   float bedWeight=smoothstep(32.,145.,length(P.xz))*(1.-smoothstep(1260.,1543.,P.y));
   float uphill=clamp(dot(N,normalize(vec3(.56,.781,-.97))),0.,1.);
   float value=dot(bed,vec3(.28,.52,.2));
   vec3 flanks=mix(bed,vec3(.91,.848,.718)*value,.51)*(.29+uphill*.78)*(.65+roughVal);
   outgoingLight=mix(outgoingLight,flanks,bedWeight*(.06+.36*talus+.055*dryRock));
   outgoingLight*=mix(1.,clamp(.54+value*1.55,.58,1.43),bedWeight*.32);
   float green=smoothstep(.14,.78,cell.g+.36*(f.g-.5)+.43*(crags-.5)+.44*gully);
   float woodland=(1.-smoothstep(512.,1056.,P.y))*(1.-.93*talus)*(1.-shore);
   // Slope breaks and sheltered valleys keep a continuous forest floor at
   // distances where individual crowns no longer cover enough pixels.
   vec3 pine=mix(vec3(.075,.080,.038),vec3(.026,.044,.026),green);
   pine*=(.38+1.03*uphill+.23*roughVal)*(.46+.67*f.r+.39*g);
   outgoingLight=mix(outgoingLight,pine,bedWeight*woodland*(.35+.40*green));
   float crown=1.+.81*(clumps.a-.5)+.44*(f.g-.5)+.53*(roughVal-.18)+.42*(value-.25);
   outgoingLight*=mix(1.,clamp(crown,.55,1.52),woodland*bedWeight);
   float facing=clamp(dot(N,normalize(vec3(.68,.34,-.52))),.0,1.);
   outgoingLight*=mix(1.,.77+.63*facing,bedWeight);
   // Oblique joints follow the same bedding dip as the exposed 3D faces.
   // Derivative filtering removes thin cracks before they start to shimmer.
   float layer=P.y*.34+.086*P.x-.065*P.z+.62*rough.g+.094*grit.g;
   float edgeWidth=min(.42,fwidth(layer));
   float joint=1.-smoothstep(.005,.042+edgeWidth,abs(fract(layer+.22*sin(layer*2.23))-.5));
   float crack=joint*(1.-smoothstep(.02,.24,edgeWidth))*talus*dryRock*smoothstep(.04,.27,rough.g);
   float tuft=smoothstep(.12,.74, .51*f.g+.23*g+.39*h-.09);
   vec3 turf=mix(vec3(.81,.86,.69),vec3(1.065,1.13,.91),tuft);
   vec3 mineral=vec3(.94,.97,.99)*(.86+.76*gritVal+.17*roughVal-.41*crack);
   outgoingLight*=mix(vec3(1.),mix(turf,mineral,talus),closeWeight*bedWeight);
   float snow=smoothstep(1052.,1475.,P.y+123.*cell.g-268.*talus+243.*gully);
   outgoingLight=mix(outgoingLight,vec3(.595,.63,.72)*(.59+.869*facing),snow*smoothstep(.1,.61,cell.x+value-.37));
   // Only the visible faces of the north massif need the two portrait projections.
   if(massif>0.){
     float a=1.-abs(mod(u,2.)-1.);
     float contour=max(.599-.638*a,.431-.417*a);
     float t=.734-1.851*(P.y-1.623)/depth+max(0.,.425-a)*.36;
     t+=max(contour-t+.029,0.)*.41;
     float enough=smoothstep(contour-.022,contour+.012,t);
     float lower=smoothstep(.77,.907,t+.054*(crags-.36)+.112*(cell.g-.46));
     float c=clamp(t,contour,.898);
     vec3 weather=texture2D(cragTex,vec2(a,1.-c)).rgb;
     float strata=.092*(cell.g-.47)+.043*(crags-.48)+.056*sin(P.y*.013+g*.97);
     float front=smoothstep(.747,.967,u+strata);
     vec2 along=vec2(.494+.669*(u-.721),.685-1.28*(P.y-1.623)/depth+.39*(u-.713));
     float tail=smoothstep(.745,.859,along.y+.067*(cell.g-.5)+.033*(crags-.5));
     along=clamp(along,vec2(.497,.256),vec2(.982,.87));
     vec3 secondary=texture2D(cragTex,vec2(along.x,1.-along.y)).rgb;
     weather=mix(weather,secondary*vec3(.929,.924,.963),front);
     enough=mix(enough,1.,front);lower=mix(lower,tail,front);
     weather=mix(weather,vec3(dot(weather,vec3(.3,.5,.2))),.136);
     weather*=vec3(1.061,1.02,.994)*(.862+.188*uphill+.278*roughVal+.11*(crags-.5));
     vec3 groveFloor=mix(vec3(.135,.113,.074),vec3(.033,.058,.023),green);
     vec3 foothill=mix(groveFloor,flanks,.23+.49*talus)*(.574+.87*uphill+.345*crags);
     weather=mix(weather,foothill,lower);
     weather*=mix(vec3(.83,.84,.82),vec3(.40,.55,.41),woodland*green);
     outgoingLight=mix(outgoingLight,weather,.92*massif*enough);
   }
   float lakeBelt=smoothstep(820.,982.,-P.x)*(1.-smoothstep(2090.,2570.,-P.x))*
     smoothstep(452.,707.,-P.z)*(1.-smoothstep(1370.,1850.,-P.z));
   float under=smoothstep(.21,.77,cell.y+crags*.41-.18*talus);
   outgoingLight=mix(outgoingLight,outgoingLight*vec3(.63,.83,.61),lakeBelt*under*.76*(1.-shore));
   float farFace=smoothstep(3080.,4790.,depth)*(1.-smoothstep(5910.,7600.,depth))*(1.-smoothstep(.29,.74,abs(P.x/depth+.146)))*(1.-smoothstep(572.,3320.,length(cameraPosition)));
   outgoingLight=mix(outgoingLight,outgoingLight*vec3(.286,.52,1.17)+vec3(.006,.053,.159),farFace*.92);
   float windowLayer=(1.-smoothstep(.08,.43,abs(P.x/depth+.174)))*farFace;
   if(windowLayer>0.){
     vec3 spine=texture2D(cragTex,vec2(.031+.224*clamp((P.x/depth+.25)*4.,.0,1.),.617-.026*sin(P.x*.005+g*.35)-.048*crags)).rgb;
     outgoingLight=mix(outgoingLight,spine*vec3(.583,.747,.908),.413*windowLayer);
   }
   float shade=(1.-relief.r)*(.38+.62*uphill);
   outgoingLight*=mix(vec3(1.),vec3(.32,.44,.62),shade);
   outgoingLight*=1.-.65*max(0.,gully)+.28*max(0.,-gully);
   if(cameraPosition.y>12000.){
      float ridges=.36+.99*clamp(dot(normalize(vec3(.64,.66,-.52)),N),0.,1.);
      vec3 cover=mix(vec3(.036,.064,.043),vec3(.323,.294,.221),smoothstep(-436.,1420.,P.y+331.*(cell.x-.5)));
      cover=mix(cover,vec3(.706,.785,.811),smoothstep(1136.,1580.,P.y+145.*g));
      outgoingLight=cover*ridges;
   }
   #include <opaque_fragment>`
      )
      .replace(
        '#include <fog_fragment>',
        `
     #ifdef USE_FOG
       float haze=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
       gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(fogColor,vec3(.064,.239,.531),max(.33,farFace*.97)),haze*(1.-farFace*.447));
     #endif`
      );
  };
}
