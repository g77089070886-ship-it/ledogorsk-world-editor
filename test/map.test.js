const test = require("node:test");
const assert = require("node:assert/strict");
const M = require("../map-core");
test("paint rejects invalid positions and tiles",()=>{const m=M.create(2,2);assert.equal(M.paint(m,1,1,"road"),true);assert.equal(M.paint(m,2,0,"road"),false);assert.equal(M.paint(m,1,1,"road"),false);assert.throws(()=>M.paint(m,0,0,"bogus"));});
test("flood fills connected region without crossing barriers",()=>{const m=M.create(3,3);for(let y=0;y<3;y++)M.paint(m,1,y,"road");assert.equal(M.flood(m,0,0,"water"),3);assert.deepEqual(m.tiles,["water","road","grass","water","road","grass","water","road","grass"]);});
test("resize preserves top-left tiles",()=>{const m=M.create(2,2);M.paint(m,1,1,"forest");assert.equal(M.resize(m,3,3).tiles[4],"forest");assert.equal(M.resize(m,1,1).tiles.length,1);});
test("valid maps round-trip without aliasing",()=>{const m=M.create(2,1);const n=M.validate(JSON.parse(JSON.stringify(m)));n.tiles[0]="road";assert.equal(m.tiles[0],"grass");assert.throws(()=>M.validate({...m,version:2}));assert.throws(()=>M.validate({...m,tiles:["grass"]}));assert.throws(()=>M.validate({...m,tiles:Array(2)}));});
test("CSV is row-major and coordinate complete",()=>{const m=M.create(2,2);M.paint(m,1,0,"building");assert.equal(M.csv(m),"x,y,tile\n0,0,grass\n1,0,building\n0,1,grass\n1,1,grass\n");});
