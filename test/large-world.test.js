const test=require("node:test"),assert=require("node:assert/strict"),W=require("../world-core"),M=require("../map-core");
test("256x256 JSON and CSV roundtrip, reject 257 and retain far edge",()=>{
 const m=W.create(256,256);assert.equal(m.tiles.length,65536);M.paint(m,255,255,"road");m.heights[65535]=3;const o=W.place(m,"house",255.5,255.5);assert.ok(o);
 const out=W.validate(JSON.parse(JSON.stringify(m)));assert.equal(out.tiles[65535],"road");assert.equal(out.heights[65535],3);assert.equal(out.objects[0].x,255.5);
 assert.match(W.csv(m),/255,255,road\n$/);assert.throws(()=>W.create(257,1));
});
test("brush circle and square are exact, bounded and independent from map size",()=>{
 const m=W.create(256,256);assert.equal(W.paintBrush(m,128,128,2,"road","circle"),13);assert.equal(W.paintBrush(m,0,0,2,"forest","square"),9);assert.equal(W.paintBrush(m,128,128,2,"road","circle"),0);
 assert.equal(W.brushCells(m,10,10,2,"square").length,25);assert.throws(()=>W.brushCells(m,3,3,25));
});
test("height target, deterministic noise and patch-local smoothing",()=>{
 const a=W.create(256,256),b=W.create(256,256);assert.equal(W.sculpt(a,200,200,0,1,"level",{target:5}),1);assert.equal(W.height(a,200,200),5);
 W.sculpt(a,10,10,4,.5,"noise",{seed:9,shape:"square"});W.sculpt(b,10,10,4,.5,"noise",{seed:9,shape:"square"});
 assert.equal(W.height(a,10,10),W.height(b,10,10));assert.equal(W.height(a,100,100),0);
 assert.throws(()=>W.sculpt(a,3,3,1,1,"level",{target:25}));
});
