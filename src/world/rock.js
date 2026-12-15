// Lithic strata and foliage textures are anchored to terrain vertices in world space.
export function stratum(mat, detail, assets) {
  mat.onBeforeCompile = (s) => {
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
      'varying vec2 st;varying vec3 hillPoint;varying vec3 hillNormal;uniform sampler2D granule,cragTex,stoneTex;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
   vec3 P=hillPoint;vec3 N=normalize(hillNormal);
   vec3 f=texture2D(granule,st).rgb;
   float h=texture2D(granule,st*7.71).r;
   float g=texture2D(granule,st*.084).g;
   float crags=texture2D(granule,mat2(.177,-.159,.12,.157)*st).b;
   vec2 lay=vec2(P.x+.21*P.z,P.y-.71*P.z+.12*P.x);
   if(N.y>.67)lay=P.xz+vec2(P.y*.18,P.y*.08);
   // Follow the pilot with seamless triplanar detail. Keep the cheaper
   // two samples on distant mountains and preserve the villa foreground.
   float eyeRange=distance(P,cameraPosition);
   float closeWeight=1.-smoothstep(88.,192.,min(eyeRange,length(P.xz)));
   vec3 grit=vec3(0.),rough=vec3(0.);
   if(closeWeight<1.){
     grit=texture2D(stoneTex,lay*.276).rgb;
     rough=texture2D(stoneTex,lay*.0217).rgb;
   }
   if(closeWeight>0.){
     vec3 w=abs(N*N*N);w/=dot(w,vec3(1.));
     vec3 fine=texture2D(stoneTex,P.xz*.33).rgb*w.y+texture2D(stoneTex,P.xy*.33).rgb*w.z+texture2D(stoneTex,P.zy*.33).rgb*w.x;
     vec3 broad=texture2D(stoneTex,P.xz*.054).rgb*w.y+texture2D(stoneTex,P.xy*.054).rgb*w.z+texture2D(stoneTex,P.zy*.054).rgb*w.x;
     grit=mix(grit,fine,closeWeight);
     rough=mix(rough,broad,closeWeight);
   }
   vec2 cell=texture2D(granule,st*.047).gb;
   float talus=smoothstep(.04,.35,1.-N.y+.3*(crags-.46));
   float gritVal=dot(grit,vec3(.27,.53,.2)),roughVal=dot(rough,vec3(.27,.53,.2));
   float mottling=.19+gritVal*1.89+roughVal*1.5;
   diffuseColor.rgb*=.59+.43*crags+.47*(g-.45);
   diffuseColor.rgb*=(.18+.71*f.r+.46*h+.32*g)*clamp(mottling,.42,1.93);
   diffuseColor.rgb+=.051*vec3(1.,.86,.7)*smoothstep(.52,.79,f.g*.32+g*.24+h*.44);
   float dryRock=smoothstep(.34,.77,cell.x+.28*talus+.37*(crags-.5));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.168,.147,.104)*mottling, .63*dryRock*talus);`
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
   float bedWeight=smoothstep(32.,177.,length(P.xz))*(1.-smoothstep(1260.,1543.,P.y));
   float uphill=clamp(dot(N,normalize(vec3(.51,.62,-.48))),0.,1.);
   float value=dot(bed,vec3(.28,.52,.2));
   vec3 flanks=mix(bed,vec3(.91,.848,.718)*value,.56)*(.41+uphill*.94)*(.76+roughVal);
   outgoingLight=mix(outgoingLight,flanks,bedWeight*min(.69,.075+.331*talus+.15*dryRock));
   outgoingLight*=mix(1.,clamp(.41+value*2.12,.49,1.58),bedWeight*.34);
   float a=1.-abs(mod(u,2.)-1.);
   float contour=max(.599-.638*a,.431-.417*a);
   float t=.734-1.851*(P.y-1.623)/depth+max(0.,.425-a)*.36;
   float blend=max(contour-t+.029,0.);
   t+=blend*.41;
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
   float green=smoothstep(.18,.72,cell.g+.37*(f.g-.5)+.45*(crags-.51));
   vec3 pine=vec3(.034,.051,.025)*(.34+1.08*uphill+.293*roughVal);
   outgoingLight=mix(outgoingLight,pine,green*bedWeight*(1.-smoothstep(618.,1221.,P.y))*(1.-.82*talus)*.754);
   float facing=clamp(dot(N,normalize(vec3(.68,.34,-.52))),.0,1.);
   outgoingLight*=mix(1.,.57+1.13*facing,bedWeight);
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
   float snow=smoothstep(962.,1450.,P.y+137.*cell.g-162.*talus);
   outgoingLight=mix(outgoingLight,vec3(.595,.63,.72)*(.59+.869*facing),snow*smoothstep(.1,.61,cell.x+value-.37));
   weather=mix(weather,vec3(dot(weather,vec3(.3,.5,.2))),.136);
   weather*=vec3(1.061,1.02,.994)*(.862+.188*uphill+.278*roughVal+.11*(crags-.5));
   vec3 groveFloor=mix(vec3(.135,.113,.074),vec3(.033,.058,.023),green);
   vec3 foothill=mix(groveFloor,flanks,.23+.49*talus)*(.574+.87*uphill+.345*crags);
   weather=mix(weather,foothill,lower);
   outgoingLight=mix(outgoingLight,weather,.982*massif*enough);
   float lakeBelt=smoothstep(820.,982.,-P.x)*(1.-smoothstep(2090.,2570.,-P.x))*
     smoothstep(452.,707.,-P.z)*(1.-smoothstep(1370.,1850.,-P.z));
   float under=smoothstep(.21,.77,cell.y+crags*.41-.18*talus);
   outgoingLight=mix(outgoingLight,outgoingLight*vec3(.522,.813,.534),lakeBelt*under*.83);
   float farFace=smoothstep(3080.,4790.,depth)*(1.-smoothstep(5910.,7600.,depth))*(1.-smoothstep(.29,.74,abs(P.x/depth+.146)))*(1.-smoothstep(572.,3320.,length(cameraPosition)));
   outgoingLight=mix(outgoingLight,outgoingLight*vec3(.286,.52,1.17)+vec3(.006,.053,.159),farFace*.92);
   float windowLayer=(1.-smoothstep(.08,.43,abs(P.x/depth+.174)))*farFace;
   vec3 spine=texture2D(cragTex,vec2(.031+.224*clamp((P.x/depth+.25)*4.,.0,1.),.617-.026*sin(P.x*.005+g*.35)-.048*crags)).rgb;
   outgoingLight=mix(outgoingLight,spine*vec3(.583,.747,.908),.413*windowLayer);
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
