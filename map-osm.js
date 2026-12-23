(function(root,factory){const api=factory(typeof module==="object"&&module.exports?require("./world-core"):root.World3D,typeof module==="object"&&module.exports?require("./map-core"):root.WorldMap);if(typeof module==="object"&&module.exports)module.exports=api;else root.OsmImport=api;})(globalThis,function(W,M){
"use strict";
function parse(data,w=48,h=48){
  if(!data||!Array.isArray(data.elements)||data.elements.length>30000)throw Error("Expected Overpass JSON with geometry.");
  const nodes=new Map(data.elements.filter(e=>e.type==="node").map(e=>[e.id,{lat:e.lat,lon:e.lon}]));
  const ways=data.elements.filter(e=>e.type==="way").map(e=>({...e,geometry:e.geometry||e.nodes?.map(n=>nodes.get(n))||[]})).filter(e=>e.geometry.length>=2&&e.geometry.every(p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)));
  if(!ways.length)throw Error("No ways with geometry found.");
  if(ways.reduce((n,e)=>n+e.geometry.length,0)>150000||ways.some(e=>e.geometry.length>15000))throw Error("Too much geometry; export a smaller area.");
  let minLat=Infinity,maxLat=-Infinity,minLon=Infinity,maxLon=-Infinity;
  for(const e of ways)for(const p of e.geometry){minLat=Math.min(minLat,p.lat);maxLat=Math.max(maxLat,p.lat);minLon=Math.min(minLon,p.lon);maxLon=Math.max(maxLon,p.lon);}
  const m=W.create(w,h),project=p=>[(p.lon-minLon)/Math.max(1e-9,maxLon-minLon)*(w-1),(maxLat-p.lat)/Math.max(1e-9,maxLat-minLat)*(h-1)];
  function edge(a,b,t){let dx=b[0]-a[0],dy=b[1]-a[1],steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))*2));for(let s=0;s<=steps;s++)M.paint(m,Math.round(a[0]+dx*s/steps),Math.round(a[1]+dy*s/steps),t);}
  function inside(x,y,p){let v=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])v=!v;}return v;}
  for(const e of ways){const t=e.tags||{},pts=e.geometry.map(project),closed=pts.length>3&&Math.hypot(pts[0][0]-pts.at(-1)[0],pts[0][1]-pts.at(-1)[1])<0.001;
    const kind=t.building?"building":t.highway?"road":t.natural==="water"||t.waterway?"water":t.landuse==="forest"||t.natural==="wood"?"forest":null;if(!kind)continue;
    if(closed&&kind!=="road"){const minX=Math.max(0,Math.floor(Math.min(...pts.map(p=>p[0])))),maxX=Math.min(w-1,Math.ceil(Math.max(...pts.map(p=>p[0])))),minY=Math.max(0,Math.floor(Math.min(...pts.map(p=>p[1])))),maxY=Math.min(h-1,Math.ceil(Math.max(...pts.map(p=>p[1]))));for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++)if(inside(x,y,pts))M.paint(m,x,y,kind);}for(let i=1;i<pts.length;i++)edge(pts[i-1],pts[i],kind);
  }m.attribution="© OpenStreetMap contributors — https://www.openstreetmap.org/copyright (ODbL)";return m;
}
return {parse};
});
