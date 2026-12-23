(function(root){
"use strict";
const palette={grass:"#68864e",road:"#8b8c80",water:"#367b98",forest:"#325a40",building:"#a28b76"};
const paletteRGB=Object.fromEntries(Object.entries(palette).map(([k,hex])=>{const n=parseInt(hex.slice(1),16);return[k,[(n>>16)&255,(n>>8)&255,n&255]];}));
const objColors={tree:"#4e854a",pine:"#315c49",rock:"#a5aba9",house:"#b88461",car:"#7b9bba",lamp:"#bcbfb0",model:"#c1a6cd"};
function tint(hex,f){const n=parseInt(hex.slice(1),16),c=s=>Math.max(0,Math.min(255,Math.round(((n>>s)&255)*f)));return "rgb("+[c(16),c(8),c(0)].join(",")+")";}
class EditorRenderer{
 constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext("2d");this.yaw=-0.72;this.pitch=.70;this.zoom=17;this.cx=12;this.cz=9;this.mode="3d";this.faces=[];this.grid=false;this.gpu=null;this.gpuEnabled=true;this.quality=true;this.onInvalidate=null;}
 terrainHeight(m,x,z){return this.mode==="3d"&&root.SmoothTerrain?root.SmoothTerrain.surfaceHeight(m,x,z,this.terrainSteps||2):World3D.height(m,x,z);}
 reset(m){this.cx=m.width/2;this.cz=m.height/2;this.zoom=Math.min(36,Math.max(.5,Math.min(this.canvas.width,this.canvas.height)/(Math.max(m.width,m.height)*1.35)));}
 project(x,y,z){const dx=x-this.cx,dz=z-this.cz,c=Math.cos(this.yaw),s=Math.sin(this.yaw),u=dx*c-dz*s,v=dx*s+dz*c;const pitch=this.mode==="2d"?Math.PI/2:this.pitch;return [this.canvas.width/2+u*this.zoom,this.canvas.height/2+(v*Math.sin(pitch)-y*Math.cos(pitch))*this.zoom,v*Math.cos(pitch)+y*Math.sin(pitch)];}
 // Conservative screen AABB of a 3D box, including terrain height and neighboring side faces.
 visibleBox(x0,y0,z0,x1,y1,z1){let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
   for(const x of [x0,x1])for(const y of [y0,y1])for(const z of [z0,z1]){const p=this.project(x,y,z);minX=Math.min(minX,p[0]);maxX=Math.max(maxX,p[0]);minY=Math.min(minY,p[1]);maxY=Math.max(maxY,p[1]);}
   return maxX>=-15&&minX<=this.canvas.width+15&&maxY>=-15&&minY<=this.canvas.height+15;
 }
 poly(verts,color,id,type,light=1,material=null,normalHint=null,vertexColors=null,gridEdges=null){
  const p=verts.map(v=>this.project(...v));if(p.every(v=>v[0]<-15)||p.every(v=>v[0]>this.canvas.width+15)||p.every(v=>v[1]<-15)||p.every(v=>v[1]>this.canvas.height+15))return;
  const face={p,color,id,type,material,vertexColors,gridEdges,depth:p.reduce((sum,a)=>sum+a[2],0)/p.length,light};
  if(this.lightingState&&!vertexColors){
    const L=root.WorldLighting,n=normalHint||L.normal(verts),fields=this.lightFields,o=this.currentObject;
    let cell=type==="tile"||type==="side"?id:o?Math.floor(o.z)*this.mapSize[0]+Math.floor(o.x):-1;
    const shadow=type==="tile"?fields.shadow[cell]||0:0,lamp=fields.lamps[cell]||0;
    const e=o?.kind==="lamp"&&color==="#e8cd86"&&this.environment.lampLights!==false;
    face.illumination=L.shade(n,this.lightingState,shadow,lamp,e).map(v=>v*(type==="tile"?light:1));
  }
  this.faces.push(face);
 }
 cube(x,y,z,w,h,d,col,id,rotation=0){const c=Math.cos(rotation),s=Math.sin(rotation);const q=(a,b,cc)=>[x+a*c-cc*s,y+b,z+a*s+cc*c];const v=[q(-w/2,0,-d/2),q(w/2,0,-d/2),q(w/2,0,d/2),q(-w/2,0,d/2),q(-w/2,h,-d/2),q(w/2,h,-d/2),q(w/2,h,d/2),q(-w/2,h,d/2)];for(const [ix,l] of [[[4,5,6,7],1],[[0,1,5,4],.74],[[1,2,6,5],.89],[[2,3,7,6],.78],[[3,0,4,7],.62]]){const verts=ix.map(i=>v[i]);this.poly(verts,col,id,"object",l,null,this.lightingState?root.WorldLighting.normal(verts,[x,y+h/2,z]):null);}}
 cone(x,y,z,r,h,col,id){const top=[x,y+h,z];for(let i=0;i<8;i++){const a=i*Math.PI/4,b=(i+1)*Math.PI/4;const verts=[[x+Math.cos(a)*r,y,z+Math.sin(a)*r],[x+Math.cos(b)*r,y,z+Math.sin(b)*r],top];this.poly(verts,col,id,"object",.76+.22*Math.cos(a),null,this.lightingState?root.WorldLighting.normal(verts,[x,y+h*.35,z]):null);}}
 organic(x,y,z,r,h,col,id,seed=0,shape="crown"){
  const count=10,profiles=shape==="pine"?[[0,.8],[.18,1],[.42,.63],[.68,.39],[1,.015]]:shape==="rock"?[[0,.62],[.23,1],[.73,.86],[1,.22]]:[[0,.38],[.24,.85],[.54,1],[.81,.72],[1,.1]];
  const rings=profiles.map(([v,rad],j)=>Array.from({length:count},(_,i)=>{const a=i*Math.PI*2/count+(j%2)*.12+seed,ir=1+.14*Math.sin(i*2.7+j*1.8+seed*7);return [x+Math.cos(a)*r*rad*ir,y+h*v,z+Math.sin(a)*r*rad*ir*(shape==="rock"?.78:1)];}));
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<count;i++){const k=(i+1)%count,verts=[rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i]],center=[x,y+h*.5,z];this.poly(verts,col,id,"object",.85,null,this.lightingState?root.WorldLighting.normal(verts,center):null);}
  this.poly(rings.at(-1),col,id,"object",1,null,[0,1,0]);
 }
 detailHouse(x,y,z,k,r,id){
  const c=Math.cos(r),s=Math.sin(r),q=(a,b,d)=>[x+k*(a*c-d*s),y+k*b,z+k*(a*s+d*c)];
  const panel=(verts,color)=>{const v=verts.map(p=>q(...p));this.poly(v,color,id,"object",.9,null,this.lightingState?root.WorldLighting.normal(v,[x,y+.7*k,z]):null);};
  // Door, window frames and glass on each exterior wall; embossed by a small offset.
  panel([[-.14,.02,.657],[.14,.02,.657],[.14,.86,.657],[-.14,.86,.657]],"#493c30");
  for(const a of [-.49,.49]){panel([[a-.18,.55,.658],[a+.18,.55,.658],[a+.18,1.04,.658],[a-.18,1.04,.658]],"#d1c4ae");panel([[a-.14,.61,.664],[a+.14,.61,.664],[a+.14,.98,.664],[a-.14,.98,.664]],"#526a73");}
  for(const sign of [-1,1]){const a=sign*.805;panel([[a,.57,-.25],[a,.57,.25],[a,1.02,.25],[a,1.02,-.25]],"#c3b9a3");const b=sign*.81;panel([[b,.63,-.19],[b,.63,.19],[b,.96,.19],[b,.96,-.19]],"#526a73");}
  const p=q(.46,1.69,-.35);this.cube(p[0],p[1],p[2],.18*k,.55*k,.18*k,"#755548",id,r);
 }
 object(m,o){const y=this.terrainHeight(m,o.x,o.z)+o.y,k=o.scale,id=o.id,x=o.x,z=o.z,r=o.rotation*Math.PI/180,c=this.environment?.season==="autumn"&&o.kind==="tree"?"#a88445":objColors[o.kind];if(this.mode==="2d"){this.poly([[x-.22,y+.01,z-.22],[x+.22,y+.01,z-.22],[x+.22,y+.01,z+.22],[x-.22,y+.01,z+.22]],c,id,"object");return;}
 if(o.kind==="tree"||o.kind==="pine"){
  this.cube(x,y,z,.14*k,1.4*k,.14*k,"#71513a",id);
  if(this.zoom>=8&&this.quality){const seed=o.x*1.17+o.z*.71,win=this.environment?.season==="winter",pine=o.kind==="pine";
   if(pine){for(let j=0;j<3;j++){const yy=y+(.55+j*.57)*k,rad=(.83-j*.19)*k;this.organic(x,yy,z,rad,1.15*k,c,id,seed+j,"pine");if(win)this.organic(x,yy+.29*k,z,rad*.76,.83*k,"#bacbd0",id,seed+j,"pine");}}
   else {this.organic(x,y+1.0*k,z,.83*k,1.65*k,c,id,seed);this.organic(x+.38*k,y+1.10*k,z-.19*k,.48*k,1.15*k,c,id,seed+3);if(win)this.organic(x,y+1.95*k,z,.54*k,.74*k,"#c5d3d9",id,seed);}
  }else{this.cone(x,y+.7*k,z,.64*k,1.6*k,c,id);if(o.kind==="pine")this.cone(x,y+1.45*k,z,.46*k,1.35*k,c,id);}
 }
 else if(o.kind==="rock"){if(this.zoom>=8&&this.quality)this.organic(x,y,z,.45*k,.54*k,c,id,r,"rock");else this.cube(x,y,z,.7*k,.45*k,.54*k,c,id,r);}
 else if(o.kind==="house"){this.cube(x,y,z,1.6*k,1.35*k,1.3*k,c,id,r);const q=(a,b,d)=>[x+a*Math.cos(r)-d*Math.sin(r),y+b,z+a*Math.sin(r)+d*Math.cos(r)];const p=[q(-.9*k,1.35*k,-.75*k),q(.9*k,1.35*k,-.75*k),q(.9*k,1.35*k,.75*k),q(-.9*k,1.35*k,.75*k),q(0,2*k,-.75*k),q(0,2*k,.75*k)];for(const f of [[0,3,5,4],[1,2,5,4],[0,1,4],[2,3,5]]){const verts=f.map(i=>p[i]);this.poly(verts,this.environment?.season==="winter"?"#b6c6d0":"#6b4d40",id,"object",.9,null,this.lightingState?root.WorldLighting.normal(verts,[x,y+1.25*k,z]):null);}if(this.zoom>=8&&this.quality)this.detailHouse(x,y,z,k,r,id);}
 else if(o.kind==="car"){this.cube(x,y,z,.74*k,.3*k,1.36*k,c,id,r);this.cube(x,y+.3*k,z,.64*k,.33*k,.64*k,"#415d68",id,r);}
 else if(o.kind==="lamp"){this.cube(x,y,z,.08*k,2.1*k,.08*k,"#a4aaa0",id);this.cube(x,y+2.1*k,z,.34*k,.12*k,.18*k,"#e8cd86",id);}
 else if(o.kind==="model"){const a=m.assets.find(a=>a.id===o.asset);if(!a)return;
 const screen=this.project(x,y,z),margin=(k*3+1)*this.zoom;
 if(screen[0]<-margin||screen[0]>this.canvas.width+margin||screen[1]<-margin||screen[1]>this.canvas.height+margin)return;
 if(this.modelBudget<=0){this.cube(x,y,z,k,k,k,c,id,r);return;}const v=a.vertices,p=[];for(let i=0;i<v.length;i+=3)p.push([x+k*(v[i]*Math.cos(r)-v[i+2]*Math.sin(r)),y+k*v[i+1],z+k*(v[i]*Math.sin(r)+v[i+2]*Math.cos(r))]);const step=Math.max(3,Math.ceil(a.indices.length/Math.max(3,Math.min(this.modelBudget*3,this.gpuEnabled?24000:9000))/3)*3);let surfaceIndex=0;
 for(let i=0;i<a.indices.length;i+=step){const ix=a.indices.slice(i,i+3);if(ix.length!==3)continue;if(this.modelBudget--<=0)break;while(a.surfaces&&surfaceIndex<a.surfaces.length-1&&i>=a.surfaces[surfaceIndex].start+a.surfaces[surfaceIndex].count)surfaceIndex++;const surface=a.surfaces?.[surfaceIndex];const material=surface?{color:surface.color,texture:surface.texture===null?null:a.textures[surface.texture],uv:ix.map(id=>a.uvs.slice(id*2,id*2+2))}:null;const color=surface?"#"+surface.color.map(n=>Math.round(n*255).toString(16).padStart(2,"0")).join(""):c;this.poly(ix.map(i=>p[i]),color,id,"object",surface?1:.8+(i%7)*.025,material);}}
 }
 smoothTile(m,x,z,id,daylight){
  const S=root.SmoothTerrain,L=root.WorldLighting,n=this.terrainSteps,cache=this.terrainVertices;
  const get=(a,b)=>{
   const key=b*(m.width*n+1)+a;if(cache.has(key))return cache.get(key);
   const wx=a/n,wz=b/n,h=S.height(m,wx,wz),normal=S.normal(m,wx,wz),base=S.color(m,wx,wz,this.terrainPalette);
   const illum=this.lightingState?L.shade(normal,this.lightingState,S.sample(m,this.lightFields.shadow,wx,wz),S.sample(m,this.lightFields.lamps,wx,wz)):[Math.max(.22,daylight),Math.max(.22,daylight),Math.max(.22,daylight)];
   // Low-frequency organic variation, never per-cell checkerboard.
   const grain=1+.035*Math.sin(wx*1.37+wz*.83)+.025*Math.cos(wx*2.71-wz*1.89);
   const color=base.map((v,i)=>Math.max(0,Math.min(1,v*illum[i]*grain)));
   const v={p:[wx,h,wz],color};cache.set(key,v);return v;
  };
  const emit=(vs,edges,type="tile")=>{
    const cols=vs.map(v=>v.color),avg=[0,1,2].map(k=>cols.reduce((a,v)=>a+v[k],0)/cols.length);
    const hex="#"+avg.map(v=>Math.round(v*255).toString(16).padStart(2,"0")).join("");
    const mat=type==="tile"&&this.terrainDetail?{color:avg,texture:this.terrainDetail,uv:vs.map(v=>[v.p[0]/2.3,v.p[2]/2.3])}:null;this.poly(vs.map(v=>v.p),hex,id,type,1,mat,[0,1,0],cols,edges);
  };
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const a=get(x*n+i,z*n+j),b=get(x*n+i+1,z*n+j),c=get(x*n+i+1,z*n+j+1),d=get(x*n+i,z*n+j+1);
   emit([a,b,c],[j===0,i===n-1,false]);emit([a,c,d],[false,j===n-1,i===0]);
   // Only the outer boundary has a vertical skirt; no internal block walls.
   for(const [p,q,edge] of [[a,d,x===0&&i===0],[b,c,x===m.width-1&&i===n-1],[a,b,z===0&&j===0],[d,c,z===m.height-1&&j===n-1]])if(edge){
     const dark=[.19,.16,.13].map(v=>v*Math.max(.22,daylight)),low=Math.min(-.45,p.p[1],q.p[1]);
     emit([{p:[p.p[0],low,p.p[2]],color:dark},{p:[q.p[0],low,q.p[2]],color:dark},{p:q.p,color:q.color.map(v=>v*.55)},{p:p.p,color:p.color.map(v=>v*.55)}],null,"side");
   }
  }
  if(this.quality&&this.zoom>=18&&m.environment.season!=="winter"&&(m.tiles[id]==="grass"||m.tiles[id]==="forest")&&((x*17+z*31)%3===0)){
   const angle=(x*12.9898+z*78.233),wx=x+.2+.6*(Math.sin(angle)*.5+.5),wz=z+.2+.6*(Math.cos(angle*1.53)*.5+.5),y=this.terrainHeight(m,wx,wz),col=m.environment.season==="autumn"?"#8c7941":"#52713b";
   for(let j=0;j<3;j++){const a=angle+j*2.1,dx=Math.cos(a)*.12,dz=Math.sin(a)*.12;this.poly([[wx-dx,y,wz-dz],[wx+dx,y,wz+dz],[wx+dx*.7,y+.22+(j%2)*.08,wz+dz*.7]],col,id,"decor",.8,null,[0,1,0]);}
  }
 }
 rasterOverview(m,daylight,hover){
  if(typeof document==="undefined"||this.mode!=="2d"||Math.abs(this.yaw)>1e-9||this.zoom>3.4||m.width*m.height<=16384)return false;
  const c=this.overviewCanvas||(this.overviewCanvas=document.createElement("canvas"));
  if(c.width!==m.width)c.width=m.width;if(c.height!==m.height)c.height=m.height;
  const layer=c.getContext("2d"),image=layer.createImageData(m.width,m.height),data=image.data;
  const light=Math.max(.22,daylight),colors=root.WorldLighting?Object.fromEntries(Object.keys(palette).map(k=>[k,root.WorldLighting.rgb(root.WorldLighting.terrain(k,m.environment.season)).map(v=>v*255)])):paletteRGB;
  for(let z=0,i=0;z<m.height;z++)for(let x=0;x<m.width;x++,i++){
    const rgb=colors[m.tiles[i]],f=light*(.85+((x*13+z*31)%9)*.018),j=i*4;
    data[j]=rgb[0]*f;data[j+1]=rgb[1]*f;data[j+2]=rgb[2]*f;data[j+3]=255;
  }
  layer.putImageData(image,0,0);const p=this.project(0,0,0),ctx=this.ctx;
  ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(c,p[0],p[1],m.width*this.zoom,m.height*this.zoom);
  if(Number.isInteger(hover)&&hover>=0&&hover<m.tiles.length){const q=this.project(hover%m.width,0,Math.floor(hover/m.width));ctx.strokeStyle="#f3d9a0";ctx.lineWidth=1;ctx.strokeRect(q[0],q[1],this.zoom,this.zoom);}
  ctx.restore();this.stats.chunks=this.stats.totalChunks;this.stats.tiles=m.tiles.length;return true;
 }
 draw(m,selected,hover,time=0){const started=performance.now(),{ctx,canvas}=this;this.faces=[];this.mapSize=[m.width,m.height];this.stats={chunks:0,totalChunks:Math.ceil(m.width/16)*Math.ceil(m.height/16),tiles:0,objects:0,ms:0};this.modelBudget=100000;this.environment=m.environment;this.currentObject=null;this.lightingState=this.quality&&root.WorldLighting&&this.mode==="3d"&&this.zoom>=4?root.WorldLighting.sun(m.environment):null;this.lightFields=this.lightingState?root.WorldLighting.fields(m,this.lightingState,m.environment):null;const daylight=Math.max(.2,Math.cos((m.environment.hour-12)*Math.PI/12)*.4+.6)*m.environment.light;const sky=ctx.createLinearGradient(0,0,0,canvas.height);sky.addColorStop(0,this.lightingState?"rgb("+this.lightingState.sky.join(",")+")":tint("#7eafb7",daylight));sky.addColorStop(1,this.lightingState?"rgb("+this.lightingState.horizon.join(",")+")":tint("#1b3437",daylight));ctx.fillStyle=sky;ctx.fillRect(0,0,canvas.width,canvas.height);
 const overview=this.rasterOverview(m,daylight,hover);
 this.terrainSteps=this.zoom>=9?2:1;this.terrainVertices=new Map();this.terrainDetail=this.lightingState?root.WorldLighting.texture("grass",m.environment.season):null;
 this.terrainPalette=Object.fromEntries(Object.keys(palette).map(k=>[k,root.WorldLighting?root.WorldLighting.rgb(root.WorldLighting.terrain(k,m.environment.season)):paletteRGB[k].map(v=>v/255)]));
 if(!overview)for(let z0=0;z0<m.height;z0+=16)for(let x0=0;x0<m.width;x0+=16){
 const x1=Math.min(x0+16,m.width),z1=Math.min(z0+16,m.height);
 if(!this.visibleBox(x0,this.mode==="2d"?0:-8,z0,x1,this.mode==="2d"?0:24,z1))continue;
 this.stats.chunks++;this.stats.tiles+=(x1-x0)*(z1-z0);
 for(let z=z0;z<z1;z++)for(let x=x0;x<x1;x++){const i=z*m.width+x;if(this.mode==="3d"&&root.SmoothTerrain){this.smoothTile(m,x,z,i,daylight);continue;}const h=this.mode==="2d"?0:m.heights[i],color=root.WorldLighting?root.WorldLighting.terrain(m.tiles[i],m.environment.season):palette[m.tiles[i]],id=i;
 if(this.mode==="3d")for(const [nx,nz,edge] of [[x-1,z,[[x,z],[x,z+1]]],[x+1,z,[[x+1,z],[x+1,z+1]]],[x,z-1,[[x,z],[x+1,z]]],[x,z+1,[[x,z+1],[x+1,z+1]]]]){const n=World3D.idx(m,nx,nz),low=n<0?Math.min(-.4,h):m.heights[n];if(low<h-.001){const [[ax,az],[bx,bz]]=edge;this.poly([[ax,low,az],[bx,low,bz],[bx,h,bz],[ax,h,az]],"#665b4b",id,"side",.8,null,[nx-x,0,nz-z]);}}
 const material=this.lightingState?{color:root.WorldLighting.rgb(color),texture:root.WorldLighting.texture(m.tiles[i],m.environment.season||"summer"),uv:[[x/2,z/2],[(x+1)/2,z/2],[(x+1)/2,(z+1)/2],[x/2,(z+1)/2]]}:null;
 this.poly([[x,h,z],[x+1,h,z],[x+1,h,z+1],[x,h,z+1]],color,id,"tile",.85+((x*13+z*31)%9)*.018,material,[0,1,0]);}}
 for(const o of m.objects){
   if(o.kind!=="model"){const y=this.mode==="2d"?0:this.terrainHeight(m,o.x,o.z)+o.y,k=o.scale;
   if(!this.visibleBox(o.x-k,y,o.z-k,o.x+k,y+(this.mode==="2d"?0:3*k),o.z+k))continue;}
   this.stats.objects++;this.currentObject=o;this.object(m,o);
 }
 this.currentObject=null;this.faces.sort((a,b)=>a.depth-b.depth);
 if(this.gpu?.needsRebuild){this.gpu=null;this.gpuAttempted=false;}
 if(!overview&&this.gpuEnabled&&!this.gpu&&root.GPUViewport&&!this.gpuAttempted){this.gpuAttempted=true;this.gpu=root.GPUViewport.create(()=>this.onInvalidate?.());}
 let frame=null;if(!overview&&this.gpuEnabled&&this.gpu){try{frame=this.gpu.render(this.faces,canvas.width,canvas.height,daylight,this.grid&&this.zoom>=4,selected,hover);}catch{this.gpu=null;}}
 this.backend=overview?"Raster 2D":frame?"WebGL2":"Canvas 2D";
 if(frame)ctx.drawImage(frame,0,0);else for(const f of this.faces){ctx.beginPath();f.p.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fillStyle=f.vertexColors?f.color:f.illumination?"rgb("+root.WorldLighting.rgb(f.color).map((v,i)=>Math.min(255,Math.round(v*f.illumination[i]*255))).join(",")+")":tint(f.color,Math.max(.22,daylight)*f.light);ctx.fill();const highlighted=(f.type==="object"&&f.id===selected)||(f.type==="tile"&&f.id===hover);if(highlighted||this.grid&&this.zoom>=4&&f.type==="tile"){ctx.strokeStyle=highlighted?"#f3d9a0":"#15232936";ctx.lineWidth=highlighted?2:0.65;if(f.gridEdges){ctx.beginPath();for(let j=0;j<f.p.length;j++)if(f.gridEdges[j]){const a=f.p[j],b=f.p[(j+1)%f.p.length];ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);} }ctx.stroke();}}
 if(m.environment.weather==="fog"){ctx.fillStyle="rgba(196,214,214,.26)";ctx.fillRect(0,0,canvas.width,canvas.height);}
 if(!this.weatherOverlay&&(m.environment.weather==="rain"||m.environment.weather==="snow")){const snow=m.environment.weather==="snow";ctx.strokeStyle=snow?"#e6f2f2b5":"#a3d3e29c";ctx.lineWidth=snow?2:1;ctx.beginPath();for(let i=0;i<130;i++){const speed=snow?.025:.4,x=((i*137.3+time*m.environment.wind*.04)%canvas.width+canvas.width)%canvas.width,y=(i*81.7+time*speed)%canvas.height;ctx.moveTo(x,y);ctx.lineTo(x+m.environment.wind*(snow?3:10),y+(snow?2:13));}ctx.stroke();}
 this.stats.ms=performance.now()-started;
 }
 pick(x,y,objects=false){
 if(this.mode==="2d"&&!objects&&this.mapSize){const u=(x-this.canvas.width/2)/this.zoom,v=(y-this.canvas.height/2)/this.zoom,c=Math.cos(this.yaw),s=Math.sin(this.yaw),wx=Math.floor(this.cx+u*c+v*s),wz=Math.floor(this.cz-u*s+v*c),[width,height]=this.mapSize;return wx>=0&&wz>=0&&wx<width&&wz<height?wz*width+wx:null;}function inside(p){let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;}
 for(let i=this.faces.length-1;i>=0;i--){const f=this.faces[i];if((objects?f.type==="object":f.type==="tile")&&inside(f.p))return f.id;}return null;}
}
root.EditorRenderer=EditorRenderer;
})(globalThis);
