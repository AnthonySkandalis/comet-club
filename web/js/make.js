// Turns a code into its hole or puzzle. Other games put their name in front: ROOM:EASY-FRIDAY.
import { recipeFor } from './generate.js';
import { roomFor } from './room-engine.js';
import { wordsFor } from './word-engine.js';
import { nineFor } from './nine-make.js';
export const make = (code) => (code.startsWith('ROOM:') ? roomFor(code.slice(5)) : code.startsWith('WORDS:') ? wordsFor(code.slice(6)) : code.startsWith('NINE:') ? nineFor(code.slice(5)) : recipeFor(code));
