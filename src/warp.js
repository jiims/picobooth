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
uniform float lipTop, lipLow, base; // how high the lips and the underside of the nose are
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

// Runs from a to b while x runs from x0 to x1, starting as steep as m0 and ending as steep as m1.
float ease(float x, float x0, float x1, float a, float b, float m0, float m1) {
  float w = x1 - x0, t = clamp((x - x0) / w, 0., 1.), t2 = t * t, t3 = t2 * t;
  return (2. * t3 - 3. * t2 + 1.) * a + (t3 - 2. * t2 + t) * w * m0 + (3. * t2 - 2. * t3) * b + (t3 - t2) * w * m1;
}

// Big mouth: the smile is pulled out sideways, almost from ear to ear, and sits right under the
// eyes where the nose was. Every part of the mouth is stretched by the same amount, so that it gets
// wide and does not bulge.
const float UNDER = .19, EYES = .05, TALL = 1.2; // where the mouth starts, where the eyes end
vec4 grin(vec2 q) {
  float x = abs(q.x - lips.x), wide = clamp(.41, half_ * 1.3, half_ * 2.1), edge = wide + .2;
  float top = min(UNDER, lipTop - .02), low = top + (lipLow - lipTop) * TALL, end = chin.y + .4;
  // Up and down: the eyes stay, the mouth moves up, and the chin follows it.
  float y = q.y;
  if (y > EYES && y < top) y = ease(y, EYES, top, EYES, lipTop, 1., 1. / TALL);
  else if (y >= top && y <= low) y = lipTop + (y - top) / TALL;
  else if (y > low && y < end) y = ease(y, low, end, lipLow, end, 1. / TALL, 1.);
  // Sideways: even up to the corner of the mouth, then a smooth curve to where nothing moves.
  float from = half_ / wide, sx = x < wide ? x * from : x < edge ? ease(x, wide, edge, half_, edge, from, 1.) : x;
  float k = smoothstep(EYES, top - .02 + .16 * smoothstep(wide, edge, x), q.y) * (1. - smoothstep(mix(top, low, .7), low + .55, q.y));
  vec2 s = vec2(lips.x + sign(q.x - lips.x) * mix(x, sx, k), mix(y, q.y, smoothstep(wide + .02, wide + .34, x)));
  vec3 c = at(s);
  // The nose is covered with skin from the cheeks on both sides of it.
  float cover = (1. - smoothstep(.6, 1., abs(s.x - mix(nose.x, lips.x, .3)) / mix(.1, .26, smoothstep(.02, .14, s.y)))) * smoothstep(-.02, .1, s.y) * (1. - smoothstep(base, max(base + .02, lipTop - .008), s.y));
  if (cover > 0.) {
    vec3 left = vec3(0.), right = vec3(0.);
    for (int i = 0; i < 6; i++) {
      float n = float(i), down = mix(.17, base, n / 5.), in_ = .235 + .02 * mod(n, 2.);
      left += at(vec2(nose.x - in_, down));
      right += at(vec2(nose.x + in_, down));
    }
    c = mix(c, mix(left, right, smoothstep(-.24, .24, s.x - nose.x)) / 6., cover);
  }
  return vec4(c, max(cover, smoothstep(0., .002, distance(s, q))));
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) - mid;
  vec2 q = vec2(dot(p, axis), dot(p, vec2(-axis.y, axis.x))) / u;
  if (q.x < box.x || q.y < box.y || q.x > box.z || q.y > box.w) discard;
  vec4 c = kind < .5 ? club(q) : grin(q);
  gl_FragColor = vec4(clamp(c.rgb, 0., 1.) * c.a, c.a);
}`;

let gl = null, at = null;
function begin() {
  if (gl && !gl.isContextLost()) return true;
  gl = document.createElement('canvas').getContext('webgl', {premultipliedAlpha: true, antialias: false, depth: false});
  if (!gl) return false;
  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, 'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }'], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(program, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s));
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl = null; return false; }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.enable(gl.SCISSOR_TEST);
  at = (name) => gl.getUniformLocation(program, name);
  return true;
}

// Draws the changed faces, and nothing else, on a clear canvas of w by h. `faces` are measured
// faces, `mirror` flips the source, and `fine` is for a photo, not a moving picture. Returns null if this browser can't.
export function warp(source, mirror, kind, faces, w, h, fine) {
  if (!begin()) return null;
  const c = gl.canvas;
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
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
    const lipYs = f.outer.map((p) => own(p)[1]);
    gl.uniform1f(at('lipTop'), Math.min(...lipYs));
    gl.uniform1f(at('lipLow'), Math.max(...lipYs));
    gl.uniform1f(at('base'), own(f.p.base)[1]);
    // Only the pixels around this face are worked out.
    const [lx, ly] = own(f.mouth), cy = own(f.p.chin)[1];
    const [l, t, r, b] = kind === 'eyes' ? [lx - .95, -.5, lx + .95, cy + .45] : [lx - .76, -.03, lx + .76, cy + .41];
    gl.uniform4f(at('box'), l, t, r, b);
    const spots = [[l, t], [r, t], [l, b], [r, b]].map(([x, y]) => [mid.x + f.u * (x * cos - y * sin), mid.y + f.u * (x * sin + y * cos)]);
    const xs = spots.map((s) => s[0]), ys = spots.map((s) => s[1]), left = Math.floor(Math.min(...xs)), low = Math.ceil(Math.max(...ys));
    gl.scissor(left, h - low, Math.max(0, Math.ceil(Math.max(...xs)) - left), Math.max(0, low - Math.floor(Math.min(...ys))));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return c;
}
