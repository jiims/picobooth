// The two effects that change the shape of a face. A small shader works out, for every pixel near
// the face, which pixel of the camera picture belongs there. Sizes are in face widths.
const FRAG = `precision highp float;
uniform sampler2D pic;
uniform vec2 size, mid, axis;      // of the picture; the point between the eyes; which way is right
uniform float u, flip, kind;       // the width of the face in pixels
uniform vec4 box;                  // the part of the face that changes: left, top, right, bottom
uniform float fine;                // how many neighbours the skin is mixed with
uniform vec2 eyeA, eyeB, nose, lips, chin;
uniform float half_;               // half the width of the mouth
uniform vec2 place, grow;          // where the big mouth goes, and how much bigger it is
uniform vec2 placeA, placeB;       // the same for the eyes
uniform float growA, growB, middle; // middle is half way between the sides of the face
uniform vec2 ring[20], lidA[20], lidB[20]; // the edges of the face and of the eyes with their lids
uniform sampler2D tones;           // the colour of the skin, left and right
uniform vec2 outer[20];            // the edge of the lips

vec3 at(vec2 q) {
  vec2 p = (mid + u * (axis * q.x + vec2(-axis.y, axis.x) * q.y)) / size;
  return texture2D(pic, vec2(mix(p.x, 1. - p.x, flip), p.y)).rgb;
}
float bell(vec2 d) { return exp(-dot(d, d)); }

// Grows (or shrinks) what is around c, most in the middle and not at all at distance r.
vec2 zoom(vec2 q, vec2 c, float r, vec2 much) {
  vec2 d = q - c;
  float t = min(1., length(d) / r), k = (1. - t * t) * (1. - t * t);
  return c + d / (1. + (much - 1.) * k);
}

// How far inside a lip line, negative outside.
float inside(vec2 p, vec2 v[20]) {
  float d = 1e3, s = -1.;
  vec2 b = v[19];
  for (int i = 0; i < 20; i++) {
    vec2 a = v[i], e = b - a, w = p - a;
    vec2 n = w - e * clamp(dot(w, e) / max(dot(e, e), 1e-6), 0., 1.);
    d = min(d, dot(n, n));
    if ((a.y > p.y) != (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) s = -s;
    b = a;
  }
  return s * sqrt(d);
}

// Print club: big round eyes, a small nose and chin, soft skin and pink cheeks.
vec4 club(vec2 q) {
  vec2 s = q;
  // The jaw comes in and the chin comes up.
  float low = smoothstep(nose.y - .12, lips.y + .06, q.y) * (1. - smoothstep(chin.y, chin.y + .42, q.y));
  float x = q.x - lips.x, side = smoothstep(0., .4, abs(x)) * (1. - smoothstep(.42, .95, abs(x)));
  s.x += sign(x) * side * low * .085;
  s.y += .06 * bell((q - chin + vec2(0., .03)) / vec2(.42, .24));
  s = zoom(s, nose, .17, vec2(.74, .86));
  s = zoom(s, lips, .2, vec2(.9, 1.));
  float r = min(.235, distance(eyeA, eyeB) * .5);
  s = zoom(s, eyeA, r, vec2(1.65, 2.05));
  s = zoom(s, eyeB, r, vec2(1.65, 2.05));

  vec3 c = at(s), sum = c;
  // Skin only: the inside of the face, and only neighbours of nearly the same colour, so eyes,
  // brows and hair stay sharp.
  vec2 face = (s - vec2(lips.x * .5, chin.y * .4)) / vec2(.52, chin.y * .4 + .4);
  float skin = 1. - smoothstep(.75, 1.05, length(face));
  if (skin > 0.) {
    // The lips keep their own colour.
    float lip = abs(s.y - lips.y) < .3 && abs(s.x - lips.x) < .4 ? smoothstep(-.02, .01, inside(s, outer)) : 0.;
    float all = 1.;
    for (int i = 0; i < 16; i++) {
      if (float(i) >= fine) break;
      float a = float(i) * 2.4, far = .008 + .035 * float(i) / fine;
      vec3 n = at(s + far * vec2(cos(a), sin(a))), d = n - c;
      float w = exp(-dot(d, d) * 90.);
      sum += n * w; all += w;
    }
    c = mix(c, sum / all, .85 * skin);
    c = mix(c, 1. - (1. - c) * (1. - c * .32), skin * (1. - lip)); // a soft light, whatever the skin colour
  }
  float pink = bell((s - vec2(eyeA.x - .03, nose.y - .05)) / vec2(.13, .1)) + bell((s - vec2(eyeB.x + .03, nose.y - .05)) / vec2(.13, .1));
  c = mix(c, c * vec3(1.05, .74, .78) + vec3(.03, 0., .01), min(1., pink) * .6 * skin);
  // A red shade under and beside the eyes.
  float shade = bell((q - eyeA - vec2(-.07, .05)) / vec2(.12, .06)) + bell((q - eyeB - vec2(.07, .05)) / vec2(.12, .06));
  c = mix(c, c * vec3(1., .72, .72), min(1., shade) * .5);
  float seen = max(smoothstep(0., .002, distance(s, q)), max(skin, min(1., shade)));
  return vec4(c, seen);
}

// How much of a cut-out shows at p: whole inside its edge, and fading out softly just past it.
float cut(vec2 p, vec2 v[20], vec2 c, float r, float soft) {
  return distance(p, c) > r + soft ? 0. : smoothstep(-soft, .002, inside(p, v));
}

// Big mouth: the face is covered with its own skin colour, and the eyes and the lips are cut out
// along their edges, made huge and put back on top, past the sides of the face. They are only made
// bigger, never bent, and they stay live.
vec4 paste(vec2 q) {
  // From the front to the back, so that nothing hidden is worked out.
  vec4 sum = vec4(0.);
  vec2 p = eyeB + (q - placeB) / growB;
  float k = cut(p, lidB, eyeB, .16, .024);
  if (k > 0.) sum = vec4(at(p), 1.) * k;
  p = eyeA + (q - placeA) / growA;
  k = sum.a < 1. ? cut(p, lidA, eyeA, .16, .024) * (1. - sum.a) : 0.;
  if (k > 0.) sum += vec4(at(p), 1.) * k;
  p = lips + (q - place) / grow;
  k = sum.a < 1. ? cut(p, outer, lips, half_ + .08, .026) * (1. - sum.a) : 0.;
  if (k > 0.) sum += vec4(at(p), 1.) * k;
  if (sum.a >= 1. || abs(q.x - middle) > .62 || q.y > chin.y + .02) return vec4(sum.rgb / max(sum.a, 1e-4), sum.a);

  float deep = inside(q, ring), seen = smoothstep(0., q.y < -.1 ? .03 + min(1., (-.1 - q.y) * 6.) * .08 : .03, deep);
  vec3 c = at(q);
  if (seen > 0.) {
    // One half of the face may be in more light than the other.
    vec3 skin = mix(texture2D(tones, vec2(.25, .5)).rgb, texture2D(tones, vec2(.75, .5)).rgb, smoothstep(-.45, .45, q.x - middle));
    // A fringe and hair at the very edge stay in front.
    float rim = max(smoothstep(-.2, -.28, q.y), 1. - smoothstep(.03, .06, deep));
    seen *= 1. - rim * smoothstep(.16, .32, distance(c, skin));
    c = mix(c, skin, seen);
  }
  seen *= 1. - sum.a;
  sum += vec4(c, 1.) * seen;
  return vec4(sum.rgb / max(sum.a, 1e-4), sum.a);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) - mid;
  vec2 q = vec2(dot(p, axis), dot(p, vec2(-axis.y, axis.x))) / u;
  if (q.x < box.x || q.y < box.y || q.x > box.z || q.y > box.w) discard;
  vec4 c = kind < .5 ? club(q) : paste(q);
  gl_FragColor = vec4(clamp(c.rgb, 0., 1.) * c.a, c.a);
}`;

// Finds the colour of the skin on each half of the face from spots on the cheeks and the nose, sorted
// from left to right. Spots that are unlike the rest, such as a strand of hair or glasses, count less.
const TONES = `precision highp float;
uniform sampler2D pic;
uniform vec2 spots[20];
uniform vec2 spot;
vec3 tone(vec2 p) {
  vec3 sum = vec3(0.);
  for (int i = 0; i < 9; i++) sum += texture2D(pic, p + spot * (vec2(mod(float(i), 3.), floor(float(i) / 3.)) - 1.)).rgb;
  return sum / 9.;
}
void main() {
  vec3 mean = vec3(0.), sum = vec3(0.);
  float all = 0.;
  for (int i = 0; i < 20; i++) mean += tone(spots[i]) / 20.;
  for (int i = 0; i < 20; i++) {
    vec3 c = tone(spots[i]), d = c - mean;
    float side = float(i) / 19., w = exp(-dot(d, d) * 60.) * mix(gl_FragCoord.x < 1. ? 1. - side : side, .5, .3) + 1e-4;
    sum += c * w; all += w;
  }
  gl_FragColor = vec4(sum / all, 1.);
}`;

let gl = null, main = null, tones = null, at = null;
function build(frag) {
  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, 'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }'], [gl.FRAGMENT_SHADER, frag]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(program, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s));
  }
  gl.bindAttribLocation(program, 0, 'p');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  const spots = {};
  return {program, at: (name) => (spots[name] ??= gl.getUniformLocation(program, name))};
}
function texture(unit) {
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, t);
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
}
function begin() {
  if (gl && !gl.isContextLost()) return true;
  gl = document.createElement('canvas').getContext('webgl', {premultipliedAlpha: true, antialias: false, depth: false});
  if (!gl) return false;
  main = build(FRAG); tones = build(TONES);
  if (!main || !tones) { gl = null; return false; }
  at = main.at;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const row = texture(1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 2, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  tones.frame = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, tones.frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, row, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  texture(0);
  gl.useProgram(main.program);
  gl.uniform1i(at('tones'), 1);
  gl.useProgram(tones.program);
  gl.uniform1i(tones.at('pic'), 0);
  gl.enable(gl.SCISSOR_TEST);
  return true;
}

// Draws the changed faces, and nothing else, on a clear canvas of w by h. `faces` are measured
// faces, `mirror` flips the source, and `fine` is for a photo, not a moving picture. Returns null if this browser can't.
export function warp(source, mirror, kind, faces, w, h, fine) {
  if (!begin()) return null;
  const c = gl.canvas;
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  gl.useProgram(main.program);
  gl.viewport(0, 0, w, h);
  gl.scissor(0, 0, w, h);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
  gl.uniform2f(at('size'), w, h);
  gl.uniform1f(at('flip'), mirror ? 1 : 0);
  gl.uniform1f(at('kind'), kind === 'eyes' ? 0 : 1);
  gl.uniform1f(at('fine'), fine ? 16 : 8);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  for (const f of faces) {
    const mid = f.mid(...f.eyes), cos = Math.cos(f.turn), sin = Math.sin(f.turn);
    const own = (p) => { const x = (p.x - mid.x) / f.u, y = (p.y - mid.y) / f.u; return [x * cos + y * sin, y * cos - x * sin]; };
    const put = (name, p) => gl.uniform2fv(at(name), own(p));
    gl.uniform2f(at('mid'), mid.x, mid.y);
    gl.uniform2f(at('axis'), cos, sin);
    gl.uniform1f(at('u'), f.u);
    put('eyeA', f.eyes[0]); put('eyeB', f.eyes[1]); put('nose', f.p.nose); put('lips', f.mouth); put('chin', f.p.chin);
    gl.uniform1f(at('half_'), f.wide / f.u / 2);
    gl.uniform2fv(at('outer'), f.outer.flatMap(own));
    const [lx, ly] = own(f.mouth), cy = own(f.p.chin)[1];
    const sideways = own(f.mid(...f.sides))[0];
    if (kind === 'mouth') {
      const lipYs = f.outer.map((p) => own(p)[1]), across = f.far(...f.sides) / f.u, mx = sideways;
      // Wider than the face, whether the mouth is small or smiling, and never too tall when it opens.
      const wider = Math.min(3.9, 1.2 * f.u / f.wide), taller = Math.min(wider, .7 / (Math.max(...lipYs) - Math.min(...lipYs)));
      gl.uniform2f(at('grow'), wider, taller);
      gl.uniform2f(at('place'), (lx + mx) / 2, .5);
      gl.uniform1f(at('middle'), mx);
      gl.uniform2fv(at('ring'), f.ring.flatMap(own));
      f.lids.forEach((lid, i) => {
        const side = 'AB'[i], eye = lid.map(own), xs = eye.map((p) => p[0]);
        gl.uniform2fv(at('lid' + side), eye.flat());
        gl.uniform1f(at('grow' + side), Math.min(4, .68 / (Math.max(...xs) - Math.min(...xs))));
        gl.uniform2f(at('place' + side), mx + (i ? .46 : -.46) * across, -.2);
      });
      gl.useProgram(tones.program);
      gl.uniform2fv(tones.at('spots'), [...f.skin].sort((a, b) => own(a)[0] - own(b)[0]).flatMap((p) => [mirror ? 1 - p.x / w : p.x / w, p.y / h]));
      gl.uniform2f(tones.at('spot'), f.u * .012 / w, f.u * .012 / h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, tones.frame);
      gl.viewport(0, 0, 2, 1);
      gl.scissor(0, 0, 2, 1);
      gl.disable(gl.BLEND);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.useProgram(main.program);
    }
    // Only the pixels around this face are worked out.
    const [l, t, r, b] = kind === 'eyes' ? [lx - .95, -.5, lx + .95, cy + .45] : [sideways - 1.05, -.62, sideways + 1.05, Math.max(.95, cy + .02)];
    gl.uniform4f(at('box'), l, t, r, b);
    const spots = [[l, t], [r, t], [l, b], [r, b]].map(([x, y]) => [mid.x + f.u * (x * cos - y * sin), mid.y + f.u * (x * sin + y * cos)]);
    const xs = spots.map((s) => s[0]), ys = spots.map((s) => s[1]), left = Math.floor(Math.min(...xs)), low = Math.ceil(Math.max(...ys));
    gl.scissor(left, h - low, Math.max(0, Math.ceil(Math.max(...xs)) - left), Math.max(0, low - Math.floor(Math.min(...ys))));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return c;
}
