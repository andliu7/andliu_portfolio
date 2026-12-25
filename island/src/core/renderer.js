// Renderer, island scene, island camera and lights.
//
// Art direction: a clear day under a real sky. A near-white key light with a cool blue sky fill, a
// gradient sky dome (deep blue overhead, pale blue at the horizon) with painted clouds, a sun, a
// moon and stars, and fog pushed far out so distant land stays crisp. The fog is the colour of the
// sky at the horizon, so far things fade into the sky the way real haze does (aerial perspective).
// Warm colour belongs to sunrise and sunset only. The island view (and only the island view:
// interiors and the map snapshot render as before) goes through a small post chain: restrained
// bloom on emissive props, then one grade pass (tilt-shift at the frame edges, exposure, colour
// grade, vignette, sRGB out).
// The values set here are a pleasant mid-morning. They are only the starting point: every frame
// atmosphere.js works out the time of day and writes the sky colours, the light, the fog and the
// grade through scene.userData.sky and scene.userData.post.
export function createRenderer(THREE, stage){
  const renderer = new THREE.WebGLRenderer({ antialias:true, powerPreference:'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  stage.appendChild(renderer.domElement);

  const HORIZON = '#cfe2f3';   // pale horizon blue: the sky dome's horizon and the fog share it
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(HORIZON);
  // Far fog only: the island itself stays crisp, the open sea fades into the horizon colour.
  scene.fog = new THREE.Fog(HORIZON, 150, 360);
  // far = 900: nothing but open sea lies past 400 m, and the extra reach gives the fog room to
  // build up gently when the camera is high (see FOG_FAR_MAX in atmosphere.js).
  const camera = new THREE.PerspectiveCamera(38, innerWidth/innerHeight, 0.5, 900);

  // Fill: clean blue from above, a soft neutral bounce from below (a HemisphereLight is three.js's
  // ambient light with two colours, one for faces that point up and one for faces that point down).
  // This is the colour of every shadow, so it is kept well under the key: shadows read as cool shapes.
  const hemi = new THREE.HemisphereLight('#b7cdfb', '#a59f8c', 1.0);
  scene.add(hemi);
  // Key: the sun by day and the moon by night. atmosphere.js moves it along the sky's arc and
  // sets its colour and strength from the time of day.
  const sun = new THREE.DirectionalLight('#fff0dc', 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -42;
  sun.shadow.camera.right = sun.shadow.camera.top = 42;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 120;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);

  const sky = createSky(THREE, scene, camera);
  sky.hemi = hemi;
  scene.userData.sky = sky;
  setupPost(THREE, renderer, scene, camera);
  return { renderer, scene, camera, sun };
}

// Sky dome: one inside-out sphere that follows the camera, drawn first with no depth test, so it
// is always behind everything and never clipped. Gradient, sun, painted clouds, stars and moon are
// all in the fragment shader (one draw, no textures). Nothing here knows the time: atmosphere.js
// writes every uniform (a uniform is a value handed to the shader each frame; changing one costs
// nothing and never recompiles the shader).
//   uTop, uHorizon    the sky's colour straight up and at the horizon
//   uGlow, uGlowK     the warm band along the horizon on the sun's side, and how strong it is
//   uSun, uMoon       unit vectors toward the sun and the moon
//   uSunC, uSunK      the colour of the sun's disc, and 0..1 how much of it shows
//   uNight            0..1: stars and the moon fade in with it
//   uCloudA, uCloudB  the lit top and the shaded belly of the clouds
// Sun, stars and the moon write alpha < 1, which the post chain reads as "glow" (see setupPost).
function createSky(THREE, scene, camera){
  const uniforms = {
    uNight:{ value:0 }, uTime:{ value:0 }, uCloud:{ value:1 },
    uTop:{ value:new THREE.Color('#2a6ad0') }, uHorizon:{ value:new THREE.Color('#cfe2f3') },
    uGlow:{ value:new THREE.Color('#fff1dc') }, uGlowK:{ value:0.2 },
    uSun:{ value:new THREE.Vector3(0.71, 0.61, 0.35).normalize() }, uMoon:{ value:new THREE.Vector3(-0.71, -0.61, -0.35).normalize() },
    uSunC:{ value:new THREE.Color('#fff6e6') }, uSunK:{ value:1 },
    uCloudA:{ value:new THREE.Color('#ffffff') }, uCloudB:{ value:new THREE.Color('#c9d3e6') },
  };
  const material = new THREE.ShaderMaterial({ uniforms, side:THREE.BackSide, depthTest:false, depthWrite:false, fog:false,
    blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.ZeroFactor,
    vertexShader:`
      varying vec3 vDir;
      void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }`,
    fragmentShader:`
      uniform float uNight, uTime, uCloud, uGlowK, uSunK; uniform vec3 uTop, uHorizon, uGlow, uSun, uMoon, uSunC, uCloudA, uCloudB;
      varying vec3 vDir;
      float sh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
      float sn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f);
        return mix(mix(sh(i), sh(i + vec2(1.0, 0.0)), f.x), mix(sh(i + vec2(0.0, 1.0)), sh(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){
        vec3 d = normalize(vDir); float h = d.y, up = clamp(h, 0.0, 1.0);
        // The gradient. A real sky is palest in the last few degrees above the horizon (you look
        // through the most air there) and deepens quickly overhead, hence the power curve.
        vec3 c = mix(uHorizon, uTop, pow(up, 0.55));
        // Sunrise and sunset: a warm band that hugs the horizon and is strongest toward the sun.
        // az is how closely this direction's compass bearing matches the sun's (1 = same bearing).
        float sd = max(dot(d, uSun), 0.0), md = max(dot(d, uMoon), 0.0);
        float az = max(dot(normalize(d.xz + vec2(1e-4)), normalize(uSun.xz + vec2(1e-4))), 0.0);
        float band = exp(-up*7.0)*smoothstep(-0.08, 0.0, h);
        float side = 0.14 + 0.86*az*az*az;
        c = mix(c, uGlow, clamp(uGlowK*band*side, 0.0, 1.0));
        c = mix(c, mix(uGlow, uSunC, 0.5), clamp(uGlowK*pow(sd, 14.0)*0.4, 0.0, 1.0)*smoothstep(-0.08, 0.02, h));
        // the sun: a wide soft halo, a tight one, then the disc itself
        c += uSunC*(pow(sd, 40.0)*0.16 + pow(sd, 600.0)*0.5)*uSunK;
        float disc = smoothstep(0.99925, 0.9996, sd)*uSunK*smoothstep(-0.03, 0.0, h);
        c = mix(c, uSunC*1.15, disc);
        float glowA = disc*0.85;
        // a cool halo round the moon
        c += vec3(0.45, 0.55, 1.0)*pow(md, 30.0)*0.3*uNight;
        // painted clouds: flattened onto a high ceiling, three octaves, a soft top and a shaded belly
        if(h > 0.0){
          vec2 q = d.xz/(h + 0.12)*2.2 + vec2(uTime*0.012, uTime*0.004);
          float n = sn(q)*0.62 + sn(q*2.3 + 5.1)*0.28 + sn(q*5.1 - 2.7)*0.1;
          float cl = smoothstep(0.52, 0.72, n)*smoothstep(0.02, 0.16, h)*uCloud;
          float belly = smoothstep(0.52, 0.8, sn(q*2.3 + 5.4));
          vec3 cc = mix(uCloudA, uCloudB, belly*0.6);
          cc = mix(cc, uGlow, clamp(uGlowK*side*0.5, 0.0, 0.6)*(1.0 - belly*0.5));   // a low sun lights the clouds on its side
          c = mix(c, cc, cl*0.92*(1.0 - disc));
          glowA *= 1.0 - cl*0.8;
          // stars, twinkling, hidden by cloud and near the horizon haze. They are soft blobs a few pixels
          // wide, not single pixels: the tilt-shift blur at the top of the frame copies a single bright
          // pixel into a ring of dots
          vec3 sp = d*150.0; vec2 cellId = floor(sp.xz + sp.y*vec2(0.7, 1.3));
          // a hash without sin(): sin() of big numbers repeats, which lined the stars up in grids
          vec3 p3 = fract(vec3(cellId.xyx)*0.1031); p3 += dot(p3, p3.yzx + 33.33);
          float r = fract((p3.x + p3.y)*p3.z);
          if(r > 0.968){
            vec2 f = fract(sp.xz + sp.y*vec2(0.7, 1.3)) - 0.5;
            float s = (1.0 - smoothstep(0.03, 0.34, length(f)))*(0.6 + 0.4*sin(uTime*2.0 + r*800.0))*(0.45 + 0.55*fract(r*57.0));
            s *= uNight*uNight*smoothstep(0.06, 0.3, h)*(1.0 - cl);
            c += vec3(0.95, 0.95, 1.0)*s;   // no bloom tag: the quarter-size bloom turned each star into a square of dots
          }
        }
        // the moon: a pale disc with a soft rim and two faint maria
        float mdisc = smoothstep(0.9982, 0.9987, md)*smoothstep(-0.02, 0.02, h);
        vec3 moon = vec3(1.0, 0.97, 0.88)*(1.0 - 0.12*smoothstep(0.4, 0.8, sn(d.xy*900.0)));
        c = mix(c, moon, mdisc*uNight);
        glowA = max(glowA, mdisc*uNight*uNight*0.55);
        gl_FragColor = vec4(c, 1.0 - glowA);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), material);
  mesh.renderOrder = -1000; mesh.frustumCulled = false; mesh.name = 'sky';
  mesh.onBeforeRender = (r, s, cam) => { mesh.position.copy(cam.position); mesh.updateMatrixWorld(); };
  scene.add(mesh);
  return { mesh, uniforms };
}

// Post chain for the island view, hand-rolled to stay cheap (four small draws on top of the scene):
//   scene -> 4x MSAA sRGB8 target. Measured: a half-float MSAA target tripled the GPU time on the
//     Intel Arc (8 ms -> 24 ms at blueberry), so the scene stays 8-bit and bloom is tagged instead:
//     a glowing material is opaque with opacity < 1, which writes 1 - glow into alpha
//   tagged parts -> quarter-res target -> 9-tap blur across, then down (the bloom)
//   grade pass to the screen: scene + bloom, tilt-shift edges, colour grade, vignette, sRGB.
// Exposed as scene.userData.post.set({ enabled, bloom, tilt, grade, strength }) for critics.
function setupPost(THREE, renderer, scene, camera){
  const post = { enabled:true, bloom:true };
  scene.userData.post = post;
  const pr = () => renderer.getPixelRatio();
  const half = { type:THREE.HalfFloatType, depthBuffer:false };
  const rtScene = new THREE.WebGLRenderTarget(1, 1, { type:THREE.UnsignedByteType, colorSpace:THREE.SRGBColorSpace, samples:4 });
  const rtA = new THREE.WebGLRenderTarget(1, 1, half), rtB = new THREE.WebGLRenderTarget(1, 1, half);
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quadScene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; quadScene.add(quad);
  const vert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  const fx = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader:vert, fragmentShader:frag, uniforms, depthTest:false, depthWrite:false });
  const bright = fx(`
    uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
    vec3 pick(vec2 o){ vec4 c = texture2D(tSrc, vUv + o*uTexel); return c.rgb*(1.0 - c.a)*3.2; }
    void main(){ gl_FragColor = vec4((pick(vec2(-1.5)) + pick(vec2(1.5)) + pick(vec2(-1.5, 1.5)) + pick(vec2(1.5, -1.5)))*0.25, 1.0); }`,
    { tSrc:{ value:rtScene.texture }, uTexel:{ value:new THREE.Vector2() } });
  const blur = fx(`
    uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tSrc, vUv).rgb*0.2270;
      c += (texture2D(tSrc, vUv + uDir*1.3846).rgb + texture2D(tSrc, vUv - uDir*1.3846).rgb)*0.3162;
      c += (texture2D(tSrc, vUv + uDir*3.2308).rgb + texture2D(tSrc, vUv - uDir*3.2308).rgb)*0.0703;
      gl_FragColor = vec4(c, 1.0);
    }`, { tSrc:{ value:null }, uDir:{ value:new THREE.Vector2() } });
  const G = GRADE(THREE), grade = fx(G.fragmentShader, G.uniforms);
  grade.uniforms.tDiffuse.value = rtScene.texture; grade.uniforms.tBloom.value = rtA.texture;

  function resize(){
    const w = Math.max(1, Math.round(innerWidth*pr())), h = Math.max(1, Math.round(innerHeight*pr()));
    const qw = Math.max(1, w >> 2), qh = Math.max(1, h >> 2);
    rtScene.setSize(w, h); rtA.setSize(qw, qh); rtB.setSize(qw, qh);
    bright.uniforms.uTexel.value.set(1/w, 1/h); grade.uniforms.uTexel.value.set(1/w, 1/h);
    post.qTexel = [1.4/qw, 1.4/qh];
  }
  resize(); addEventListener('resize', resize);

  const raw = renderer.render.bind(renderer);
  const pass = (material, target) => { quad.material = material; renderer.setRenderTarget(target); raw(quadScene, quadCam); };
  // Every render of the island scene with the island camera goes through the chain. Anything else
  // (interiors, the menu's map snapshot) renders exactly as before.
  renderer.render = (s, c) => {
    if(!post.enabled || s !== scene || c !== camera) return raw(s, c);
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(rtScene); raw(scene, camera);
    if(post.bloom){
      pass(bright, rtA);
      blur.uniforms.tSrc.value = rtA.texture; blur.uniforms.uDir.value.set(post.qTexel[0], 0); pass(blur, rtB);
      blur.uniforms.tSrc.value = rtB.texture; blur.uniforms.uDir.value.set(0, post.qTexel[1]); pass(blur, rtA);
    }
    grade.uniforms.uBloom.value = post.bloom ? post.strength : 0;
    pass(grade, prev);
  };
  // post.uniforms hands the grade pass's uniforms to atmosphere.js, which writes uNight, uWarm and
  // uExposure straight into them every frame (no object is created, unlike a call to set()).
  Object.assign(post, { strength:0.9, uniforms:grade.uniforms,
    set(o = {}){
      if('enabled' in o) post.enabled = !!o.enabled;
      if('bloom' in o) post.bloom = !!o.bloom;
      if('strength' in o) post.strength = +o.strength;
      if('tilt' in o) grade.uniforms.uTilt.value = +o.tilt;
      if('grade' in o) grade.uniforms.uGrade.value = +o.grade;
      if('night' in o) grade.uniforms.uNight.value = +o.night;
      if('warm' in o) grade.uniforms.uWarm.value = +o.warm;             // 0 neutral daylight, 1 golden hour
      if('exposure' in o) grade.uniforms.uExposure.value = +o.exposure; // overall brightness, 1 = as rendered
      if('samples' in o){ rtScene.samples = +o.samples; rtScene.dispose(); }
      return { enabled:post.enabled, bloom:post.bloom, strength:post.strength, tilt:grade.uniforms.uTilt.value, grade:grade.uniforms.uGrade.value };
    } });
}

// One full-screen pass: tilt-shift blur toward the top and bottom edges (the miniature look),
// exposure, then the grade in display space: more saturation and contrast and a soft vignette.
// By day the grade is neutral, so greens stay green and blues stay blue. uWarm (0..1, set by
// atmosphere.js from the time of day) brings in the golden-hour look: apricot highlights, a little
// plum in the shadows and a rose vignette. Near-white paper is left ungraded so signs stay crisp.
const GRADE = THREE => ({
  uniforms: {
    tDiffuse: { value:null },
    tBloom: { value:null },
    uBloom: { value:0.9 },
    uTexel: { value:new THREE.Vector2(1/1440, 1/900) },
    uTilt: { value:1 },
    uGrade: { value:1 },
    uNight: { value:0 },
    uWarm: { value:0 },
    uExposure: { value:1 },
  },
  fragmentShader: `
    uniform sampler2D tDiffuse, tBloom; uniform vec2 uTexel; uniform float uTilt, uGrade, uBloom, uNight, uWarm, uExposure;
    varying vec2 vUv;
    vec3 toSRGB(vec3 c){ c = max(c, 0.0); return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      // tilt-shift: sharp band through the middle (where the car and the signs are), soft edges
      float band = abs(vUv.y - 0.47);
      float blur = smoothstep(0.26, 0.5, band)*uTilt;
      if(blur > 0.02){
        // Each sample is weighted down by its brightness, so one very bright pixel (a star, a lamp)
        // cannot stamp eight copies of itself around where it sits.
        float w0 = 1.0/(1.0 + 5.0*dot(c, vec3(0.2126, 0.7152, 0.0722)));
        vec3 acc = c*w0; float wsum = w0;
        float r = blur*4.5;
        for(int i = 0; i < 8; i++){
          float a = float(i)*2.39996;
          float d = sqrt(float(i) + 0.5)/2.9;
          vec2 o = vec2(cos(a), sin(a))*d*r*uTexel;
          vec3 tap = texture2D(tDiffuse, vUv + o).rgb; float w = 1.0/(1.0 + 5.0*dot(tap, vec3(0.2126, 0.7152, 0.0722)));
          acc += tap*w; wsum += w;
        }
        c = acc/wsum;
      }
      c += texture2D(tBloom, vUv).rgb*uBloom;
      c *= uExposure;                   // still linear light here, so this is a true exposure change
      c = clamp(toSRGB(c), 0.0, 1.0);   // bloom can push past 1; the curve below expects 0..1
      if(uGrade > 0.0){
        vec3 g = c;
        float l = dot(g, vec3(0.2126, 0.7152, 0.0722));
        float sat = max(g.r, max(g.g, g.b)) - min(g.r, min(g.g, g.b));
        // paper: bright and nearly grey (sign faces, cards, foam). The grade leaves it alone.
        float paper = smoothstep(0.78, 0.92, l)*(1.0 - smoothstep(0.06, 0.2, sat));
        g = mix(vec3(l), g, 1.16);                                          // saturation
        // shadows: a faint cool lift by day, plum at golden hour, ink blue at night
        g += mix(mix(vec3(0.008, 0.01, 0.028), vec3(0.035, 0.0, 0.05), uWarm), vec3(0.0, 0.01, 0.06), uNight)*pow(1.0 - l, 2.4);
        // highlights: neutral by day, apricot at golden hour; the whole frame bluer at night
        g *= mix(mix(vec3(0.985, 0.985, 1.015), mix(vec3(1.015, 1.0, 0.985), vec3(1.06, 1.0, 0.9), uWarm), smoothstep(0.2, 0.75, l)), vec3(0.92, 0.96, 1.08), uNight*0.7);
        g = mix(g, g*g*(3.0 - 2.0*g), 0.3);                                // S-curve for contrast
        vec2 q = vUv - 0.5; q.x *= 1.25;
        float v = smoothstep(0.32, 0.92, length(q));
        // vignette: a neutral darkening by day, rose at golden hour, indigo at night
        g = mix(g, g*mix(mix(vec3(0.76, 0.78, 0.84), vec3(0.8, 0.66, 0.74), uWarm), vec3(0.42, 0.4, 0.78), uNight), v*mix(0.45, 0.75, uNight));
        g = mix(g, c, paper*(1.0 - v));
        c = mix(c, g, uGrade);
      }
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
});
