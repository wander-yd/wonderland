// 屋裏可以用的東西的清單。加一樣東西：做一個檔案，再在這裏加一行。同時靠近幾樣時，排前面的先。
// Everything that can be used, the most particular first.
import tv from './tv.js';
import fridge from './fridge.js';
import closet from './closet.js';
import bath from './bath.js';
import lamp from './lamp.js';

export const THINGS = [tv, fridge, closet, bath, lamp];
