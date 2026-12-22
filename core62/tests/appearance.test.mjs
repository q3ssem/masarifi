import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {appearanceStore,normalizeAppearance} from "../app/appearance.mjs";
import {THEMES} from "../src/ui-model.mjs";
const ids=THEMES.map(t=>t[0]),m=new Map(),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)},a=appearanceStore(storage,ids);
assert.deepEqual(a.read(),{theme:"glass",mode:"auto"});
for(const theme of ids)for(const mode of ["auto","light","dark"]){assert.equal(a.save({theme,mode,secret:"never"}),true);assert.deepEqual(a.read(),{theme,mode});}
assert.equal([...m.values()].some(v=>v.includes("secret")),false);
for(const theme of ["emerald63","reef6181","sand62","berry62",null,"__proto__"])assert.equal(normalizeAppearance({theme,mode:"dark",layout:"classic"},ids).theme,"glass");
assert.deepEqual(normalizeAppearance({theme:"x",mode:"x"},ids),{theme:"glass",mode:"auto"});assert.deepEqual(normalizeAppearance(null,ids),{theme:"glass",mode:"auto"});
const off=appearanceStore(undefined,ids);assert.equal(off.save({theme:"sand"}),false);assert.equal(off.read().theme,"glass");
// Every theme is really defined, in both modes, and no retired one is left in the stylesheet.
const css=await readFile(new URL("../app/ui.css",import.meta.url),"utf8");
for(const id of ids)for(const head of ["[data-theme="+id+"]{","[data-theme="+id+"][data-mode=dark]{","[data-preview="+id+"]{"])assert.ok(css.includes(head),head);
for(const [,id] of css.matchAll(/data-theme=([a-z0-9]+)/g))assert.ok(ids.includes(id),id);
console.log("Six themes, saved choice and retired-theme fallback passed.");
