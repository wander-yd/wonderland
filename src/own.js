// 每一塊自己的數字（顏色、邊界、光澤…）另外交給顯示卡，不寫進繪圖程式，許多塊就能共用同一支程式。
// The numbers that differ from part to part, such as a colour in the shade, go to the graphics card beside its program instead of being written into it. Two programs that differ in one number are two programs
// all the same, and the card translates every one of them before the house can open: on Windows, where each takes long, the clothes and hair of two people were most of the wait. tests/programs.mjs counts them.
//
//   const OWN = numbers('own', { tint: 3, edge: 1 })      the names, and how many numbers each has
//   OWN.is.tint                                           what to write in a program: own[0].xyz
//   OWN.head                                              declares them, at the top of a program
//   OWN.of({ tint: [1, 1, 1] })                           those of one part, to put among its uniforms. What is left out is 0
//   OWN.set(those, { edge: 0.1 })                         changes some of them. It shows in the next picture, and no program is made for it
export function numbers(name, sizes) {
  const at = {}, is = {}; let n = 0;
  for (const [k, many] of Object.entries(sizes)) { if (n % 4 + many > 4) n += 4 - n % 4; at[k] = n; is[k] = `${name}[${n >> 2}].${'xyzw'.slice(n % 4, n % 4 + many)}`; n += many; }      // the card reads them in fours, and one name never lies across two
  const rows = Math.ceil(n / 4), set = (those, list) => { for (const k in list) { const v = [list[k]].flat(); if (v.length !== sizes[k]) throw new Error(`${name}.${k}: ${v.length} numbers`); those.value.set(v, at[k]); } return those; };
  return { is, head: `uniform vec4 ${name}[${rows}];`, set, of: list => set({ value: new Float32Array(rows * 4) }, list) };
}
