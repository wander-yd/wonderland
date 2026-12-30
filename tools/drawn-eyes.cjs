// node tools/drawn-eyes.cjs : draws the eyes and mouths that belong to no face, most of them after the designs in nonemo's Modular Characters Asset Pack (CC0, src/maker/CREDITS.md), amber and blue our own,
// in the manner of the base faces. Writes src/maker/faces/<id>/{eyes,shut,mouth}.webp and their lines in src/maker/faces.js. Needs python with pillow for the webp.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const out = path.join(__dirname, '..', 'src/maker/faces'), INK = '#3a2c2e', BROW = '#5b4a4a', MID = 512, SIDE = 176, EYES = 577.8, MOUTH = 843.5;
// One eye, with its middle at 0,0 and the outer corner to the right. white: the opening. lid: the upper lash line as a closed shape. iris is drawn inside the opening.
const line = (d, w, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`, fill = (d, c, more = '') => `<path d="${d}" fill="${c}" ${more}/>`;
const iris = ({ rx, ry, y = 0, x = -4, dark, mid, light, pupil = '#2c2328' }) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${mid}" stroke="${dark}" stroke-width="7"/><ellipse cx="${x}" cy="${y - ry * 0.45}" rx="${rx * 0.93}" ry="${ry * 0.52}" fill="${dark}" opacity=".55"/><ellipse cx="${x}" cy="${y + ry * 0.48}" rx="${rx * 0.68}" ry="${ry * 0.42}" fill="${light}"/>${pupil}`;
// An iris that is dark above and lit from below, with fine rays in the light.
const glow = ({ rx, ry, y, x = -4, rim, top, mid, low, spark }) => { const id = 'i' + rim.slice(1), ray = (a, r0, r1) => `M${(x + Math.sin(a) * rx * r0).toFixed(1)} ${(y + Math.cos(a) * ry * r0).toFixed(1)} L${(x + Math.sin(a) * rx * r1).toFixed(1)} ${(y + Math.cos(a) * ry * r1).toFixed(1)}`, rays = [-1.15, -0.8, -0.48, -0.16, 0.16, 0.48, 0.8, 1.15];
  return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset=".12" stop-color="${top}"/><stop offset=".56" stop-color="${mid}"/><stop offset=".94" stop-color="${low}"/></linearGradient><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#${id})" stroke="${rim}" stroke-width="7"/><path d="${rays.map((a, i) => ray(a, 0.6, i % 2 ? 0.86 : 0.78)).join('')}" stroke="${spark}" stroke-width="4" stroke-linecap="round" opacity=".75"/><ellipse cx="${x}" cy="${y - 2}" rx="${rx * 0.36}" ry="${ry * 0.4}" fill="${rim}"/>`; };
const oval = (rx, ry, x = -4, y = 0, c = '#2c2328') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"/>`;
const EYE = {
  // cute: large, dark and shining
  round: { white: 'M-78 14 Q-66 -62 0 -66 Q66 -62 84 -6 Q78 52 34 66 Q0 72 -38 64 Q-70 48 -78 14Z', iris: iris({ rx: 56, ry: 64, y: 2, dark: '#33262f', mid: '#6a4a52', light: '#c08a7c', pupil: oval(26, 32, -4, 4) }), shine: [[-24, -24, 19], [18, 24, 9]], lid: 'M-84 18 Q-70 -66 0 -76 Q74 -72 104 -18 L84 -2 Q62 -54 0 -58 Q-58 -52 -84 18Z', low: 'M-34 67 Q4 75 40 65', crease: 'M-58 -76 Q4 -102 74 -72', brow: 'M-58 -124 Q8 -150 78 -122 Q8 -134 -58 -112Z', shut: ['M-72 14 Q2 -56 78 10', 'M74 8 L94 14'] },
  // Default: heavy lids that fall to the outside
  droopy: { white: 'M-86 -6 Q-52 -44 6 -36 Q66 -26 92 22 Q74 46 24 48 Q-40 48 -70 24 Q-82 10 -86 -6Z', iris: iris({ rx: 45, ry: 52, y: 0, dark: '#4a3526', mid: '#9a7146', light: '#d9b27a', pupil: oval(18, 23) }), shine: [[-20, -14, 10]], lid: 'M-94 -4 Q-52 -56 8 -50 Q78 -38 114 34 L92 34 Q64 -18 6 -26 Q-46 -32 -94 -4Z', low: 'M-40 47 Q14 54 66 42', crease: 'M-64 -60 Q4 -80 84 -34', brow: 'M-78 -128 Q0 -132 88 -84 Q0 -114 -78 -110Z', shut: ['M-80 6 Q0 48 96 34', 'M80 40 L106 46'] },
  // evil: sharp, rising to the outside
  fierce: { white: 'M-88 34 Q-50 -14 10 -30 Q66 -42 98 -32 Q90 16 52 36 Q0 48 -46 44 Q-74 42 -88 34Z', iris: iris({ rx: 41, ry: 50, y: 2, dark: '#1f3a44', mid: '#3f7f86', light: '#9fd3c7', pupil: oval(13, 24) }), shine: [[-18, -8, 9]], lid: 'M-98 42 Q-56 -26 10 -44 Q70 -58 124 -64 L98 -28 Q60 -26 12 -18 Q-46 -2 -98 42Z', low: 'M-30 47 Q24 46 62 32', crease: 'M-60 -36 Q0 -70 76 -78', brow: 'M-86 -66 Q-10 -106 102 -140 Q0 -86 -86 -46Z', shut: ['M-88 34 Q0 44 98 -8', 'M82 4 L112 -18'] },
  // ordinary: just a bean
  dot: { bean: '<rect x="-25" y="-42" width="50" height="84" rx="25" fill="#2c2328"/>', shine: [[-7, -20, 8]], brow: 'M-38 -104 Q0 -120 40 -102 Q0 -110 -38 -92Z', shut: ['M-40 6 Q0 34 40 6'] },
  // love: a heart in the iris
  heart: { white: 'M-78 14 Q-66 -62 0 -66 Q66 -62 84 -6 Q78 52 34 66 Q0 72 -38 64 Q-70 48 -78 14Z', iris: iris({ rx: 55, ry: 63, y: 2, dark: '#8c3355', mid: '#d5688c', light: '#f6b8c6', pupil: '<path d="M-4 40 C-54 6 -46 -34 -22 -34 Q-8 -34 -4 -18 Q0 -34 14 -34 C38 -34 46 6 -4 40Z" fill="#a32250"/>' }), shine: [[-26, -28, 13], [20, 26, 8]], lid: 'M-84 18 Q-70 -66 0 -76 Q74 -72 104 -18 L84 -2 Q62 -54 0 -58 Q-58 -52 -84 18Z', low: 'M-34 67 Q4 75 40 65', crease: 'M-58 -76 Q4 -102 74 -72', brow: 'M-62 -122 Q4 -156 76 -126 Q4 -138 -62 -110Z', shut: ['M-72 14 Q2 -56 78 10', 'M74 8 L94 14'] },
  // dusk: a dark iris with a low sun in it, brown lashes that end in two points
  amber: { ink: '#54302a', hair: '#74463a', white: 'M-80 16 Q-62 -48 2 -54 Q66 -50 88 2 Q80 44 34 56 Q-4 61 -42 54 Q-72 42 -80 16Z', iris: glow({ rx: 49, ry: 58, y: 1, rim: '#3a1d1c', top: '#4a2420', mid: '#b0521f', low: '#f7b84a', spark: '#ffe59a' }), shine: [[-22, -20, 14], [20, 20, 6]], lid: 'M-88 22 Q-68 -54 2 -65 Q74 -62 112 -20 L90 -2 Q60 -42 2 -46 Q-54 -42 -88 22Z', low: 'M-30 58 Q8 64 46 54', crease: 'M-52 -70 Q6 -90 72 -64', brow: 'M-66 -116 Q4 -138 84 -106 Q4 -124 -66 -106 Q-73 -110 -66 -116Z', shut: ['M-76 10 Q2 56 102 6'] },
  // clear and cool: level on top, a little sharp outside, water at the bottom of the iris
  blue: { ink: '#262a38', hair: '#474b5c', white: 'M-84 14 Q-58 -36 4 -42 Q64 -44 94 -14 Q86 34 42 48 Q-2 55 -46 47 Q-74 36 -84 14Z', iris: glow({ rx: 45, ry: 54, y: 2, rim: '#141d38', top: '#1c2a52', mid: '#2f62b4', low: '#7fd3f2', spark: '#dff8ff' }), shine: [[-20, -14, 11], [17, 22, 6]], lid: 'M-94 24 Q-62 -46 4 -55 Q70 -58 118 -40 L93 -10 Q62 -32 4 -33 Q-48 -28 -94 24Z', low: 'M-26 51 Q18 55 56 42', crease: 'M-54 -58 Q8 -78 80 -66', brow: 'M-74 -92 Q4 -124 92 -116 Q6 -108 -74 -78 Q-81 -85 -74 -92Z', shut: ['M-82 20 Q4 46 90 2 L114 -6'] },
};
const LIP = '#8a5f5c';
const LIPS = {
  smile: line('M-52 -8 Q0 34 52 -8', 7, LIP) + line('M-60 -14 L-50 -8', 5, LIP) + line('M60 -14 L50 -8', 5, LIP), sad: line('M-34 10 Q0 -20 34 10', 7, LIP) + line('M-14 32 Q0 36 14 32', 5, '#c9aaa2'),
  open: `<clipPath id="o"><path d="M-46 -20 Q0 -6 46 -20 Q44 40 0 42 Q-44 40 -46 -20Z"/></clipPath>` + fill('M-46 -20 Q0 -6 46 -20 Q44 40 0 42 Q-44 40 -46 -20Z', '#8e3f44') + `<g clip-path="url(#o)"><ellipse cx="0" cy="38" rx="32" ry="20" fill="#e08a88"/><path d="M-50 -26 Q0 -10 50 -26 L46 -10 Q0 6 -46 -10Z" fill="#fbf6f2"/></g>` + line('M-46 -20 Q0 -6 46 -20 Q44 40 0 42 Q-44 40 -46 -20Z', 6, LIP),
  grin: fill('M-60 -18 Q0 0 60 -18 Q48 30 0 32 Q-48 30 -60 -18Z', '#fbf6f2') + line('M-48 8 Q0 20 48 8', 2.5, '#d8c4bd') + line('M-60 -18 Q0 0 60 -18 Q48 30 0 32 Q-48 30 -60 -18Z', 6.5, LIP),
};
const both = f => [1, -1].map(s => `<g transform="translate(${MID + s * SIDE} ${EYES}) scale(${s} 1)">${f(s)}</g>`).join('');
// The light falls from the same side in both eyes.
const shine = (e, s) => e.shine.map(([x, y, r]) => `<circle cx="${(x + 4) * s - 4}" cy="${y}" r="${r}" fill="#fff"/>`).join('');
const open = (id, e) => both(s => e.bean ? e.bean + e.shine.map(([x, y, r]) => `<circle cx="${x * s}" cy="${y}" r="${r}" fill="#fff"/>`).join('') + fill(e.brow, BROW) : `<clipPath id="${id}${s}"><path d="${e.white}"/></clipPath>${fill(e.white, '#fdfbfa')}<g clip-path="url(#${id}${s})">${e.iris}${shine(e, s)}<path d="${e.lid}" transform="translate(0 14)" fill="#5a4a4e" opacity=".26"/></g>${line(e.low, 4.6, '#7a6664')}${fill(e.lid, e.ink ?? INK)}${line(e.crease, 4.1, '#a08a86')}${fill(e.brow, e.hair ?? BROW)}`);
const shut = e => both(() => e.shut.map((d, i) => line(d, i ? 8 : 11, e.ink)).join('') + fill(e.brow, e.hair ?? BROW));
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1024, height: 1024 } }), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eyes-')), lines = {};
  const save = async (id, name, svg) => { await p.setContent(`<style>body{margin:0}</style><svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">${svg}</svg>`); fs.mkdirSync(path.join(dir, id), { recursive: true }); await p.screenshot({ path: path.join(dir, id, name + '.png'), omitBackground: true }); };
  const at = { w: 1024, h: 1024, mid: MID, eyes: EYES, mouth: MOUTH, side: SIDE, across: 4956, down: 4973, half: 0.0725 };
  for (const [id, e] of Object.entries(EYE)) { await save(id, 'eyes', open(id, e)); await save(id, 'shut', shut(e)); lines[id] = at; }
  for (const [id, svg] of Object.entries(LIPS)) { await save(id, 'mouth', `<g transform="translate(${MID} ${MOUTH})">${svg}</g>`); lines[id] = at; }
  await b.close(); execFileSync('python3', ['-c', `
import sys, glob, os
from PIL import Image
for f in glob.glob(sys.argv[1] + '/*/*.png'):
  o = os.path.join(sys.argv[2], os.path.relpath(f, sys.argv[1]))[:-4] + '.webp'; os.makedirs(os.path.dirname(o), exist_ok=True); Image.open(f).save(o, quality=90, method=6)
`, dir, out]);
  const file = path.join(out, '../faces.js'), text = fs.readFileSync(file, 'utf8'), known = { ...JSON.parse(text.match(/= (\{[\s\S]*\});/)[1]), ...lines }, show = o => '{ ' + Object.entries(o).map(([k, v]) => `"${k}": ${JSON.stringify(v)}`).join(', ') + ' }';
  fs.writeFileSync(file, text.replace(/= \{[\s\S]*\};/, '= {\n' + Object.entries(known).map(([k, v]) => `  "${k}": ${show(v)}`).join(',\n') + '\n};')); console.log(Object.keys(lines).join(' '));
})();
