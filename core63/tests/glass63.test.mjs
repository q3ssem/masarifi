import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {THEMES} from "../../core62/src/ui-model.mjs";
import {normalizeAppearance,appearanceStore} from "../../core62/app/appearance.mjs";
const ids=["crystal63","aurora63","sunset63","royal63","emerald63","mono63","neon63","sandglass63"];const all=THEMES.map(t=>t[0]);assert.equal(all.length,20);assert.equal(new Set(all).size,20);assert.equal(normalizeAppearance(null,all).style,"glass");assert.equal(normalizeAppearance(null,all).theme,"crystal63");assert.equal(normalizeAppearance({style:"original",theme:"reef6181"},all).style,"original");
const css=await readFile("core62/app/glass63.css","utf8"),themes=await readFile("core62/app/themes.css","utf8");
for(const id of ids){assert.ok(all.includes(id));assert.ok(css.includes('data-theme="'+id+'"'));assert.ok(css.includes('data-palette="'+id+'"'));for(const mode of ["light","dark"])assert.ok(themes.includes('data-theme="'+id+'"][data-mode="'+mode+'"]'));}
assert.doesNotMatch(css,/url\s*\(/i);assert.match(css,/prefers-reduced-transparency/);assert.match(css,/\[hidden\]\{display:none!important\}/);console.log("Glass palette, defaults, local assets and fallback contracts passed");
