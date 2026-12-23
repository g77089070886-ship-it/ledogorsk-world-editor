const test=require("node:test"),assert=require("node:assert/strict");
global.World3D=require("../world-core");require("../renderer");
function fakeCanvas(){let fills=0;const gradient={addColorStop(){}};const ctx={createLinearGradient(){return gradient},fillRect(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){fills++},stroke(){}};return {width:900,height:600,getContext(){return ctx},get fills(){return fills}};}
test("renderer generates geometry, picks terrain, and supports 2D mode",()=>{const canvas=fakeCanvas(),r=new EditorRenderer(canvas),m=World3D.sample();r.reset(m);r.draw(m,null,null);assert.ok(canvas.fills>100);assert.ok(r.faces.some(f=>f.type==="object"));assert.notEqual(r.pick(450,300),null);r.mode="2d";r.yaw=0;r.draw(m,null,null);assert.notEqual(r.pick(450,300),null);});
test("3D camera projects height and rotation",()=>{const r=new EditorRenderer(fakeCanvas());const a=r.project(4,0,4),b=r.project(4,2,4);assert.ok(b[1]<a[1]);r.yaw+=Math.PI/2;assert.notDeepEqual(a,r.project(4,0,4));});
test("large 256 terrain fits, culls distant chunks, and preserves precise 2D picking",()=>{
 const canvas=fakeCanvas(),r=new EditorRenderer(canvas),m=World3D.create(256,256);
 r.mode="2d";r.yaw=0;r.reset(m);assert.ok(r.zoom<5);r.draw(m,null,null);assert.equal(r.stats.totalChunks,256);assert.equal(r.stats.chunks,256);
 r.zoom=20;r.draw(m,null,null);assert.ok(r.stats.chunks<30);assert.ok(r.stats.tiles<10000);
 assert.equal(r.pick(450,300),128*256+128);assert.equal(r.pick(430,280),127*256+127);
 r.mode="3d";r.yaw=-.72;r.draw(m,null,null);assert.ok(r.stats.chunks<80);assert.ok(r.faces.some(f=>f.id===128*256+128));
});
test("conservative chunk visibility keeps tall terrain and viewport edges",()=>{
 const r=new EditorRenderer(fakeCanvas());r.cx=80;r.cz=80;r.zoom=20;
 assert.equal(r.visibleBox(64,-8,64,96,24,96),true);assert.equal(r.visibleBox(0,-8,0,16,24,16),false);
});
