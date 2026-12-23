(() => {
  const M=WorldMap, $=id=>document.getElementById(id);
  const colors={grass:"#638951",road:"#898b80",water:"#38677c",forest:"#315d42",building:"#ba8967"};
  const canvas=$("map"),ctx=canvas.getContext("2d"),size=24;
  let map=M.create(),tile="grass",tool="brush",past=[],future=[],gesture=null,focus=[0,0];
  const copy=()=>M.validate(map);
  function remember(previous){past.push(previous);if(past.length>100)past.shift();future=[];refresh();}
  function refresh(){ $("width").value=map.width;$("height").value=map.height;$("undo").disabled=!past.length;$("redo").disabled=!future.length;$("status").textContent=map.width+" × "+map.height+" · "+map.tiles.length+" tiles";render(); }
  function render(){
    const w=map.width*size,h=map.height*size;
    if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
    map.tiles.forEach((t,i)=>{const x=i%map.width*size,y=Math.floor(i/map.width)*size;ctx.fillStyle=colors[t];ctx.fillRect(x,y,size,size);ctx.strokeStyle="#101a1a55";ctx.strokeRect(x+.5,y+.5,size-1,size-1);if(t==="forest"){ctx.fillStyle="#183c30";ctx.beginPath();ctx.arc(x+size/2,y+size/2,5,0,Math.PI*2);ctx.fill();}});
    ctx.strokeStyle="#f4f4ca";ctx.lineWidth=2;ctx.strokeRect(focus[0]*size+2,focus[1]*size+2,size-4,size-4);ctx.lineWidth=1;
  }
  function replace(next){const before=copy();map=next;focus=[0,0];remember(before);}
  for(const t of M.tiles){const b=document.createElement("button"),s=document.createElement("span");s.className="swatch";s.style.background=colors[t];b.append(s,t[0].toUpperCase()+t.slice(1));b.setAttribute("aria-pressed",String(t===tile));b.onclick=()=>{tile=t;for(const x of $("palette").children)x.setAttribute("aria-pressed",String(x===b));};$("palette").append(b);}
  for(const t of ["brush","fill"])$(t).onclick=()=>{tool=t;for(const k of ["brush","fill"])$(k).setAttribute("aria-pressed",String(k===tool));};
  function point(e){const r=canvas.getBoundingClientRect();return [Math.floor((e.clientX-r.left)*canvas.width/r.width/size),Math.floor((e.clientY-r.top)*canvas.height/r.height/size)];}
  function valid([x,y]){return x>=0&&y>=0&&x<map.width&&y<map.height;}
  function line(a,b){let [x,y]=a;const [xx,yy]=b;let dx=Math.abs(xx-x),dy=-Math.abs(yy-y),sx=x<xx?1:-1,sy=y<yy?1:-1,err=dx+dy,changed=false;while(true){changed=M.paint(map,x,y,tile)||changed;if(x===xx&&y===yy)break;const twice=2*err;if(twice>=dy){err+=dy;x+=sx;}if(twice<=dx){err+=dx;y+=sy;}}return changed;}
  canvas.addEventListener("pointerdown",e=>{if(e.button!==0||gesture)return;const p=point(e);if(!valid(p))return;e.preventDefault();canvas.focus();focus=p;const before=copy();if(tool==="fill"){if(M.flood(map,...p,tile))remember(before);else render();return;}canvas.setPointerCapture(e.pointerId);gesture={id:e.pointerId,before,last:p,changed:M.paint(map,...p,tile)};render();});
  canvas.addEventListener("pointermove",e=>{const p=point(e);if(!valid(p))return;focus=p;$("cursor").textContent="X "+p[0]+" · Y "+p[1];if(gesture&&gesture.id===e.pointerId){gesture.changed=line(gesture.last,p)||gesture.changed;gesture.last=p;}render();});
  function finish(e){if(!gesture||gesture.id!==e.pointerId)return;const g=gesture;gesture=null;if(g.changed)remember(g.before);}
  for(const name of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(name,finish);
  canvas.addEventListener("keydown",e=>{let [x,y]=focus;const moves={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(moves[e.key]){e.preventDefault();const [dx,dy]=moves[e.key];if(valid([x+dx,y+dy]))focus=[x+dx,y+dy];render();}else if(e.code==="Space"){e.preventDefault();const before=copy();if(tool==="fill"?M.flood(map,x,y,tile):M.paint(map,x,y,tile))remember(before);}});
  $("undo").onclick=()=>{if(!past.length)return;future.push(copy());map=past.pop();focus=[0,0];refresh();};
  $("redo").onclick=()=>{if(!future.length)return;past.push(copy());map=future.pop();focus=[0,0];refresh();};
  $("resize").onclick=()=>{try{replace(M.resize(map,Number($("width").value),Number($("height").value)));}catch(e){$("status").textContent=e.message;}};
  $("sample").onclick=()=>{const a=M.create(24,18);for(let y=0;y<a.height;y++)for(let x=0;x<a.width;x++){if(x===11||y===8)M.paint(a,x,y,"road");else if(x<4&&y>9)M.paint(a,x,y,"water");else if((x<8&&y<6)||(x>18&&y>11))M.paint(a,x,y,"forest");else if((x===14||x===16)&&(y===4||y===11))M.paint(a,x,y,"building");}replace(a);};
  function download(name,text,type){const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  $("save").onclick=()=>download("world.json",JSON.stringify(map,null,2),"application/json");
  $("csv").onclick=()=>download("tiles.csv",M.csv(map),"text/csv");
  $("open").onchange=async e=>{try{const file=e.target.files[0];if(file){if(file.size>2_000_000)throw new Error("File exceeds 2 MB.");replace(M.validate(JSON.parse(await file.text())));}}catch(err){$("status").textContent="Import failed: "+err.message;}finally{e.target.value="";}};
  refresh();
})();
