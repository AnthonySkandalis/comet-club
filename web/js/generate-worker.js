// Works out holes off the main thread, so the page never stutters while it thinks.
import { holeFor } from './generate.js';
onmessage = (e) => postMessage({ code: e.data, level: holeFor(e.data) });
