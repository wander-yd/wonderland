// What a test needs to run the house's own files in Node, without a browser: import this first.
//   import './setup/bare.mjs';                      'three' is found
//   import { THREE, kept } from './setup/plain.mjs'; and models load without pictures, and what is remembered is in the Map `kept`
import { registerHooks } from 'node:module';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: new URL('../../vendor/three/three.module.js', import.meta.url).href, shortCircuit: true } : next(s, c) });
