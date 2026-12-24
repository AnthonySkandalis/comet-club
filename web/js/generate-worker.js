// Works out holes and puzzles off the main thread, so the page never stutters while it thinks.
import { recipeFor } from './generate.js';
import { roomFor } from './room-engine.js';
onmessage = (e) => postMessage({ code: e.data, recipe: e.data.startsWith('ROOM:') ? roomFor(e.data.slice(5)) : recipeFor(e.data) });
