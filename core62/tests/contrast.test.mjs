import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const css=await readFile(new URL("../app/neo-crystal.css",import.meta.url),"utf8");
const lum=hex=>{const c=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};
const ratio=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
const rows=[...css.matchAll(/--contrast-page:(#[0-9a-f]{6});--contrast-orb:(#[0-9a-f]{6});--contrast-hero-a:(#[0-9a-f]{6});--contrast-hero-b:(#[0-9a-f]{6});--contrast-soft:(#[0-9a-f]{6});--contrast-accent:(#[0-9a-f]{6});--contrast-dark-accent:(#[0-9a-f]{6})/g)];
assert.equal(rows.length,8);let minimum=21;for(const [,page,orb,a,b,soft,accent,darkAccent] of rows){for(const [fg,bg] of [["#ffffff",a],["#ffffff",b],["#f1f5ff",a],["#f1f5ff",b],["#182336",page],["#46556b",orb],[accent,soft],[darkAccent,"#334359"],["#14543e","#ffffff"],["#9a2945","#ffffff"]]){const r=ratio(fg,bg);minimum=Math.min(minimum,r);assert.ok(r>=4.5,fg+" "+bg+" "+r);}}
console.log("8 paired palettes, minimum tested contrast "+minimum.toFixed(2)+":1");
