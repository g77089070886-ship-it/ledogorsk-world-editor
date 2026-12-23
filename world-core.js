(function(root,factory){
  const api=factory(typeof module==="object"&&module.exports?require("./map-core"):root.WorldMap);
  if(typeof module==="object"&&module.exports)module.exports=api;else root.World3D=api;
})(globalThis,function(M){
  "use strict";
  const kinds=["tree","pine","rock","house","car","lamp","model"];
  const weathers=["clear","fog","rain","snow"];
  const finite=(n,min,max)=>typeof n==="number"&&Number.isFinite(n)&&n>=min&&n<=max;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  function create(w=24,h=18){const m=M.create(w,h);return {...m,version:2,heights:Array(w*h).fill(0),objects:[],assets:[],environment:{hour:14,weather:"clear",wind:0.2,light:1,season:"summer",sunAngle:0,shadows:true,lampLights:true},attribution:""};}
  function validate(input){
    if(!input||![1,2].includes(input.version))throw Error("Unsupported map version.");
    const base=M.validate({...input,version:1}), out=create(base.width,base.height);
    out.tiles=base.tiles;
    if(input.version===1)return out;
    if(!Array.isArray(input.heights)||input.heights.length!==out.heights.length||!Array.from(input.heights).every(n=>finite(n,-8,24)))throw Error("Invalid elevations.");
    out.heights=[...input.heights];
    if(!Array.isArray(input.assets)||input.assets.length>32)throw Error("Invalid assets.");
    const assetIds=new Set();let total=0,totalTextures=0;
    out.assets=input.assets.map(a=>{
      if(!a||typeof a.id!=="string"||!a.id||a.id.length>100||assetIds.has(a.id)||typeof a.name!=="string"||a.name.length>200||!Array.isArray(a.vertices)||a.vertices.length%3||!a.vertices.length||a.vertices.length>90000||!Array.from(a.vertices).every(n=>finite(n,-10000,10000))||!Array.isArray(a.indices)||!a.indices.length||a.indices.length%3||a.indices.length>180000||!Array.from(a.indices).every(n=>Number.isInteger(n)&&n>=0&&n<a.vertices.length/3))throw Error("Invalid mesh asset.");
      total+=a.vertices.length+a.indices.length;if(total>900000)throw Error("Mesh data limit exceeded.");
      const result={id:a.id,name:a.name,vertices:[...a.vertices],indices:[...a.indices]};
      if(a.uvs!==undefined||a.surfaces!==undefined||a.textures!==undefined){
        if(!Array.isArray(a.uvs)||a.uvs.length!==a.vertices.length/3*2||!Array.from(a.uvs).every(n=>finite(n,-10000,10000))||!Array.isArray(a.textures)||a.textures.length>32||!Array.isArray(a.surfaces)||a.surfaces.length>3000)throw Error("Invalid mesh material data.");
        const textures=a.textures.map(t=>{if(typeof t!=="string"||t.length>4_100_000||!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(t))throw Error("Invalid embedded texture.");totalTextures+=t.length;if(totalTextures>8_000_000)throw Error("Project texture limit exceeded.");return t;});
        let end=0;const surfaces=a.surfaces.map(s=>{if(!s||s.start!==end||!Number.isInteger(s.count)||s.count<3||s.count%3||s.start+s.count>a.indices.length||!Array.isArray(s.color)||s.color.length!==3||!Array.from(s.color).every(v=>finite(v,0,1))||(s.texture!==null&&(!Number.isInteger(s.texture)||s.texture<0||s.texture>=textures.length)))throw Error("Invalid mesh surface.");end+=s.count;return {start:s.start,count:s.count,color:[...s.color],texture:s.texture};});
        if(end!==a.indices.length)throw Error("Incomplete mesh surfaces.");
        result.uvs=[...a.uvs];result.surfaces=surfaces;result.textures=textures;
      }
      assetIds.add(a.id);return result;
    });
    if(!Array.isArray(input.objects)||input.objects.length>4000)throw Error("Invalid objects.");
    const objectIds=new Set();
    out.objects=input.objects.map(o=>{
      if(!o||typeof o.id!=="string"||!o.id||o.id.length>100||objectIds.has(o.id)||!kinds.includes(o.kind)||!finite(o.x,0,out.width-0.001)||!finite(o.z,0,out.height-0.001)||!finite(o.y,-8,24)||!finite(o.rotation,-36000,36000)||!finite(o.scale,0.1,8)||(o.kind==="model"&&!assetIds.has(o.asset)))throw Error("Invalid object.");
      if(o.name!==undefined&&(typeof o.name!=="string"||o.name.length>100))throw Error("Invalid object name.");
      objectIds.add(o.id);return {id:o.id,kind:o.kind,...(o.name?{name:o.name}:{}),x:o.x,z:o.z,y:o.y,rotation:o.rotation,scale:o.scale,...(o.kind==="model"?{asset:o.asset}:{})};
    });
    const e=input.environment;
    if(!e||!finite(e.hour,0,24)||!weathers.includes(e.weather)||!finite(e.wind,0,1)||!finite(e.light,0,2))throw Error("Invalid environment.");
    if(e.season!==undefined&&!["summer","autumn","winter"].includes(e.season))throw Error("Invalid season.");
    if(e.sunAngle!==undefined&&!finite(e.sunAngle,0,360))throw Error("Invalid sun angle.");
    if([e.shadows,e.lampLights].some(v=>v!==undefined&&typeof v!=="boolean"))throw Error("Invalid lighting toggles.");
    out.environment={hour:e.hour,weather:e.weather,wind:e.wind,light:e.light,season:e.season??"summer",sunAngle:e.sunAngle??0,shadows:e.shadows??true,lampLights:e.lampLights??true};
    if(input.attribution!==undefined&&(typeof input.attribution!=="string"||input.attribution.length>500))throw Error("Invalid attribution.");
    out.attribution=input.attribution||"";
    return out;
  }
  function idx(m,x,z){return Number.isInteger(x)&&Number.isInteger(z)&&x>=0&&z>=0&&x<m.width&&z<m.height?z*m.width+x:-1;}
  function height(m,x,z){const i=idx(m,Math.floor(x),Math.floor(z));return i<0?0:m.heights[i];}
  function brushCells(m,x,z,radius,shape="circle"){
    if(!Number.isInteger(radius)||!finite(radius,0,24)||!["circle","square"].includes(shape))throw Error("Invalid brush.");
    if(idx(m,x,z)<0)return [];
    const cells=[];
    for(let zz=Math.max(0,z-radius);zz<=Math.min(m.height-1,z+radius);zz++)for(let xx=Math.max(0,x-radius);xx<=Math.min(m.width-1,x+radius);xx++){
      const d=shape==="square"?Math.max(Math.abs(xx-x),Math.abs(zz-z)):Math.hypot(xx-x,zz-z);
      if(d<=radius)cells.push({x:xx,z:zz,i:zz*m.width+xx,weight:radius===0?1:Math.max(.15,1-d/(radius+.01))});
    }return cells;
  }
  function paintBrush(m,x,z,radius,tile,shape="circle"){
    if(!M.tiles.includes(tile))throw Error("Unknown tile.");
    let changed=0;for(const c of brushCells(m,x,z,radius,shape))if(M.paint(m,c.x,c.z,tile))changed++;return changed;
  }
  function sculpt(m,x,z,radius,amount,mode="raise",options={}){
    if(!finite(amount,0,8)||!["raise","lower","smooth","flatten","level","noise"].includes(mode))throw Error("Invalid brush.");
    if(mode==="level"&&!finite(options.target,-8,24))throw Error("Invalid target elevation.");
    const center=idx(m,x,z);if(center<0)return 0;const updates=[];
    const target=mode==="level"?options.target:m.heights[center];
    // Compute all changes against the original values, then apply only the touched patch.
    for(const {x:xx,z:zz,i,weight} of brushCells(m,x,z,radius,options.shape||"circle")){
      const previous=m.heights[i];let next=previous;
      if(mode==="raise"||mode==="lower")next+=amount*weight*(mode==="raise"?1:-1);
      else if(mode==="flatten"||mode==="level")next+=(target-next)*Math.min(1,amount*weight);
      else if(mode==="noise"){const hash=(Math.imul(xx+1,73856093)^Math.imul(zz+1,19349663)^Math.imul(Number(options.seed)||0,83492791))>>>0;
        next+=((hash%10009)/5004-1)*amount*weight;}
      else {const ns=[[xx-1,zz],[xx+1,zz],[xx,zz-1],[xx,zz+1]].map(p=>idx(m,...p)).filter(j=>j>=0);if(ns.length)next+=(ns.reduce((s,j)=>s+m.heights[j],0)/ns.length-next)*Math.min(1,amount*weight);}
      next=Math.round(clamp(next,-8,24)*100)/100;if(next!==previous)updates.push([i,next]);
    }
    for(const [i,v] of updates)m.heights[i]=v;return updates.length;
  }
  function resize(m,w,h){const v=M.resize({...m,version:1},w,h),out=create(w,h);out.tiles=v.tiles;for(let z=0;z<Math.min(h,m.height);z++)for(let x=0;x<Math.min(w,m.width);x++)out.heights[z*w+x]=m.heights[z*m.width+x];out.objects=m.objects.filter(o=>o.x<w&&o.z<h).map(o=>({...o}));out.assets=m.assets.map(a=>({...a,vertices:[...a.vertices],indices:[...a.indices]}));out.environment={...m.environment};out.attribution=m.attribution||"";return out;}
  function id(existing,prefix="obj"){let n=existing.length+1;const set=new Set(existing.map(o=>o.id));while(set.has(prefix+n))n++;return prefix+n;}
  function place(m,kind,x,z,asset){if(!kinds.includes(kind)||!finite(x,0,m.width-0.001)||!finite(z,0,m.height-0.001)||m.objects.length>=4000||(kind==="model"&&!m.assets.some(a=>a.id===asset)))return null;const o={id:id(m.objects),kind,x,z,y:0,rotation:0,scale:1,...(kind==="model"?{asset}:{})};m.objects.push(o);return o;}
  function generator(seed){let state=Number(seed)>>>0;return ()=>{state=(state*1664525+1013904223)>>>0;return state/4294967296;};}
  function populate(m,seed,density=0.2){if(!finite(density,0,1))throw Error("Invalid density.");const r=generator(seed);let count=0;for(let z=0;z<m.height;z++)for(let x=0;x<m.width;x++){const t=m.tiles[z*m.width+x];if(t!=="grass"&&t!=="forest")continue;if(r()>density*(t==="forest"?1:0.42))continue;if(m.objects.length>=4000)return count;const kind=r()<0.18?"rock":r()<0.5?"tree":"pine";const o=place(m,kind,x+0.2+r()*0.6,z+0.2+r()*0.6);if(o){o.rotation=Math.round(r()*360);o.scale=0.65+r()*0.8;count++;}}return count;}
  function hills(m,seed,amplitude=3){if(!finite(amplitude,0,12))throw Error("Invalid amplitude.");const r=generator(seed),a=r()*Math.PI*2,b=r()*Math.PI*2;for(let z=0;z<m.height;z++)for(let x=0;x<m.width;x++){const p=(Math.sin(x/6+a)*Math.cos(z/7+b)+0.5*Math.sin((x+z)/3+a))/1.5;m.heights[z*m.width+x]=Math.round(amplitude*p*100)/100;}return m;}
  function duplicate(m,idValue){const source=m.objects.find(o=>o.id===idValue);if(!source||m.objects.length>=4000)return null;const x=clamp(source.x+.5,0,m.width-.001),z=clamp(source.z+.5,0,m.height-.001),o={...source,id:id(m.objects),x,z};m.objects.push(o);return o;}
  function removeAsset(m,assetId){if(m.objects.some(o=>o.asset===assetId))return false;const count=m.assets.length;m.assets=m.assets.filter(a=>a.id!==assetId);return m.assets.length!==count;}
  function historyCopy(m){return {...m,tiles:[...m.tiles],heights:[...m.heights],objects:m.objects.map(o=>({...o})),assets:[...m.assets],environment:{...m.environment}};}
  function csv(m){return M.csv({...m,version:1});}
  function objectCsv(m){return ["id,kind,x,y,z,rotation,scale,asset",...m.objects.map(o=>[o.id,o.kind,o.x,o.y,o.z,o.rotation,o.scale,o.asset||""].map(v=>{const t=String(v);return /[",\r\n]/.test(t)?'"'+t.replaceAll('"','""')+'"':t;}).join(","))].join("\n")+"\n";}
  function terrainCsv(m){return ["x,z,tile,height",...m.tiles.map((t,i)=>[i%m.width,Math.floor(i/m.width),t,m.heights[i]].join(","))].join("\n")+"\n";}
  function sample(){const m=create(30,24);hills(m,42,1.5);for(let z=0;z<m.height;z++)for(let x=0;x<m.width;x++){const i=z*m.width+x;if(x===14||z===12){m.tiles[i]="road";m.heights[i]=0;}else if(x<5&&z>9){m.tiles[i]="water";m.heights[i]=-0.5;}else if(x<10&&z<8||x>22&&z>15)m.tiles[i]="forest";}for(const [kind,x,z] of [["house",17,7],["house",19,7],["house",17,16],["car",14.5,10.5],["lamp",13.5,10.5],["lamp",13.5,14.5]])place(m,kind,x,z);populate(m,44,0.35);return m;}
  return {kinds,weathers,create,validate,idx,height,sculpt,brushCells,paintBrush,resize,place,populate,hills,csv,terrainCsv,sample,id,clamp,duplicate,removeAsset,historyCopy,objectCsv};
});
