// The house without drawing: models load without their pictures, and what is remembered is in the Map `kept`. See bare.mjs.
import './bare.mjs';
import { readFileSync } from 'node:fs';
export const THREE = await import('three'), kept = new Map();
globalThis.fetch = async u => ({ ok: true, json: async () => { const d = JSON.parse(readFileSync(new URL(u))); for (const p of d.parts ?? []) p.map = null; return d; }, get body() { return new Response(readFileSync(new URL(u))).body; } });
THREE.TextureLoader.prototype.loadAsync = async () => new THREE.Texture();
globalThis.localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: k => kept.delete(k) };
