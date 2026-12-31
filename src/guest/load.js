// 打開 .vrm 或 .glb 檔，並檢查能不能用。
// Opens a .vrm or .glb file. The file is read here in the browser and goes nowhere; links inside it to other addresses are not followed.
import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/three/addons/loaders/GLTFLoader.js';
import { findBones, settle } from './bones.js';
import { halves } from '../bytes.js';

export const LARGEST = 200e6, WIDEST = 2048;                          // bytes in a file, pixels across a picture
// says: the sentence and its values, for t() in words.js.
export class Refused extends Error { constructor(zh, values) { super(zh); this.says = [zh, values]; } }
const libs = '../../vendor/three/addons/';

// What a file is, from its first bytes. Throws a message for the person when it can't be used.
export function check(name, size, head) {
  const magic = String.fromCharCode(...head.slice(0, 4));
  if (size > LARGEST) throw new Refused('檔案太大，最多 {mb} MB', { mb: LARGEST / 1e6 });
  if (magic === 'glTF') { if (head[4] !== 2) throw new Refused('這個 GLB 版本太舊，請重新匯出成 glTF 2.0'); return; }
  if (/^Kaydara|^; FBX/i.test(String.fromCharCode(...head))) throw new Refused('暫時不支援 FBX，請用 Blender 匯出成 GLB');
  throw new Refused(/\.(unitypackage|vrca|blend|fbx|pmx|obj|zip|gltf)$/i.test(name) ? '不支援 {kind} 檔，請用 .vrm 或 .glb' : '這不是 .vrm 或 .glb 模型檔', { kind: name.split('.').pop() });
}

const VRM_NAMES = { hips: 'hips', spine: 'spine', chest: 'chest', neck: 'neck', head: 'head', shoulder: 'Shoulder', upperArm: 'UpperArm', lowerArm: 'LowerArm', hand: 'Hand', upperLeg: 'UpperLeg', lowerLeg: 'LowerLeg', foot: 'Foot', toe: 'Toes' };

// Which bones a point follows stands in a file as whole numbers, and Windows is slow with those (src/bytes.js, halves). Shapes that share a list go on sharing it.
function fractions(scene) {
  const known = new Map(); scene.traverse(o => { const j = o.geometry?.attributes.skinIndex; if (!j || j.array instanceof Float32Array) return; if (!known.has(j)) { const all = new Float32Array(j.count * 4); for (let i = 0; i < all.length; i++) all[i] = j.getComponent(i >> 2, i & 3); known.set(j, new THREE.BufferAttribute(halves(all), 4)); } o.geometry.setAttribute('skinIndex', known.get(j)); });
}

export async function openModel(bytes) {
  const manager = new THREE.LoadingManager(); manager.setURLModifier(u => /^(blob|data):/.test(u) ? u : 'data:,');
  const loader = new GLTFLoader(manager), n = new DataView(bytes).getUint32(12, true), json = new TextDecoder().decode(new Uint8Array(bytes, 20, n)); let draco = null;
  // The parts below are fetched only for files that need them.
  if (/KHR_draco_mesh_compression/.test(json)) { const { DRACOLoader } = await import(libs + 'loaders/DRACOLoader.js'); draco = new DRACOLoader().setDecoderPath(new URL(libs + 'libs/draco/gltf/', import.meta.url).href); loader.setDRACOLoader(draco); }
  if (/(EXT|KHR)_meshopt_compression/.test(json)) loader.setMeshoptDecoder((await import(libs + 'libs/meshopt_decoder.module.js')).MeshoptDecoder);
  if (/KHR_texture_basisu/.test(json)) throw new Refused('不支援 KTX2 貼圖，請匯出成 PNG、JPG 或 WebP 貼圖');
  let kit = null; if (/"VRMC?(_vrm)?"\s*:/.test(json)) { kit = await import('../../vendor/three-vrm/three-vrm.module.min.js'); loader.register(p => new kit.VRMLoaderPlugin(p, { autoUpdateHumanBones: false })); }
  let gltf; try { gltf = await loader.parseAsync(bytes, ''); } finally { draco?.dispose(); }

  const { scene } = gltf, vrm = gltf.userData.vrm ?? null, extra = []; let bones = null;
  scene.traverse(o => { if (o.isLight || o.isCamera) extra.push(o); if (o.isMesh) o.frustumCulled = false; }); for (const o of extra) o.removeFromParent();
  let meshes = 0; scene.traverse(o => { meshes += o.isMesh ? 1 : 0; }); if (!meshes) throw new Refused('檔案裏沒有模型');
  if (vrm) {
    kit.VRMUtils.removeUnnecessaryVertices(scene); kit.VRMUtils.combineSkeletons(scene);
    const node = n => vrm.humanoid.getRawBoneNode(n), found = {};
    for (const [mine, its] of Object.entries(VRM_NAMES)) if (/^[A-Z]/.test(its)) { found[mine + 'L'] = node('left' + its); found[mine + 'R'] = node('right' + its); } else found[mine] = node(its);
    bones = settle(found);
  } else bones = findBones(scene);
  fractions(scene); await shrink(scene);
  return { scene, vrm, bones, clips: gltf.animations ?? [] };
}

export const materialsOf = scene => { const all = new Set(); scene.traverse(o => { for (const m of [o.material].flat()) if (m) all.add(m); }); return all; };
const texturesOf = m => Object.values(m).concat(Object.values(m.uniforms ?? {}).map(u => u?.value)).filter(t => t?.isTexture);

// Very large pictures fill a phone's memory without looking any better from here.
async function shrink(scene) {
  const seen = new Map();
  for (const m of materialsOf(scene)) for (const t of texturesOf(m)) {
    const { source } = t, { width: w, height: h } = source.data ?? {}, k = WIDEST / Math.max(w, h); if (!(k < 1) || t.isCompressedTexture) continue;
    if (!seen.has(source)) seen.set(source, createImageBitmap(source.data, { resizeWidth: Math.round(w * k), resizeHeight: Math.round(h * k), resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).then(b => { source.data.close?.(); source.data = b; source.needsUpdate = true; }, () => {}));
    await seen.get(source); t.needsUpdate = true;
  }
}

export function dispose(scene) {
  for (const m of materialsOf(scene)) { for (const t of texturesOf(m)) { t.source.data?.close?.(); t.dispose(); } m.dispose(); }
  scene.traverse(o => { o.geometry?.dispose(); o.skeleton?.dispose(); });
}
