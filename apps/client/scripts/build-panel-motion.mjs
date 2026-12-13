// Rive 7 object and property IDs from "rive schema". A transform-only
// timeline drives native UI, so no duplicated fonts, textures or hit targets.
import { writeFileSync } from "node:fs";

const bytes = [...Buffer.from("RIVE"), 7, 0, 0, 0];
const number = value => {
  const b = Buffer.alloc(4);
  b.writeFloatLE(value);
  return [...b];
};
const name = text => [text.length, ...Buffer.from(text)];
const record = (...fields) => bytes.push(...fields.flat(), 0);

record(23); // Backboard
record(1, 4, name("Cafe"), 7, number(100), 8, number(100));
record(2, 4, name("Panel"), 5, 0);
record(28, 63, number(.18), 64, number(.72), 65, number(.28), 66, number(1));
record(28, 63, number(.35), 64, number(0), 65, number(.4), 66, number(1));
record(31, 55, name("Open"), 56, 60, 57, 20);
record(25, 51, 1); // KeyedObject: Panel
function track(property, keys) {
  record(26, 53, property);
  for (const [frame, value, ease] of keys) {
    record(30, 67, frame, 70, number(value), ...(ease ? [68, 2, 69, ease] : []));
  }
}
// X carries visibility and Y carries vertical offset in logical pixels.
track(13, [[0, 0, 2], [10, 1]]);
track(14, [[0, 24, 2], [13, -2, 3], [20, 0]]);
track(16, [[0, .86, 2], [13, 1.025, 3], [20, 1]]);
writeFileSync(new URL("../public/assets/cafegard/panels.riv", import.meta.url), Buffer.from(bytes));
