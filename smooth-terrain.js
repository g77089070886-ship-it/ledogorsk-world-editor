// Continuous values sampled from cell centres; the file format remains unchanged.
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.SmoothTerrain=api;})(globalThis,function(){
 "use strict";
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
 function weights(m,x,z,blend=false){
  const u=clamp(x-.5,0,m.width-1),v=clamp(z-.5,0,m.height-1),a=Math.floor(u),b=Math.floor(v),c=Math.min(a+1,m.width-1),d=Math.min(b+1,m.height-1);
  let tx=u-a,tz=v-b;if(blend){const s=t=>t*t*(3-2*t);tx=s(tx);tz=s(tz);}
  return [[b*m.width+a,(1-tx)*(1-tz)],[b*m.width+c,tx*(1-tz)],[d*m.width+a,(1-tx)*tz],[d*m.width+c,tx*tz]];
 }
 function sample(m,values,x,z){let h=0;for(const [i,w] of weights(m,x,z))h+=values[i]*w;return h;}
 function height(m,x,z){return sample(m,m.heights,x,z);}
 // Exact height of the triangulated half-cell surface (the renderer uses these vertices).
 function surfaceHeight(m,x,z,steps=2){
  const a=Math.floor(x*steps)/steps,b=Math.floor(z*steps)/steps,dx=clamp((x-a)*steps,0,1),dz=clamp((z-b)*steps,0,1),q=1/steps;
  const h0=height(m,a,b),h1=height(m,a+q,b),h2=height(m,a+q,b+q),h3=height(m,a,b+q);
  return dx>=dz?h0+(h1-h0)*dx+(h2-h1)*dz:h0+(h2-h3)*dx+(h3-h0)*dz;
 }
 function normal(m,x,z){const d=.5,dx=(height(m,x+d,z)-height(m,x-d,z))/(2*d),dz=(height(m,x,z+d)-height(m,x,z-d))/(2*d),n=Math.hypot(dx,1,dz);return [-dx/n,1/n,-dz/n];}
 function color(m,x,z,palette){const out=[0,0,0];for(const [i,w] of weights(m,x,z,true)){const c=palette[m.tiles[i]];for(let k=0;k<3;k++)out[k]+=c[k]*w;}return out;}
 return {weights,sample,height,surfaceHeight,normal,color};
});
