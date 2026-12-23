(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.MeshImport=api;})(globalThis,function(){
"use strict";
const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
function unpack(bytes){
  const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
  if(b.byteLength>12_000_000)throw Error("Mesh file exceeds 12 MB.");
  const v=new DataView(b.buffer,b.byteOffset,b.byteLength);
  if(b.byteLength>=12&&v.getUint32(0,true)===0x46546c67){
    if(v.getUint32(4,true)!==2||v.getUint32(8,true)!==b.byteLength)throw Error("Expected glTF 2.0 GLB.");
    let p=12,json,bin;while(p+8<=b.length){const n=v.getUint32(p,true),type=v.getUint32(p+4,true);p+=8;if(p+n>b.length)throw Error("Broken GLB chunk.");const data=b.slice(p,p+n);p+=n;if(type===0x4e4f534a)json=JSON.parse(new TextDecoder().decode(data).trim());if(type===0x004e4942)bin=data;}
    if(!json)throw Error("Missing GLB JSON chunk.");return {json,bin};
  }
  return {json:JSON.parse(new TextDecoder().decode(b)),bin:null};
}
function parse(bytes,name="mesh"){
  const {json:g,bin}=unpack(bytes);if(!g.asset||!String(g.asset.version).startsWith("2"))throw Error("Only glTF 2.0 is supported.");
  const buffers=(g.buffers||[]).map((b,i)=>{let data;if(i===0&&bin&&!b.uri)data=bin;else if(typeof b.uri==="string"&&/^data:[^,]*;base64,/.test(b.uri))data=decode(b.uri.split(",")[1]);else throw Error("Only embedded buffers are supported; export as GLB.");if(data.length<b.byteLength)throw Error("Truncated buffer.");return data;});
  const sizes={5121:1,5123:2,5125:4,5126:4};
  function accessor(i,type,allowed){
    const a=g.accessors?.[i],v=g.bufferViews?.[a?.bufferView],b=buffers[v?.buffer];
    if(!a||!v||!b||a.sparse||a.type!==type||!allowed.includes(a.componentType)||!Number.isInteger(a.count)||a.count<1||a.count>60000)throw Error("Unsupported mesh accessor.");
    const components=type==="VEC3"?3:type==="VEC2"?2:1,sz=sizes[a.componentType],stride=v.byteStride||sz*components,start=(v.byteOffset||0)+(a.byteOffset||0),end=start+(a.count-1)*stride+sz*components;
    if(!Number.isInteger(start)||start<0||stride<sz*components||end>b.length||end>(v.byteOffset||0)+v.byteLength)throw Error("Invalid mesh buffer bounds.");
    const dv=new DataView(b.buffer,b.byteOffset,b.byteLength),result=[];
    for(let n=0;n<a.count;n++)for(let c=0;c<components;c++){const p=start+n*stride+c*sz;result.push(a.componentType===5126?dv.getFloat32(p,true):a.componentType===5125?dv.getUint32(p,true):a.componentType===5123?dv.getUint16(p,true):dv.getUint8(p));}
    return result;
  }
  const vertices=[],indices=[],uvs=[],surfaces=[],textures=[];
  function base64(bytes){let out="";for(let i=0;i<bytes.length;i+=16384)out+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(out);}
  const imageCache=new Map();let imageBytes=0;
  function textureFor(index){
    if(index===undefined)return null;
    const tex=g.textures?.[index],image=g.images?.[tex?.source];if(!image)return null;
    if(imageCache.has(tex.source))return imageCache.get(tex.source);
    let data,mime=image.mimeType;
    if(typeof image.uri==="string"){
      const match=/^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/=]+)$/.exec(image.uri);
      if(!match)return null;mime=match[1];data=decode(match[2]);
    }else if(image.bufferView!==undefined){
      const v=g.bufferViews?.[image.bufferView],b=buffers[v?.buffer],offset=v?.byteOffset||0;
      if(!v||!b||!Number.isInteger(offset)||offset<0||!Number.isInteger(v.byteLength)||v.byteLength<1||offset+v.byteLength>b.length)return null;
      data=b.subarray(offset,offset+v.byteLength);
    }
    if(!data||!["image/png","image/jpeg"].includes(mime))return null;
    imageBytes+=data.length;if(imageBytes>3_000_000)throw Error("Embedded textures exceed 3 MB per model.");
    const id=textures.length;textures.push("data:"+mime+";base64,"+base64(data));imageCache.set(tex.source,id);return id;
  }
  function material(index){const p=g.materials?.[index]?.pbrMetallicRoughness||{},color=p.baseColorFactor||[1,1,1,1];if(!Array.isArray(color)||color.length!==4||color.some(v=>!Number.isFinite(v)||v<0||v>1))throw Error("Invalid base color.");return {color:color.slice(0,3),texture:p.baseColorTexture?.texCoord===undefined||p.baseColorTexture.texCoord===0?textureFor(p.baseColorTexture?.index):null};}
  const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
  function mul(a,b){const c=Array(16).fill(0);for(let col=0;col<4;col++)for(let row=0;row<4;row++)for(let k=0;k<4;k++)c[col*4+row]+=a[k*4+row]*b[col*4+k];return c;}
  function matrix(n){if(n.matrix)return n.matrix;const [x,y,z,w]=n.rotation||[0,0,0,1],[sx,sy,sz]=n.scale||[1,1,1],[tx,ty,tz]=n.translation||[0,0,0];return [(1-2*y*y-2*z*z)*sx,(2*x*y+2*w*z)*sx,(2*x*z-2*w*y)*sx,0,(2*x*y-2*w*z)*sy,(1-2*x*x-2*z*z)*sy,(2*y*z+2*w*x)*sy,0,(2*x*z+2*w*y)*sz,(2*y*z-2*w*x)*sz,(1-2*x*x-2*y*y)*sz,0,tx,ty,tz,1];}
  function mesh(i,m){for(const p of g.meshes?.[i]?.primitives||[]){if(p.mode!==undefined&&p.mode!==4)continue;const v=accessor(p.attributes?.POSITION,"VEC3",[5126]),n=v.length/3,ids=p.indices===undefined?Array.from({length:n},(_,i)=>i):accessor(p.indices,"SCALAR",[5121,5123,5125]);if(ids.length%3||ids.some(i=>i>=n))throw Error("Invalid triangle indices.");const off=vertices.length/3,start=indices.length,mat=material(p.material);
  const uv=p.attributes?.TEXCOORD_0!==undefined?accessor(p.attributes.TEXCOORD_0,"VEC2",[5126,5121,5123]):null;
  if(uv&&uv.length!==n*2)throw Error("Invalid texture coordinate count.");
  const uvAccessor=g.accessors?.[p.attributes?.TEXCOORD_0];
  const uvDivisor=uvAccessor?.componentType===5121?255:uvAccessor?.componentType===5123?65535:1;
  for(let j=0;j<n*2;j++)uvs.push(uv?uv[j]/(uvAccessor.normalized?uvDivisor:1):0);
  for(let k=0;k<v.length;k+=3){const [x,y,z]=v.slice(k,k+3);vertices.push(m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]);}for(const index of ids)indices.push(index+off);surfaces.push({start,count:ids.length,color:mat.color,texture:uv?mat.texture:null});if(vertices.length>90000||indices.length>180000)throw Error("Mesh exceeds editor preview geometry limit.");}}
  function visit(i,parent,stack){if(stack.has(i)||stack.size>64)throw Error("Invalid scene hierarchy.");const n=g.nodes?.[i];if(!n)throw Error("Missing node.");const m=mul(parent,matrix(n));if(n.mesh!==undefined)mesh(n.mesh,m);const next=new Set(stack).add(i);for(const child of n.children||[])visit(child,m,next);}
  if(g.nodes?.length){const roots=g.scenes?.[g.scene||0]?.nodes||g.nodes.map((_,i)=>i).filter(i=>!g.nodes.some(n=>n.children?.includes(i)));for(const i of roots)visit(i,identity,new Set());}else for(let i=0;i<(g.meshes||[]).length;i++)mesh(i,identity);
  if(!vertices.length||!indices.length||vertices.some(n=>!Number.isFinite(n)))throw Error("No supported triangle mesh.");
  let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<vertices.length;i++) {const c=i%3;min[c]=Math.min(min[c],vertices[i]);max[c]=Math.max(max[c],vertices[i]);}
  const scale=2/Math.max(0.00001,...max.map((v,i)=>v-min[i]));const center=[(min[0]+max[0])/2,min[1],(min[2]+max[2])/2];
  return {name:String(name).slice(0,200),vertices:vertices.map((v,i)=>Math.round((v-center[i%3])*scale*100000)/100000),indices,uvs,surfaces,textures};
}
return {parse};
});
