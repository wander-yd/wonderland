// 記下開啟木屋花了多久：檔案到齊、東西做好、可以進屋，各是第幾毫秒。
// How long opening took: `arrived` notes a moment, times() gives them in milliseconds since the page was asked for. files: all the code is there. made: the house and what is in it. ready: the loading screen goes.
// tools/start.cjs and apps/check.mjs print them, and a picture of 這裏怪怪的 carries them, so that they can be read from a real phone.
export const arrived = name => performance.mark?.('start:' + name);
export const times = () => Object.fromEntries((performance.getEntriesByType?.('mark') ?? []).filter(m => m.name.startsWith('start:')).map(m => [m.name.slice(6), Math.round(m.startTime)]));
