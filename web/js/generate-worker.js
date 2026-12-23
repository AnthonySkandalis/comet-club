// Works out holes off the main thread, so the page never stutters while it thinks.
import { recipeFor } from './generate.js';
onmessage = (e) => postMessage({ code: e.data, recipe: recipeFor(e.data) });
