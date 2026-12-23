(function(root,factory){
 const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.SceneTools=api;
})(globalThis,function(){
 "use strict";
 const groups={vegetation:["tree","pine"],props:["rock","car","lamp"],buildings:["house"],imported:["model"]};
 const groupOf=kind=>Object.keys(groups).find(k=>groups[k].includes(kind))||"props";
 const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
 function filter(objects,query="",names={}){
  const q=query.trim().toLowerCase();
  return objects.filter(o=>!q||[o.id,o.name,o.kind,names[o.kind],o.asset].some(v=>String(v||"").toLowerCase().includes(q)));
 }
 function handles(project,object,ground,mode,view="3d"){
   const y=view==="2d"?0:ground+object.y,origin=project(object.x,y,object.z);
   const out=[];
   for(const [axis,d] of [["x",[1,0,0]],["y",[0,1,0]],["z",[0,0,1]]]){
     if(view==="2d"&&axis==="y")continue;
     if(mode!=="move")continue;
     const p=project(object.x+d[0],y+d[1],object.z+d[2]);
     const dx=p[0]-origin[0],dy=p[1]-origin[1],len=Math.hypot(dx,dy);
     if(len<.01)continue;
     out.push({axis,origin:origin.slice(0,2),end:[origin[0]+dx/len*58,origin[1]+dy/len*58],unit:[dx,dy]});
   }
   if(mode==="rotate"||mode==="scale")out.push({axis:mode,origin:origin.slice(0,2),end:[origin[0]+52,origin[1]],unit:[1,0]});
   return out;
 }
 function hitHandle(handles,x,y,mode){
  for(const h of handles){
    const dx=x-h.origin[0],dy=y-h.origin[1];
    if(mode==="rotate"){if(Math.abs(Math.hypot(dx,dy)-52)<9)return h;continue;}
    if(mode==="scale"){if(Math.abs(dx-52)<12&&Math.abs(dy)<12)return h;continue;}
    const vx=h.end[0]-h.origin[0],vy=h.end[1]-h.origin[1],q=(dx*vx+dy*vy)/(vx*vx+vy*vy);
    if(q>.25&&q<1.15&&Math.hypot(dx-q*vx,dy-q*vy)<9)return h;
  }return null;
 }
 function transform(start,h,dx,dy,bounds,snap=0){
  const o={...start},round=v=>snap>0?Math.round(v/snap)*snap:v;
  if(h.axis==="rotate")o.rotation=clamp(round(start.rotation+dx*1.4),-36000,36000);
  else if(h.axis==="scale")o.scale=clamp(round(start.scale*Math.exp(dx/100)),.1,8);
  else {const len2=h.unit[0]**2+h.unit[1]**2,delta=len2?(dx*h.unit[0]+dy*h.unit[1])/len2:0;
    const range={x:[0,bounds.width-.001],y:[-8,24],z:[0,bounds.height-.001]}[h.axis];
    o[h.axis]=clamp(round(start[h.axis]+delta),...range);
  }return o;
 }
 return {groups,groupOf,filter,handles,hitHandle,transform};
});
