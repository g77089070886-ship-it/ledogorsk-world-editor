const test=require("node:test"),assert=require("node:assert/strict"),L=require("../lighting"),W=require("../world-core"),GPU=require("../gpu-viewport");
test("day and night have different directional light and colors",()=>{
 const day=L.sun({hour:12,light:1}),night=L.sun({hour:22,light:1}),east=L.sun({hour:16,light:1,sunAngle:0}),west=L.sun({hour:16,light:1,sunAngle:180});
 assert.ok(day.strength>.9);assert.equal(night.strength,0);assert.ok(east.dir[0]*west.dir[0]<0);assert.ok(L.shade([0,1,0],day)[0]>L.shade([0,1,0],night)[0]);
 assert.deepEqual(L.normal([[0,0,0],[1,0,0],[1,0,1]],[.5,-1,.5]).map(x=>x||0),[0,1,0]);
});
test("terrain shadows are directional, lights fall off and toggles work",()=>{
 const m=W.create(16,16);W.place(m,"house",8.5,8.5);W.place(m,"lamp",4.5,4.5);
 const day=L.sun({hour:16,light:1}),a=L.fields(m,day);assert.ok(a.shadow.some(x=>x>.1));
 const b=L.fields(m,day,{shadows:false});assert.ok(b.shadow.every(x=>x===0));
 const c=L.fields(m,L.sun({hour:22,light:1}));assert.ok(c.lamps[4*16+4]>c.lamps[4*16+7]);assert.equal(c.lamps[0],0);
 assert.ok(L.fields(m,L.sun({hour:22,light:1}),{lampLights:false}).lamps.every(x=>x===0));
});
test("procedural surface maps deterministic and seasons distinct",()=>{
 assert.notEqual(L.terrain("grass","summer"),L.terrain("grass","winter"));assert.deepEqual(L.pixels("grass","winter",16),L.pixels("grass","winter",16));assert.notDeepEqual(L.pixels("grass","winter",16),L.pixels("water","winter",16));
});
test("old worlds migrate environment and new options roundtrip",()=>{
 const m=W.create(2,2),old={...m,environment:{hour:22,weather:"snow",wind:0,light:1}};assert.equal(W.validate(old).environment.season,"summer");m.environment.season="winter";m.environment.sunAngle=135;m.environment.lampLights=false;assert.deepEqual(W.validate(m),m);assert.throws(()=>W.validate({...m,environment:{...m.environment,sunAngle:500}}));
});
test("GPU respects RGB illumination instead of legacy global brightness",()=>{
 const face={p:[[0,0,1],[20,0,1],[20,20,1]],color:"#ffffff",type:"tile",id:1,light:1,illumination:[.9,.5,.2]};const data=GPU.pack([face],100,100,.2,false,null,null).groups.get(null);assert.deepEqual(data.slice(3,6),[.9,.5,.2]);
});
