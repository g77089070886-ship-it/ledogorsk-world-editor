(function(root,factory){
 const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.WorldLighting=api;
})(globalThis,function(){
 "use strict";
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const normalized=v=>{const n=Math.hypot(...v);return n>1e-8?v.map(x=>x/n):[0,1,0];};
 const daytime={grass:"#718d51",road:"#777974",water:"#417a94",forest:"#375c39",building:"#b49b82"};
 const palettes={
  summer:daytime,
  autumn:{grass:"#ac9252",road:"#777974",water:"#416b89",forest:"#987848",building:"#b49b82"},
  winter:{grass:"#d0dce3",road:"#747e86",water:"#8baec2",forest:"#a4b9bd",building:"#c0cbd1"}
 };
 function terrain(kind,season){return (palettes[season]||daytime)[kind]||daytime.grass;}
 function sun(env){
  const h=(env.hour%24+24)%24,alt=Math.sin((h-6)*Math.PI/12),strength=clamp(alt*1.25),twilight=clamp(1-Math.abs(alt)*3);
  const az=(h-6)*Math.PI/12+(env.sunAngle||0)*Math.PI/180;
  const y=Math.max(.09,alt),dir=normalized([Math.cos(az)*Math.sqrt(Math.max(0,1-y*y)),y,Math.sin(az)*Math.sqrt(Math.max(0,1-y*y))]);
  const intensity=env.light??1;
  const ambient=[.14+.25*strength+.09*twilight,.18+.24*strength+.03*twilight,.29+.18*strength].map(n=>n*intensity);
  const direct=[1,.78+.20*strength,.58+.39*strength].map(n=>n*.82*strength*intensity);
  const night=clamp(1-strength*2.8);
  return {dir,strength,ambient,direct,night,sky:[Math.round(20+108*strength+62*twilight),Math.round(33+131*strength+18*twilight),Math.round(53+136*strength)],horizon:[Math.round(26+74*strength+85*twilight),Math.round(38+97*strength+29*twilight),Math.round(52+95*strength)]};
 }
 function normal(vertices,center=null){
  if(vertices.length<3)return [0,1,0];
  const [a,b,c]=vertices,u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]);
  let n=normalized([u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]);
  if(center){const p=a.map((_,i)=>vertices.reduce((sum,x)=>sum+x[i],0)/vertices.length-center[i]);if(dot(n,p)<0)n=n.map(x=>-x);}
  return n;
 }
 const shapes={tree:[.45,2.3],pine:[.4,2.8],house:[.85,2],rock:[.35,.5],car:[.6,.7],lamp:[.12,2.2],model:[.6,2]};
 // Approximate receiver-space shadows on the terrain. Footprints are soft capsules,
 // projected opposite the sun, bounded to keep the cost predictable.
 function fields(map,light,options={}){
  const {width:w,height:h}=map,shadow=new Float32Array(w*h),lamps=new Float32Array(w*h);
  for(const o of map.objects){
   const [r,ht]=shapes[o.kind]||shapes.model,s=o.scale,ox=o.x,oz=o.z;
   if(options.shadows!==false&&light.strength>.05){
    const radius=Math.max(.3,Math.min(3,r*s)),length=Math.min(10,ht*s*Math.hypot(light.dir[0],light.dir[2])/Math.max(.20,light.dir[1]));
    const hor=Math.hypot(light.dir[0],light.dir[2]),dx=hor? -light.dir[0]/hor*length:0,dz=hor?-light.dir[2]/hor*length:0,ll=dx*dx+dz*dz;
    const margin=radius+.65,x0=Math.max(0,Math.floor(Math.min(ox,ox+dx)-margin)),x1=Math.min(w-1,Math.floor(Math.max(ox,ox+dx)+margin)),z0=Math.max(0,Math.floor(Math.min(oz,oz+dz)-margin)),z1=Math.min(h-1,Math.floor(Math.max(oz,oz+dz)+margin));
    for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){const px=x+.5-ox,pz=z+.5-oz,t=ll?clamp((px*dx+pz*dz)/ll):0,d=Math.hypot(px-dx*t,pz-dz*t),a=clamp(1-(d-radius)/.65)*(.76-.20*t)*light.strength,i=z*w+x;shadow[i]=Math.max(shadow[i],a);}
   }
   if(options.lampLights!==false&&o.kind==="lamp"&&light.night>.01){
    const radius=Math.min(8,4.5*Math.sqrt(s)),x0=Math.max(0,Math.floor(ox-radius)),x1=Math.min(w-1,Math.floor(ox+radius)),z0=Math.max(0,Math.floor(oz-radius)),z1=Math.min(h-1,Math.floor(oz+radius));
    for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){const d=Math.hypot(x+.5-ox,z+.5-oz)/radius;if(d>=1)continue;const i=z*w+x;lamps[i]=Math.min(1.8,lamps[i]+(1-d)**2*1.6*light.night);}
   }
  }return {shadow,lamps};
 }
 function shade(n,light,shadow=0,lamp=0,emissive=false){
  if(emissive)return [1,.91,.60].map(v=>v*(.7+.3*light.night));
  const diffuse=Math.max(0,dot(n,light.dir))*(1-clamp(shadow)),warm=[1,.63,.25],up=.75+.25*Math.max(0,n[1]);
  return light.ambient.map((a,i)=>clamp(a*up+light.direct[i]*diffuse+warm[i]*lamp,0,1.8));
 }
 function rgb(hex){const n=parseInt(hex.slice(1),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];}
 function noise(x,y,seed){let n=(Math.imul(x+1,374761393)^Math.imul(y+1,668265263)^Math.imul(seed+1,1274126177))>>>0;n=Math.imul(n^(n>>>13),1274126177)>>>0;return ((n^(n>>>16))>>>0)/4294967295;}
 function pixels(kind,season,size=64){
  const data=new Uint8ClampedArray(size*size*4),seed={grass:1,forest:2,road:3,water:4,building:5}[kind]||1;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const n=noise(x,y,seed),grain=noise(x>>2,y>>2,seed+19),m=kind==="water"?(.85+.11*Math.sin((x+y*2)*Math.PI/8)+.06*n):kind==="road"?(.76+.21*n+.06*grain):kind==="building"?(.80+.14*grain+.07*n):season==="winter"?(.85+.11*n+.05*grain):(.70+.24*n+.12*grain);
   const i=(y*size+x)*4,val=Math.round(clamp(m)*255);data[i]=data[i+1]=data[i+2]=val;data[i+3]=255;
  }return data;
 }
 const textures=new Map();
 function texture(kind,season){if(typeof document==="undefined")return null;const key=kind+"-"+season;if(!textures.has(key)){const c=document.createElement("canvas");c.width=c.height=64;const ctx=c.getContext("2d"),img=ctx.createImageData(64,64);img.data.set(pixels(kind,season));ctx.putImageData(img,0,0);textures.set(key,c.toDataURL("image/png"));}return textures.get(key);}
 return {terrain,sun,normal,fields,shade,rgb,pixels,texture};
});
