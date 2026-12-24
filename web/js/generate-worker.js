// Works out holes and puzzles off the main thread, so the page never stutters while it thinks.
import { make } from './make.js';
onmessage = (e) => postMessage({ code: e.data, recipe: make(e.data) });
