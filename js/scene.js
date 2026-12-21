/*
  scene.js - the living lake behind the opening and the contact section.

  It is one real photo of Dewmuthu (assets/scene/lake.webp) drawn by the
  graphics card (WebGL2), with two helper pictures:
    mask.webp   red = him, green = water, blue = open sky
    depth.webp  dark = far away, light = close
  With those the shader can:
    - light the scene for any hour of the day (HOURS below)
    - shift near things more than far things, so the photo feels 3D
    - put his name in the sky, behind him and behind the branches
    - ripple the water, and drift mist, stars and fireflies
    - push the camera into the lens and open an aperture (js/main.js
      drives that with the scroll position)

  Without WebGL2 the page shows the plain photo with the name over it.

  new Scene(canvas, { title: true, hour: 18, region: null })
*/
(function () {
  const IMG = 5227 / 3572; // shape of the photo
  const LENS = [0.4857, 0.3197]; // centre of the lens glass, in the photo
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  // Light through the day: sky at the top, sky at the horizon, everything
  // on land, then stars, mist, and the sun or moon (x, y, brightness).
  const HOURS = [
    { h: 0, top: [0.05, 0.09, 0.2], low: [0.2, 0.3, 0.44], land: [0.17, 0.23, 0.36], stars: 1, mist: 0.4, sun: [0.8, 0.13, 0.5], glow: [0.65, 0.78, 1] },
    { h: 4.8, top: [0.06, 0.1, 0.23], low: [0.25, 0.32, 0.46], land: [0.18, 0.24, 0.37], stars: 0.9, mist: 0.6, sun: [0.95, 0.3, 0.3], glow: [0.65, 0.78, 1] },
    { h: 5.7, top: [0.26, 0.31, 0.52], low: [1.0, 0.66, 0.58], land: [0.46, 0.43, 0.53], stars: 0.12, mist: 1, sun: [0.8, 0.45, 0.6], glow: [1, 0.55, 0.42] },
    { h: 6.6, top: [0.38, 0.46, 0.62], low: [1.16, 0.8, 0.52], land: [1.05, 0.86, 0.68], stars: 0, mist: 0.7, sun: [0.8, 0.37, 0.9], glow: [1, 0.74, 0.42] },
    { h: 9, top: [0.38, 0.58, 0.76], low: [0.9, 1.0, 1.02], land: [1.08, 1.05, 0.98], stars: 0, mist: 0.2, sun: [0.8, -0.1, 0.35], glow: [1, 0.96, 0.85] },
    { h: 15.5, top: [0.38, 0.56, 0.74], low: [0.95, 0.98, 0.96], land: [1.08, 1.03, 0.94], stars: 0, mist: 0.15, sun: [0.8, -0.1, 0.35], glow: [1, 0.94, 0.8] },
    { h: 17.4, top: [0.34, 0.33, 0.48], low: [1.18, 0.72, 0.42], land: [1.06, 0.8, 0.6], stars: 0, mist: 0.35, sun: [0.8, 0.33, 0.95], glow: [1, 0.66, 0.32] },
    { h: 18.3, top: [0.24, 0.23, 0.42], low: [1.12, 0.55, 0.43], land: [0.5, 0.39, 0.45], stars: 0.08, mist: 0.5, sun: [0.8, 0.44, 0.7], glow: [1, 0.42, 0.28] },
    { h: 19.3, top: [0.08, 0.11, 0.24], low: [0.27, 0.33, 0.45], land: [0.2, 0.25, 0.36], stars: 0.7, mist: 0.5, sun: [0.8, 0.3, 0.25], glow: [0.7, 0.75, 1] },
    { h: 24, top: [0.05, 0.09, 0.2], low: [0.2, 0.3, 0.44], land: [0.17, 0.23, 0.36], stars: 1, mist: 0.4, sun: [0.8, 0.13, 0.5], glow: [0.65, 0.78, 1] },
  ];
  function lightAt(hour) {
    const h = ((hour % 24) + 24) % 24;
    let i = 0;
    while (i < HOURS.length - 2 && h > HOURS[i + 1].h) i++;
    const a = HOURS[i], b = HOURS[i + 1];
    let k = clamp((h - a.h) / (b.h - a.h), 0, 1);
    k = k * k * (3 - 2 * k);
    const mix = (p, q) => (Array.isArray(p) ? p.map((v, j) => lerp(v, q[j], k)) : lerp(p, q, k));
    return { top: mix(a.top, b.top), low: mix(a.low, b.low), land: mix(a.land, b.land), stars: mix(a.stars, b.stars), mist: mix(a.mist, b.mist), sun: mix(a.sun, b.sun), glow: mix(a.glow, b.glow) };
  }

  const VERT = `#version 300 es
  in vec2 a; out vec2 uv;
  void main(){ uv = vec2(a.x*.5+.5, .5-a.y*.5); gl_Position = vec4(a,0.,1.); }`;

  const FRAG = `#version 300 es
  precision highp float;
  in vec2 uv; out vec4 o;
  uniform sampler2D tPhoto, tMask, tDepth, tTitle;
  uniform vec4 view, tBox;          // x, y, width, height inside the photo
  uniform vec2 mouse, lensAt;
  uniform float aspect, time, push, dark, iris, blur, titleA, stars, mist, seed;
  uniform vec3 top, low, land, sun, glow;
  const float HZ = .4635;           // the waterline on the far shore
  const vec2 LENS = vec2(${LENS[0]}, ${LENS[1]});
  const float IA = ${IMG.toFixed(4)};

  float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ return noise(p)*.55 + noise(p*2.1+7.)*.29 + noise(p*4.3+3.)*.16; }
  float lum(vec3 c){ return dot(c, vec3(.3,.59,.11)); }
  float title(vec2 p){
    vec2 q = (p-tBox.xy)/tBox.zw;
    if (q.x<0.||q.x>1.||q.y<0.||q.y>1.) return 0.;
    return texture(tTitle, q).a;
  }

  void main(){
    vec2 s = uv;
    vec2 p = view.xy + s*view.zw;

    // Near things slide further than far ones: with the pointer, and as
    // the camera pushes in. A few steps settle on the right depth.
    vec2 p0 = p;
    for (int i=0;i<3;i++){
      float d = texture(tDepth, p).r;
      p = p0 + mouse*(d-.45)*vec2(.022,.013);
      p = LENS + (p-LENS)*(1. - push*(d-.68)*.35);
    }
    vec3 m = texture(tMask, p).rgb;
    float water = m.g, sky = m.b;

    // Ripples: small and tight near the far shore, wider close by
    float wd = max(p.y-HZ, .0015);
    vec2 wp = vec2((p.x-.7)/(wd+.10)*7., 5./(wd+.05));
    float r1 = noise(wp*vec2(1.4,2.2)+vec2(time*.25, time*.9));
    float r2 = noise(wp*vec2(3.1,4.6)-vec2(time*.35, time*-.7));
    float rip = (r1+r2-1.);
    vec2 wob = vec2(rip*.010, rip*.004)*water*smoothstep(0.,.12,wd);
    vec3 c = texture(tPhoto, p+wob, blur).rgb;

    // The photo is soft and low-contrast on purpose; open it up
    vec3 n = clamp((c-.17)/.53, 0., 1.4);
    float L = lum(n);
    n = mix(vec3(L), n, 1.45);

    // Sky and water take their colour from the hour
    float sy = clamp(p.y/HZ, 0., 1.);
    vec3 skyCol = mix(top, low, pow(sy, 1.7)) * (.35 + .8*L);
    vec2 toSun = (p-sun.xy)*vec2(IA,1.);
    float halo = exp(-dot(toSun,toSun)*9.)*.55 + exp(-dot(toSun,toSun)*90.)*.5;
    skyCol += glow*halo*sun.z;
    float moon = smoothstep(.0165,.0145,length(toSun))*step(.5,stars)*smoothstep(.3,.45,sun.z)*step(1.,seed);
    float far = clamp(wd/(1.-HZ), 0., 1.);
    vec3 watCol = mix(low, top, .25+far*.75) * (.22 + .95*L) * (1. + rip*.45);
    float path = exp(-pow((p.x-sun.x)/(.035+wd*.42),2.));
    float spark = smoothstep(.62,.9,r1*r2*1.9);
    watCol += glow*sun.z*path*(.2+spark*.75)*smoothstep(0.,.02,wd);

    vec3 landCol = n*land;
    float haze = smoothstep(.09,.0,abs(p.y-(HZ-.02)))*(1.-m.r)*(1.-water);
    haze *= smoothstep(.14,.36,p.x);
    landCol = mix(landCol, low*.62, haze*.62);

    vec3 col = mix(landCol, skyCol, sky);
    col = mix(col, watCol, water);

    // Stars, kept off the horizon, plus the moon
    if (stars > .02) {
      vec2 g = p*vec2(IA,1.)*95.; vec2 id = floor(g);
      float h = hash(id+3.1);
      vec2 off = vec2(hash(id+9.7), hash(id+5.3))*.7+.15;
      float tw = .6+.4*sin(time*(1.+h*3.)+h*40.);
      float st = step(.9,h)*smoothstep(.13*(.4+h*.6),0.,length(fract(g)-off))*tw;
      col += vec3(.85,.92,1.)*st*stars*sky*smoothstep(.40,.12,p.y)*1.1;
      col = mix(col, vec3(1.75,1.68,1.5)*(.8+.35*noise(p*vec2(IA,1.)*150.)), moon*sky);
    }

    // His name, in the sky: the mask keeps it behind him and the branches
    vec3 ink = mix(vec3(1.,.965,.92), low+.25, .14)*2.1;
    float ta = title(p)*sky*titleA;
    col = mix(col, ink, ta*.95);
    // ...and its reflection, broken up by the ripples
    float refl = title(vec2(p.x+rip*.012, HZ-wd*.95+rip*.02))*water*titleA;
    col = mix(col, ink*(low*.4+.2), refl*.4*smoothstep(.30,.02,wd));

    // Mist, thickest along the shore, drifting in front of the letters
    float mz = exp(-pow((p.y-HZ-.01)/.085,2.));
    float mi = fbm(vec2(p.x*5.-time*.035, p.y*13.+time*.012));
    col = mix(col, low*.85+.03, clamp(mz*smoothstep(.28,.8,mi)*mist*.8*(1.-m.r),0.,.85));

    // Fireflies over the bank once it is dark
    if (stars > .3) {
      for (int i=0;i<14;i++){
        float f = float(i)+seed;
        vec2 fp = vec2(.42+.58*hash(vec2(f,1.7)), 0.);
        fp.y = mix(.60,.80,smoothstep(.45,1.,fp.x)) + (hash(vec2(f,8.1))-.62)*.17;
        fp += vec2(sin(time*.31+f*2.1), cos(time*.43+f*1.3))*vec2(.016,.014);
        vec2 dv = (p-fp)*vec2(IA,1.);
        float on = pow(max(0.,sin(time*(.5+hash(vec2(f,4.))*.7)+f*3.)),3.);
        float dd = dot(dv,dv);
        col += vec3(.85,1.,.42)*on*(exp(-dd*90000.)*1.2+exp(-dd*5000.)*.28)*stars;
      }
    }

    // Film finish: soft shoulder, vignette, fine grain
    col = 1.-exp(-col*1.75);
    col = mix(col, col*col*(3.-2.*col), .38);
    vec2 v = s-.5;
    col *= 1. - dot(v,v)*.5;
    col += (hash(s*vec2(913.,717.)+fract(time)*7.)-.5)*.028;

    // Into the lens: black glass spreads, then seven blades open
    vec2 q = (s-lensAt)*vec2(aspect,1.);
    float rad = length(q);
    float reach = dark*2.4;
    float glass = dark<=0. ? 0. : smoothstep(reach, reach*.55, rad);
    float ang = atan(q.y,q.x);
    float turn = 1.1-iris*1.2;
    float seg = 6.28318/7.;
    float a7 = mod(ang+turn, seg)-seg*.5;
    float poly = rad*cos(a7);
    float swirl = fract((ang+turn+rad*1.4)/seg);
    vec3 blade = vec3(.018,.021,.024) + vec3(.05,.055,.06)*pow(swirl,3.)*smoothstep(1.3,.0,rad);
    blade += vec3(.32,.30,.27)*smoothstep(.012,.0,abs(poly-iris*1.25))*step(.001,iris)*.5;
    col = mix(col, blade, glass);
    float hole = iris<=0. ? 0. : smoothstep(.0025,-.0025, poly-iris*1.25);
    float alpha = 1.-hole;
    o = vec4(clamp(col,0.,1.)*alpha, alpha);
  }`;

  function compile(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    return sh;
  }
  const picture = (src) => new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = no;
    i.src = src;
  });

  class Scene {
    constructor(canvas, opts) {
      this.cv = canvas;
      this.opts = opts || {};
      this.hour = this.shown = this.opts.hour || 0;
      this.push = this.dark = this.iris = 0;
      this.blur = 0;
      this.titleA = 1;
      this.mouse = [0, 0];
      this.mouseTo = [0, 0];
      this.scale = 1; // lowered if the device can't keep up
      this.slow = 0;
      this.ready = this.load();
    }

    async load() {
      const gl = this.cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "high-performance" });
      if (!gl) throw new Error("no webgl2");
      this.gl = gl;
      const prog = gl.createProgram();
      gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, "a");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      this.u = new Proxy({}, { get: (c, k) => (k in c ? c[k] : (c[k] = gl.getUniformLocation(prog, k))) });

      const small = Math.max(innerWidth, innerHeight) * Math.min(devicePixelRatio || 1, 2) < 1500 || innerWidth < 700;
      const files = [small ? "lake-m" : "lake", "mask", "depth"];
      const pics = await Promise.all(files.map((f) => picture(`assets/scene/${f}.webp`)));
      ["tPhoto", "tMask", "tDepth"].forEach((name, i) => {
        this.texture(i, name);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pics[i]);
        if (i === 0) {
          gl.generateMipmap(gl.TEXTURE_2D); // blurrier copies, for the focus pull
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        }
      });
      this.titleTex = this.texture(3, "tTitle");
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      this.tBox = [0, 0, 1, 1];
      this.cv.addEventListener("webglcontextlost", () => { this.dead = true; if (this.onlost) this.onlost(); });
      this.resize();
      new ResizeObserver(() => this.resize()).observe(this.cv);
    }

    texture(unit, name) {
      const gl = this.gl, t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.uniform1i(this.u[name], unit);
      return t;
    }

    // Which part of the photo fills the screen (like object-fit: cover)
    frame() {
      const A = this.w / this.h;
      const reg = this.opts.region; // [x, y, width, height] to stay inside
      let x, y, w, h;
      if (reg) {
        const RA = (reg[2] * IMG) / reg[3];
        if (A > RA) { w = reg[2]; h = (w * IMG) / A; x = reg[0]; y = reg[1] + (reg[3] - h) * 0.75; }
        else { h = reg[3]; w = (h * A) / IMG; x = reg[0] + (reg[2] - w) * 0.6; y = reg[1]; }
      } else if (A > IMG) { w = 1; h = IMG / A; x = 0; y = Math.min(0.045, (1 - h) * 0.25); }
      else { h = 1; w = A / IMG; y = 0; x = clamp(0.44 - w / 2, 0, 1 - w); }
      // A hair closer than needed, so the 3D shift never shows an edge
      const e = 0.012;
      return [x + w * e, y + h * e, w * (1 - 2 * e), h * (1 - 2 * e)];
    }

    resize() {
      const w = this.cv.clientWidth, h = this.cv.clientHeight;
      if (!w || !h) return;
      this.w = w; this.h = h;
      const dpr = Math.min(devicePixelRatio || 1, this.opts.dpr || 1.75) * this.scale;
      // Very tall sections don't need full detail
      const cap = Math.min(1, Math.sqrt(3.4e6 / (w * h * dpr * dpr)));
      this.cv.width = Math.round(w * dpr * cap);
      this.cv.height = Math.round(h * dpr * cap);
      this.gl.viewport(0, 0, this.cv.width, this.cv.height);
      this.view = this.frame();
      if (this.words) this.drawTitle();
      this.dirty = true;
    }

    // Letters are drawn once to a hidden canvas, then handed to the shader
    setTitle(first, last) {
      this.words = [first, last];
      if (this.w) this.drawTitle();
      this.dirty = true;
    }
    drawTitle() {
      const [vx, , vw] = this.view;
      const narrow = this.w / this.h < 1;
      const box = [vx, 0, vw, 0.46];
      const cw = Math.min(2400, Math.round(this.w * Math.min(devicePixelRatio || 1, 2)));
      const ch = Math.round((cw * box[3]) / box[2] / IMG);
      const c = document.createElement("canvas");
      c.width = cw; c.height = ch;
      const g = c.getContext("2d");
      const Y = (v) => (v / box[3]) * ch; // photo height -> canvas px
      g.fillStyle = "#fff";
      const fam = '"Gemunu Libre", "Arial Narrow", sans-serif';
      // Draw a line of text a given width wide with its lowest point at
      // "base" (Sinhala letters hang below the line, so measure them)
      const line = (text, weight, width, x, base, align, maxH) => {
        g.font = `${weight} 200px ${fam}`;
        const m = g.measureText(text);
        const ink = m.actualBoundingBoxRight + m.actualBoundingBoxLeft;
        let size = (200 * width) / ink;
        const hang = Math.max(0, m.actualBoundingBoxDescent - 4);
        const tall = ((m.actualBoundingBoxAscent + hang) * size) / 200;
        if (maxH && tall > maxH) size *= maxH / tall;
        g.font = `${weight} ${size}px ${fam}`;
        const k = size / 200;
        const at = align === "right" ? x - m.actualBoundingBoxRight * k : x + m.actualBoundingBoxLeft * k;
        g.fillText(text, at, base - hang * k);
      };
      const [first, last] = this.words;
      if (narrow) {
        line(first, 700, cw * 0.88, cw * 0.06, Y(0.188), "left", Y(0.115));
        line(last, 300, cw * 0.88, cw * 0.06, Y(0.241), "left", Y(0.05));
      } else {
        line(first, 700, cw * 0.77, cw * 0.965, Y(0.272), "right", Y(0.19));
        const x0 = ((LENS[0] + 0.045 - box[0]) / box[2]) * cw;
        line(last, 300, cw * 0.965 - x0, cw * 0.965, Y(0.338), "right", Y(0.042));
      }
      const gl = this.gl;
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, this.titleTex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      this.tBox = box;
    }

    render(dt, now) {
      if (this.dead || !this.w) return;
      // Drop the resolution a little if frames keep arriving late
      if (dt > 0.03) this.slow++; else this.slow = Math.max(0, this.slow - 0.5);
      if (this.slow > 40 && this.scale > 0.55) { this.scale *= 0.8; this.slow = 0; this.resize(); }

      const k = 1 - Math.pow(0.94, dt * 60);
      // Travel round the clock by the shorter way
      let dh = ((this.hour - this.shown + 36) % 24) - 12;
      this.shown = (this.shown + dh * k + 24) % 24;
      this.mouse[0] = lerp(this.mouse[0], this.mouseTo[0], k);
      this.mouse[1] = lerp(this.mouse[1], this.mouseTo[1], k);

      const gl = this.gl, u = this.u, L = lightAt(this.shown);
      if (this.opts.sun) L.sun = this.opts.sun;
      let [x, y, w, h] = this.view;
      let lx = (LENS[0] - x) / w, ly = (LENS[1] - y) / h;
      if (this.push > 0) {
        const e = this.push * this.push * (3 - 2 * this.push);
        const z = Math.exp(Math.log(11) * e);
        lx = lerp(lx, 0.5, e); ly = lerp(ly, 0.5, e);
        w /= z; h /= z;
        x = LENS[0] - lx * w; y = LENS[1] - ly * h;
      }
      gl.uniform4f(u.view, x, y, w, h);
      gl.uniform4f(u.tBox, ...this.tBox);
      gl.uniform2f(u.lensAt, lx, ly);
      gl.uniform2f(u.mouse, this.mouse[0], this.mouse[1]);
      gl.uniform1f(u.aspect, this.w / this.h);
      gl.uniform1f(u.time, (now / 1000) % 3600);
      gl.uniform1f(u.push, this.push);
      gl.uniform1f(u.dark, this.dark);
      gl.uniform1f(u.iris, this.iris);
      gl.uniform1f(u.blur, this.blur);
      gl.uniform1f(u.titleA, this.words ? this.titleA : 0);
      gl.uniform1f(u.stars, L.stars);
      gl.uniform1f(u.mist, L.mist);
      gl.uniform1f(u.seed, this.opts.region ? 40 : 0);
      for (const n of ["top", "low", "land", "sun", "glow"]) gl.uniform3f(u[n], ...L[n]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }
  window.Scene = Scene;
})();
