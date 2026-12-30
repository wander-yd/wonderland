// 會反射的鏡子：從鏡子後面把屋子再畫一次。
// Mirrors that really reflect. The house is drawn a second time, from behind the glass, for one mirror at a time:
// the largest one in the picture that is close, in view and not behind a wall. Any other, and all of them
// while saving power, show a still picture of the empty room: taken once, all round, and shifted to where you stand.
//
//   glass.on            whether a mirror reflects now
//   glass.sees(ball)    whether something shows in it, for what is only drawn while it is in the picture
//   glass.eye           the camera behind the glass
//
// The mirrors are listed in src/layout.js. The camera behind the glass looks straight out through it and its picture
// ends exactly at the edge of the part you can see, so no point of it is drawn for nothing, and the glass itself is
// where the picture begins: whatever stands behind the wall is left out.
import * as THREE from 'three';
import { mirrors, rooms, roofY, FLOOR_Y, SLAB } from './layout.js';
import { Shapes } from './shapes.js';
import { drawShapes } from './draw.js';
import { clock } from './materials.js';
import { RANGE, sources } from './light.js';

// reach: metres from the camera to the glass. sharp: points of the reflection for each point of the screen. most: its longest side.
// 可以改：reach 是離鏡子幾公尺內才真的反射，sharp 是清楚程度。兩個都越大越吃力，因為屋子要多畫一次。
export const LEVELS = { high: { reach: 6, sharp: 1, most: 1280, smooth: 4 }, medium: { reach: 4.5, sharp: 0.7, most: 768, smooth: 2 }, low: null };
const TOUCH = 0.7, EDGE = 1, FADE = 0.25, STEP = 128, STILL = 512, NEAR = 9;      // a finger's screen is small and sharp: less will do. EDGE: metres over which it fades in

const eye = new THREE.PerspectiveCamera(), view = new THREE.Frustum(), m = new THREE.Matrix4();
export const glass = { on: false, eye, sees: ball => glass.on && view.intersectsSphere(ball) };

// A mirror as numbers. out: the way it looks. right: to the right in the picture that the eye behind it sees.
export function plan(o) {
  const e = o.face === 'e', y = FLOOR_Y[o.f], out = e ? [1, 0, 0] : [0, 0, 1], right = e ? [0, 0, 1] : [-1, 0, 0];
  const at = (a, h) => e ? [o.at, y + h, a] : [a, y + h, o.at], along = a => e ? a : -a;
  return { ...o, out, right, deep: o.panes.map(q => q[4] ?? 0), panes: o.panes.map(([a, b, lo, hi]) => { const [p, q] = e ? [b, a] : [a, b]; return [at(p, lo), at(q, lo), at(q, hi), at(p, hi)]; }), u: p => along(e ? p[2] : p[0]) };
}
// The part of a pane inside the picture. planes: { normal, constant }, inside is where the distance is above 0.
export function clip(points, planes) {
  for (const { normal: n, constant: c } of planes) {
    const far = p => n.x * p[0] + n.y * p[1] + n.z * p[2] + c, next = [];
    points.forEach((p, i) => { const q = points[(i + 1) % points.length], a = far(p), b = far(q); if (a >= 0) next.push(p); if (a >= 0 !== b >= 0) { const t = a / (a - b); next.push(p.map((v, k) => v + (q[k] - v) * t)); } });
    points = next; if (!points.length) break;
  }
  return points;
}
// Whether a straight line from a to b runs into one of the blocks. The last two centimetres don't count.
export function hides(blocks, a, b) {
  const d = b.map((v, i) => v - a[i]), end = 1 - 0.02 / Math.max(0.02, Math.hypot(...d));
  return blocks.some(o => {
    let t0 = 0, t1 = end;
    for (const [i, lo, hi] of [[0, o.x0, o.x1], [1, o.y0, o.y1], [2, o.z0, o.z1]]) {
      if (Math.abs(d[i]) < 1e-9) { if (a[i] <= lo || a[i] >= hi) return false; continue; }
      const p = (lo - a[i]) / d[i], q = (hi - a[i]) / d[i]; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); if (t0 >= t1) return false;
    }
    return true;
  });
}
// The room as a box, [low corner, high corner], and where in it the still picture is taken.
export function roomBox(o, mid) {
  const { r: [x, z, w, d] } = rooms.find(r => r.id === o.id), y = FLOOR_Y[o.f], top = o.f ? roofY(x + w / 2) : 3 - SLAB, lo = [x + 0.07, y, z + 0.07], hi = [x + w - 0.07, top, z + d - 0.07], i = o.face === 'e' ? 0 : 2;
  const spot = [...mid]; spot[i] += Math.min(1, (hi[i] - mid[i]) / 2); spot[1] = y + 1.5; return { lo, hi, spot };
}
// Puts the eye behind the glass. part: [left, right, bottom, top] of what is seen, in metres along the mirror.
export function behind(cam, mirror, from, part) {
  const { out, right, at } = mirror, i = out[0] ? 0 : 2, far = from[i] - at, spot = [...from]; spot[i] = at - far;
  cam.position.set(...spot); cam.quaternion.setFromRotationMatrix(m.makeBasis(new THREE.Vector3(...right), new THREE.Vector3(0, 1, 0), new THREE.Vector3(...out).negate())); cam.updateMatrixWorld();
  const near = far + 0.002, k = near / far, u = mirror.u(spot);
  cam.near = near; cam.far = 150; cam.projectionMatrix.makePerspective((part[0] - u) * k, (part[1] - u) * k, (part[3] - spot[1]) * k, (part[2] - spot[1]) * k, near, cam.far); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
}

// three.js then draws with the very shaders of the screen, colours and all. Without this every one of them would be made again at the first mirror.
export function asScreen(t) { t.isXRRenderTarget = true; t.texture.colorSpace = THREE.SRGBColorSpace; t.texture.internalFormat = 'RGBA8'; return t; }

export function createMirrors({ scene, world, renderer, tracer, house, snow, sharp, touch = false, trees = () => {} }) {
  const walls = world.blocks.filter(b => b.kind !== 'glass' && b.kind !== 'hidden' && (b.cam || b.kind === 'post'));
  let level = LEVELS.high, now = null, k = 0, size = [0, 0], part = null, target = null;
  const list = mirrors.map(o => {
    const p = plan(o), g = new THREE.BufferGeometry(), pos = [], edge = [], idx = [];
    p.panes.forEach((c, i) => { const w = Math.hypot(c[1][0] - c[0][0], c[1][2] - c[0][2]), h = c[2][1] - c[0][1]; pos.push(...c.map(q => q.map((v, j) => v + p.out[j] * p.deep[i])).flat()); edge.push(0, 0, w, h, w, 0, w, h, w, h, w, h, 0, h, w, h); idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 4)); g.setIndex(idx);
    const mid = p.panes.flat().reduce((s, c) => s.map((v, j) => v + c[j] / p.panes.length / 4), [0, 0, 0]), n = p.out, front = mid.map((v, j) => v + n[j] * 0.05);
    const light = Math.min(1, 0.25 + 0.55 * Math.sqrt(sources.reduce((s, l) => s + tracer.lamp(front, n, l), 0)));
    const uniforms = { picture: { value: null }, share: { value: 0 }, part: { value: new THREE.Vector4(0, 0, 1, 1) }, fill: { value: new THREE.Vector2(1, 1) }, right: { value: new THREE.Vector3(...p.right) }, light: { value: light },
      room: { value: null }, known: { value: 0 }, out_: { value: new THREE.Vector3(...p.out) }, lo: { value: new THREE.Vector3() }, hi: { value: new THREE.Vector3() }, spot: { value: new THREE.Vector3() } };
    const box = roomBox(o, mid); for (const n of ['lo', 'hi', 'spot']) uniforms[n].value.set(...box[n]);
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, toneMapped: false,
      vertexShader: 'attribute vec4 edge; varying vec4 vEdge; varying vec3 vAt; void main(){ vEdge = edge; vAt = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      // The picture is stored just as the screen shows it, so it goes out untouched. The rim is ground at a slant and bends what you see a little.
      fragmentShader: `varying vec4 vEdge; varying vec3 vAt; uniform sampler2D picture; uniform float share, light; uniform vec4 part; uniform vec2 fill; uniform vec3 right, out_, lo, hi, spot; uniform samplerCube room; uniform float known;
        void main(){ vec2 a = vEdge.xy, b = vEdge.zw - a, slant = smoothstep(0.012, 0.010, a) - smoothstep(0.012, 0.010, b); float rim = max(abs(slant.x), abs(slant.y));
          vec2 at = (vec2(dot(vAt, right), vAt.y) + slant * 0.012 - part.xy) / part.zw;
          float across = a.y / vEdge.w * 0.75 + a.x / vEdge.z * 0.35, sheen = smoothstep(0.38, 0.5, across) - smoothstep(0.62, 0.74, across) + 0.5 * smoothstep(0.80, 0.86, across);
          vec3 plain = mix(vec3(0.46, 0.49, 0.49), vec3(0.68, 0.71, 0.70), clamp(across * 0.6 + sheen * 0.35, 0.0, 1.0)) * light;
          if (known > 0.0 && share < 1.0) { vec3 way = reflect(normalize(vAt - cameraPosition), out_), far = max((lo - vAt) / way, (hi - vAt) / way);
            plain = mix(plain, textureCube(room, vAt + way * min(far.x, min(far.y, far.z)) - spot).rgb * vec3(0.95, 0.975, 0.965), known); }
          vec3 c = share > 0.0 ? mix(plain, texture2D(picture, clamp(at, 0.002, 0.998) * fill).rgb * vec3(0.95, 0.975, 0.965), share) : plain;
          gl_FragColor = vec4(c + rim * 0.05 * light, 1.0); }` }));
    mesh.name = 'mirror-' + p.id; scene.add(mesh); if (p.frame) scene.add(frame(o)); return { ...p, mid, mesh, uniforms, still: null, face: 0 };
  });

  // A plain wooden frame, in the light of the lamps around it.
  function frame(p) {      // p: as in layout.js
    const s = new Shapes(), w = 0.045, o = { shade: false }, e = p.face === 'e', out = e ? [1, 0, 0] : [0, 0, 1], q = p.at - 0.026, f = p.at + 0.012;
    for (const [a, b, lo, hi] of p.panes) { const y = FLOOR_Y[p.f]; for (const [c, d, l, h] of [[a - w, b + w, hi, hi + w], [a - w, b + w, lo - w, lo], [a - w, a, lo, hi], [b, b + w, lo, hi]]) e ? s.box(q, y + l, c, f, y + h, d, 'timber', 0x765640, o) : s.box(c, y + l, q, d, y + h, f, 'timber', 0x765640, o); }
    const bytes = Object.values(s.groups).flatMap(({ pos, nor }) => Array.from({ length: pos.length / 3 }, (_, i) => {
      const n = nor.slice(i * 3, i * 3 + 3), at = pos.slice(i * 3, i * 3 + 3).map((v, j) => v + n[j] * 0.01 + out[j] * 0.03), sum = [0.06, 0.05, 0.04];
      for (const l of sources) { const t = tracer.lamp(at, n, l) + 0.12 * tracer.lamp(at, out, l); for (let j = 0; j < 3; j++) sum[j] += t * l.c[j]; }
      return [...sum.map(v => Math.min(255, Math.sqrt(v / RANGE) * 255)), 0];
    }).flat());
    return drawShapes(s, sharp, { data: btoa(String.fromCharCode(...bytes)), count: bytes.length / 4 });
  }

  // What of a mirror is in the picture, and how large. Null when it does not reflect from here.
  const cone = new THREE.Frustum(), v = new THREE.Vector3();
  function look(o, lens, from, reach) {
    const i = o.out[0] ? 0 : 2; if (from[i] - o.at < 0.03) return null;
    const near = Math.hypot(...o.mid.map((c, j) => c - from[j])); if (near > reach) return null;
    const seen = o.panes.map(c => clip(c, cone.planes.slice(0, 4))).filter(c => c.length > 2); if (!seen.length) return null;
    const middle = c => c.reduce((s, p) => s.map((q, j) => q + p[j] / c.length), [0, 0, 0]);
    if (!seen.some(c => { const mid = middle(c); return [mid, ...c.map(p => p.map((q, j) => q + (mid[j] - q) * 0.12))].some(p => !hides(walls, from, p)); })) return null;
    const all = seen.flat(), us = all.map(o.u), ys = all.map(p => p[1]), px = all.map(p => { v.set(...p).project(lens); return [v.x, v.y]; }), span = l => Math.max(...l) - Math.min(...l);
    return { o, near, part: [Math.min(...us), Math.max(...us), Math.min(...ys), Math.max(...ys)], wide: span(px.map(p => p[0])) / 2, tall: span(px.map(p => p[1])) / 2 };
  }

  // The still picture, one side of the room in each frame. empty(true) sends everybody out, empty(false) lets them back.
  const all = new THREE.CubeCamera(0.05, 150, null), side = new THREE.PerspectiveCamera(90, 1, 0.05, 150); let next = null;
  function photograph(lens, empty) {
    const o = next; if (!o) return; const t = o.still ??= asScreen(new THREE.WebGLCubeRenderTarget(STILL, { generateMipmaps: false })), was = snow.px.value, dots = STILL / lens.projectionMatrix.elements[5] / renderer.domElement.height;
    if (all.coordinateSystem !== renderer.coordinateSystem) { all.coordinateSystem = renderer.coordinateSystem; all.updateCoordinateSystem(); }
    all.position.copy(o.uniforms.spot.value); all.updateMatrixWorld(); const from = all.children[o.face]; side.projectionMatrix.copy(from.projectionMatrix); side.projectionMatrixInverse.copy(from.projectionMatrixInverse); from.matrixWorld.decompose(side.position, side.quaternion, side.scale); side.updateMatrixWorld();
    empty(true); o.mesh.visible = false; trees(side); snow.px.value = was * dots; clock.dots.value = dots;
    renderer.setRenderTarget(t, o.face); renderer.render(scene, side); renderer.setRenderTarget(null);
    empty(false); o.mesh.visible = true; trees(lens, glass); snow.px.value = was; clock.dots.value = 1;
    if (++o.face === 6) { o.uniforms.room.value = t.texture; next = null; }
  }

  return {
    photograph,
    // A pane on a door that slides: moves it along the wall by so many metres from where it hangs in layout.js.
    slide(id, i, by) {
      const o = list.find(q => q.id === id), a = o.mesh.geometry.attributes.position, j = o.out[0] ? 2 : 0; o.home ??= o.panes.map(c => c.map(q => [...q]));
      o.home[i].forEach((q, k) => { o.panes[i][k][j] = q[j] + by; a.setComponent(i * 4 + k, j, q[j] + by); }); a.needsUpdate = true; o.mesh.geometry.computeBoundingSphere();
    },
    // The house looks different now: take the still pictures again, each when its mirror is next seen.
    forget() { next = null; for (const o of list) { o.still?.dispose(); o.still = null; o.face = 0; o.uniforms.room.value = null; o.uniforms.known.value = 0; } },
    list, get now() { return glass.on ? now : null; }, get size() { return size; }, get target() { return target; },
    detail(to) { level = LEVELS[to]; target?.dispose(); target = null; },
    // Once the camera stands, before anyone moves: which mirror, and what it will show.
    aim(dt, lens) {
      glass.on = false; {
        lens.updateMatrixWorld(); cone.setFromProjectionMatrix(m.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse)); const from = lens.position.toArray();
        const near = list.map(o => look(o, lens, from, NEAR)).filter(Boolean).sort((a, b) => b.wide * b.tall - a.wide * a.tall), seen = level ? near.filter(s => s.near <= level.reach) : [];
        next = near.find(s => s.o.face < 6)?.o ?? null; for (const { uniforms: u } of list) if (u.room.value) u.known.value = Math.min(1, u.known.value + dt / FADE);
        let hit = seen.find(s => s.o === now);
        if (!hit) { now = null; k = 0; } const best = seen[0];
        if (best && best.o !== now) { k = Math.max(0, k - dt / FADE); if (!k) { now = best.o; hit = best; } } else if (best) k = Math.min(1, k + dt / FADE);
        if (hit) {
          const px = renderer.domElement, less = touch ? TOUCH : 1; let w = hit.wide * px.width * level.sharp * less, h = hit.tall * px.height * level.sharp * less; const s = Math.min(1, level.most * less / Math.max(w, h));
          size = [Math.max(16, Math.round(w * s)), Math.max(16, Math.round(h * s))]; part = hit.part; if (part[1] - part[0] > 0.002 && part[3] - part[2] > 0.002) {
            glass.on = true; behind(eye, now, from, part); view.setFromProjectionMatrix(m.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
            now.uniforms.part.value.set(part[0], part[2], part[1] - part[0], part[3] - part[2]); now.uniforms.share.value = Math.max(0.001, k * Math.min(1, (level.reach - hit.near) / EDGE));
          }
        }
      }
      for (const o of list) if (!glass.on || o !== now) o.uniforms.share.value = 0;
    },
    // Draws what the mirror shows. lens: the camera of the screen, for the size of lamps' glow and snow.
    draw(lens) {
      if (!glass.on) return; const [w, h] = size, up = n => Math.ceil(n / STEP) * STEP;
      if (!target || target.width < w || target.height < h) {
        const W = Math.max(up(w), target?.width ?? 0), H = Math.max(up(h), target?.height ?? 0);
        if (target) target.setSize(W, H); else {
          target = asScreen(new THREE.WebGLRenderTarget(W, H, { samples: level.smooth }));
        }
      }
      target.viewport.set(0, 0, w, h); target.scissor.set(0, 0, w, h); target.scissorTest = true;
      const { px } = snow, was = px.value, dots = eye.projectionMatrix.elements[5] * h / lens.projectionMatrix.elements[5] / renderer.domElement.height;
      now.mesh.visible = false; px.value = was * dots; clock.dots.value = dots;
      renderer.setRenderTarget(target); renderer.render(scene, eye); renderer.setRenderTarget(null);
      now.mesh.visible = true; px.value = was; clock.dots.value = 1; now.uniforms.picture.value = target.texture; now.uniforms.fill.value.set(w / target.width, h / target.height);
    },
  };
}
