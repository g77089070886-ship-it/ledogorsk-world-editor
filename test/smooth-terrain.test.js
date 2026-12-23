const test=require("node:test"),assert=require("node:assert/strict"),W=require("../world-core"),S=require("../smooth-terrain"),G=require("../gpu-viewport"),L=require("../lighting");
test("continuous surface keeps cell centre elevations and clamps map edges",()=>{
 const m=W.create(2,2);m.heights=[0,2,4,6];
 assert.equal(S.height(m,.5,.5),0);assert.equal(S.height(m,1.5,1.5),6);
 assert.equal(S.height(m,1,1),3);assert.equal(S.height(m,2,2),6);
 assert.ok(Math.abs(S.height(m,1-.0001,1)-S.height(m,1+.0001,1))<.001);
 assert.equal(S.surfaceHeight(m,1,.5),1);
 assert.deepEqual(S.normal(m,1,1).map(n=>Math.round(n*100)),[-44,22,-87]);
});
test("material and lamp fields interpolate rather than jump at tile edges",()=>{
 const m=W.create(2,1);m.tiles=["grass","road"];const palette={grass:[1,0,0],road:[0,0,1]};
 assert.deepEqual(S.color(m,.5,.5,palette),[1,0,0]);assert.deepEqual(S.color(m,1,.5,palette),[.5,0,.5]);
 assert.ok(Math.abs(S.sample(m,[1,0],.99,.5)-S.sample(m,[1,0],1.01,.5))<.03);
});
test("GPU interpolates per-vertex colors and draws only cell boundary edges",()=>{
 const f={p:[[0,0,1],[20,0,1],[20,20,1]],color:"#ffffff",id:1,type:"tile",light:1,vertexColors:[[1,0,0],[0,1,0],[0,0,1]],gridEdges:[true,true,false]};
 const p=G.pack([f],100,100,1,true,null,null),v=p.groups.get(null);
 assert.deepEqual(v.slice(3,6),[1,0,0]);assert.deepEqual(v.slice(11,14),[0,1,0]);assert.deepEqual(v.slice(19,22),[0,0,1]);assert.equal(p.lines.length,32);
});
test("smooth renderer generates connected terrain with no internal walls",()=>{
 global.World3D=W;global.SmoothTerrain=S;global.WorldLighting=L;require("../renderer");
 const ctx={createLinearGradient(){return {addColorStop(){}}},fillRect(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){},stroke(){}};
 const m=W.create(2,2);m.heights=[0,2,4,6];const r=new EditorRenderer({width:800,height:600,getContext(){return ctx}});r.reset(m);r.draw(m,null,null);
 assert.equal(r.grid,false);assert.equal(r.faces.filter(f=>f.type==="tile").length,32);assert.equal(r.faces.filter(f=>f.type==="side").length,16);
 const a=r.project(1,S.height(m,1,.5),.5);assert.ok(r.faces.filter(f=>f.type==="tile").filter(f=>f.p.some(p=>p.every((v,i)=>v===a[i]))).length>1);
 assert.equal(r.terrainHeight(m,1,.5),1);
});
