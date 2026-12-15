import * as T from 'three';

// Filter highlights before tone mapping. Two small, reusable textures replace
// the noisy full-resolution spiral around every window and lamp. This runs
// before the analog receiver so telemetry never bleeds into the camera feed.
export function highlightPass(renderer, screen, ortho, quad, source) {
  const target = () => new T.WebGLRenderTarget(1, 1, { type: source.texture.type, depthBuffer: false });
  const narrow = target(),
    wide = target();
  const u = {
    sourceMap: { value: source.texture },
    stepSize: { value: new T.Vector2() },
    extract: { value: true }
  };
  const filter = new T.ShaderMaterial({
    uniforms: u,
    vertexShader: quad.material.vertexShader,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    fragmentShader: `
    varying vec2 px;
    uniform vec2 stepSize;
    uniform sampler2D sourceMap;
    uniform bool extract;
    vec3 tap(vec2 dir){
      vec3 c=texture2D(sourceMap,px+dir*stepSize).rgb;
      if (!extract) return c;
      float l=dot(c,vec3(.2126,.7152,.0722));
      // A soft knee keeps the hue of saturated light sources intact.
      float bright=max(l-.45,0.);
      return c*(bright*bright/((bright+.27)*max(l,.001)))/(1.+.21*l);
    }
    void main(){
      vec3 inner=tap(vec2(1.,1.))+tap(vec2(-1.,1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,-1.));
      vec3 outer=tap(vec2(2.,0.))+tap(vec2(-2.,0.))+tap(vec2(0.,2.))+tap(vec2(0.,-2.));
      gl_FragColor=vec4(inner*.16+outer*.05+tap(vec2(0.))*.16,1.);
    }`
  });
  function downsample(input, output, extract) {
    output.setSize(Math.ceil(input.width / 4), Math.ceil(input.height / 4));
    u.sourceMap.value = input.texture;
    u.stepSize.value.set(1 / input.width, 1 / input.height);
    u.extract.value = extract;
    renderer.setRenderTarget(output);
    renderer.render(screen, ortho);
  }
  return {
    narrow: narrow.texture,
    wide: wide.texture,
    draw() {
      const material = quad.material;
      quad.material = filter;
      downsample(source, narrow, true);
      downsample(narrow, wide, false);
      quad.material = material;
    }
  };
}
