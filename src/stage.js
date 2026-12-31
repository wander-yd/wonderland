// 捏角色時的鏡頭：站到你面前，避開選單。
// While a page about yourself is open, the camera stands in front of you and keeps what you are changing in the part of the screen that the menu leaves free.
//
//   stage.open(true, 'front' | 'back' | 'face' | 'hair'), stage.show('back'), stage.fit() when the free part changed
//   stage.open(true, 'front', true): only until you walk, for pages that you can use while walking
//
// Dragging still turns round you. On closing, the camera goes back to where it was.
import { clearShare } from './camera.js';
import { turn } from './maths.js';

// What to show: the middle of it and how far it reaches up and down, as a share of how high your eyes are.
const PARTS = { front: [0.56, 0.64], back: [0.56, 0.64], hair: [0.84, 0.4], face: [0.99, 0.17] }, SIDE = 0.42;

// free(): the width and height of the picture that the menu leaves. quick: no gliding.
export function createStage({ world, player, camera, rest, lens, cast, input, free, quick = false, view }) {
  let on = false, loose = false, what = 'front', who = null, before = null, to = null, yaw = null;    // yaw: the side it looks from
  // Where you can move about, there is room for raised arms.
  const part = () => loose && what !== 'face' ? [PARTS[what][0] + 0.06, PARTS[what][1] * 1.25] : PARTS[what], flying = () => cast.who === 'lumo';
  const focus = () => { if (!on || rest.seat) return null; const [middle] = part(); return { x: player.x, y: player.y, z: player.z, eye: camera.tall * (flying() ? 1 : middle) }; };
  // How far away the camera has to be for that to fit.
  function far() {
    const [w, h] = free(), half = Math.tan(camera.fov * Math.PI / 360), reach = camera.tall * (flying() ? 0.34 : part()[1]), room = h - (w < 600 ? 72 : 20);      // on a phone the round buttons are over the picture
    return Math.max(0.6, reach / half / Math.max(0.15, room / innerHeight), reach * SIDE / half / (w / innerHeight));
  }
  // The clearest side to look from, with no wall and no furniture between, and nobody standing in it, as near as possible to where you face.
  function side(zoom) {
    const f = focus(), old = player.facing; if (!f) return old + (what === 'back' ? Math.PI : 0); let best = old, most = -Infinity;
    const blocks = world.blocks.filter(b => b.kind !== 'hidden' && !(f.x > b.x0 - 0.2 && f.x < b.x1 + 0.2 && f.z > b.z0 - 0.2 && f.z < b.z1 + 0.2));
    const others = cast.list().filter(p => p.id !== cast.who && p.here && !p.load && !p.come).map(p => p.body?.position).filter(q => q && Math.abs(q.y - f.y) < 2);
    // How near somebody is to the line of sight, 0 to 1 for each; behind you counts less.
    const crowd = (x, z) => others.reduce((sum, q) => { const dx = x - f.x, dz = z - f.z, long = Math.hypot(dx, dz), k = ((q.x - f.x) * dx + (q.z - f.z) * dz) / long, off = Math.abs((q.x - f.x) * dz - (q.z - f.z) * dx) / long; return off > 0.75 || k > long + 0.7 || k < -1.5 ? sum : sum + (k < 0 ? 0.25 : 1) * Math.min(1, (0.75 - off) / 0.3); }, 0);
    for (let i = -12; i < 12; i++) {
      const yaw = old + i * Math.PI / 12, x = f.x + Math.sin(yaw) * zoom, z = f.z + Math.cos(yaw) * zoom, y = f.y + f.eye + 0.2, clear = up => Math.min(clearShare(world, [f.x, f.y + up, f.z], [x, y, z]), clearShare(world, [f.x, f.y + up, f.z], [x, y, z], blocks));
      const good = clear(f.eye) * 2 + clear(0.15) + clear(0.7) - Math.abs(i) * 0.03 - 1.5 * crowd(x, z); if (good > most + 1e-6) { most = good; best = yaw; }
    }
    return best;
  }
  // You turn towards the camera, or away from it, so the light and the room stay the same from front to back.
  const go = next => { to = next; camera.plain(); if (quick) { arrive(next); to = null; } }, arrive = ({ facing, ...rest }) => { Object.assign(camera, rest); if (facing !== undefined) player.facing = facing; };
  function show(next = what) {
    what = next; if (!on) return; const zoom = far(), fresh = who !== cast.who; who = cast.who; if (fresh || yaw === null) yaw = side(zoom);
    go({ yaw, pitch: what === 'face' ? 0.02 : 0.08, zoom, ...(rest.seat ? {} : { facing: yaw + (what === 'back' ? Math.PI : 0) }) });
  }
  // Your own hand on the camera wins over the gliding.
  const stay = () => { if (to?.facing !== undefined) player.facing = to.facing; to = null; }; view.addEventListener('pointerdown', stay); view.addEventListener('wheel', stay, { passive: true });

  const api = {
    get on() { return on; }, get focus() { return focus(); }, get what() { return what; }, show,
    fit() { if (on && !rest.seat) go({ yaw: camera.yaw, pitch: camera.pitch, ...to, zoom: far() }); },
    open(now, side0 = what, free = false) {
      const other = now && (side0 !== what || free !== loose); if (now) { loose = free; input.calm = !free; } if (now === on) { if (other) show(side0); return; } on = now; if (!now) input.calm = false; else what = side0; camera.least = now ? 0.5 : 0;
      if (now) { before = { yaw: camera.yaw, pitch: camera.pitch, zoom: camera.zoom, who: cast.who, facing: player.facing, x: player.x, z: player.z }; yaw = null; show(); }
      else { to = null; const { who, facing, x, z, ...was } = before, same = who === cast.who && x === player.x && z === player.z; Object.assign(camera, same ? was : { zoom: was.zoom }); if (same) player.facing = facing; }
    },
    step(dt) {
      if (!on) return; if (loose && player.speed > 0.3) return api.open(false); if (who !== cast.who) show();                     // you became someone else
      if (!to) return; const k = 1 - Math.exp(-dt * 9), by = turn(to.yaw - camera.yaw); camera.yaw += by * k; camera.pitch += (to.pitch - camera.pitch) * k; camera.zoom += (to.zoom - camera.zoom) * k;
      let round = 0; if (to.facing !== undefined) { round = turn(to.facing - player.facing); player.facing += round * k; }
      if (Math.abs(by) + Math.abs(round) + Math.abs(to.zoom - camera.zoom) < 0.004) to = null;
    },
  };
  return api;
}
