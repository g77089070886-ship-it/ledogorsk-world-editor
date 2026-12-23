(function(root){
"use strict";
// Faces are projected by the editor camera; WebGL performs depth testing,
// rasterization and base-color texture sampling. No external dependencies.
const vert=`#version 300 es
precision highp float;
in vec3 a_position;
in vec3 a_color;
in vec2 a_uv;
out vec3 v_color;
out vec2 v_uv;
void main(){gl_Position=vec4(a_position,1.0);v_color=a_color;v_uv=a_uv;}`;
const frag=`#version 300 es
precision mediump float;
in vec3 v_color;
in vec2 v_uv;
uniform sampler2D u_tex;
out vec4 out_color;
void main(){vec4 tex=texture(u_tex,v_uv);if(tex.a<0.45)discard;out_color=vec4(tex.rgb*v_color,1.0);}`;
function rgb(hex){const n=parseInt(hex.slice(1),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];}
function pack(faces,width,height,daylight,grid,selected,hover){
  let maxDepth=1;
  for(const f of faces)for(const p of f.p)maxDepth=Math.max(maxDepth,Math.abs(p[2])+1);
  const groups=new Map(),lines=[];
  function push(arr,p,col,uv,bias=0){arr.push(p[0]/width*2-1,1-p[1]/height*2,-p[2]/maxDepth-bias,...col,...uv);}
  for(const f of faces){
    const color=(f.material?.color||rgb(f.color)).map((v,i)=>Math.max(0,Math.min(1,v*(f.illumination?f.illumination[i]:Math.max(.22,daylight)*f.light))));
    const texture=f.material?.texture||null,uv=f.material?.uv||[];
    if(!groups.has(texture))groups.set(texture,[]);
    const arr=groups.get(texture);
    for(let i=1;i<f.p.length-1;i++)for(const j of [0,i,i+1])push(arr,f.p[j],f.vertexColors?.[j]||color,uv[j]||[0,0]);
    const highlight=(f.type==="object"&&f.id===selected)||(f.type==="tile"&&f.id===hover);
    if(highlight||grid&&f.type==="tile"){const c=highlight?[.95,.85,.5]:color.map(v=>v*.67);for(let j=0;j<f.p.length;j++){if(f.gridEdges&&!f.gridEdges[j])continue;push(lines,f.p[j],c,[0,0],.0001);push(lines,f.p[(j+1)%f.p.length],c,[0,0],.0001);}}
  }
  return {groups,lines,maxDepth};
}
class GPUViewport{
  static create(onReady){try{return new GPUViewport(onReady);}catch{return null;}}
  constructor(onReady){
    this.canvas=document.createElement("canvas");
    const gl=this.canvas.getContext("webgl2",{alpha:true,antialias:true,premultipliedAlpha:false,preserveDrawingBuffer:true});
    if(!gl)throw Error("WebGL2 unavailable");this.gl=gl;this.onReady=onReady;this.images=new Map();
    this.canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();this.lost=true;this.onReady?.();});
    this.canvas.addEventListener("webglcontextrestored",()=>{this.lost=true;this.needsRebuild=true;this.onReady?.();});
    const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
    const p=gl.createProgram(),vs=shader(gl.VERTEX_SHADER,vert),fs=shader(gl.FRAGMENT_SHADER,frag);gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.deleteShader(vs);gl.deleteShader(fs);this.program=p;
    this.buffer=gl.createBuffer();this.vao=gl.createVertexArray();gl.bindVertexArray(this.vao);gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
    for(const [name,size,offset] of [["a_position",3,0],["a_color",3,12],["a_uv",2,24]]){const loc=gl.getAttribLocation(p,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,32,offset);}
    this.white=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.white);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  }
  texture(uri){
    if(!uri)return this.white;const gl=this.gl;
    if(this.images.has(uri))return this.images.get(uri).texture||this.white;
    if(this.images.size>=64){const first=this.images.keys().next().value;const old=this.images.get(first);if(old.texture)gl.deleteTexture(old.texture);this.images.delete(first);}
    const state={texture:null};this.images.set(uri,state);const image=new Image();
    image.onload=()=>{if(this.lost||this.images.get(uri)!==state)return;try{if(image.width>4096||image.height>4096)return;const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.generateMipmap(gl.TEXTURE_2D);state.texture=t;this.onReady?.();}catch{}};
    image.src=uri;return this.white;
  }
  render(faces,width,height,daylight,grid,selected,hover){
    if(this.lost||this.gl.isContextLost())return null;const gl=this.gl;
    if(this.canvas.width!==width)this.canvas.width=width;if(this.canvas.height!==height)this.canvas.height=height;
    gl.viewport(0,0,width,height);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.useProgram(this.program);gl.bindVertexArray(this.vao);gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(gl.getUniformLocation(this.program,"u_tex"),0);
    const {groups,lines}=pack(faces,width,height,daylight,grid,selected,hover);
    function draw(vertices,texture,mode){if(!vertices.length)return;gl.bindTexture(gl.TEXTURE_2D,texture);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STREAM_DRAW);gl.drawArrays(mode,0,vertices.length/8);}
    for(const [uri,vertices] of groups)draw(vertices,this.texture(uri),gl.TRIANGLES);draw(lines,this.white,gl.LINES);
    return this.canvas;
  }
}
root.GPUViewport=GPUViewport;
if(typeof module==="object"&&module.exports)module.exports={pack,rgb};
})(globalThis);
