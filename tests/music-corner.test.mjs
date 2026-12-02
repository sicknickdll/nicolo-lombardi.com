import { test } from "node:test";
import assert from "node:assert/strict";
import { paletteOf, splitTitle } from "../js/listening/editorial.js";

const pixels = (...groups) => Uint8ClampedArray.from(groups.flatMap(([rgb, n]) => Array.from({ length: n }, () => [...rgb, 255]).flat()));

test("palette: four distinct colours of the cover, the main one first", () => {
  const p = paletteOf(pixels([[200, 40, 40], 60], [[40, 60, 200], 30], [[240, 220, 90], 20], [[20, 20, 20], 10]));
  assert.equal(p.length, 4);
  assert.deepEqual(p[0].map((v) => Math.round(v * 255)), [200, 40, 40]);
  assert.equal(new Set(p.map(String)).size, 4);
});

test("palette: a one-colour, nearly black or unreadable cover still gives four colours that show", () => {
  for (const data of [pixels([[8, 8, 8], 50]), pixels([[40, 4, 30], 50]), []]) {
    const p = paletteOf(data);
    assert.equal(p.length, 4);
    for (const v of p.flat()) assert.ok(v >= 0 && v <= 1);
    assert.ok(Math.max(...p.flat()) > 0.4);
  }
});

test("song names: version and featured artists go under the headline", () => {
  assert.deepEqual(splitTitle("DONNE RICCHE - Acoustic Version"), ["DONNE RICCHE", "Acoustic Version"]);
  assert.deepEqual(splitTitle("Satellite (con Gemitaiz, Venerus)"), ["Satellite", "feat. Gemitaiz, Venerus"]);
  assert.deepEqual(splitTitle("MILANO TESTAROSSA (feat. Guè) - Remix"), ["MILANO TESTAROSSA", "Remix · feat. Guè"]);
  assert.deepEqual(splitTitle("XO (Only If You Say Yes)"), ["XO (Only If You Say Yes)", ""]);
  assert.deepEqual(splitTitle("Cattive abitudini \u{11fe0} (con Salmo)"), ["Cattive abitudini", "feat. Salmo"]);
});
