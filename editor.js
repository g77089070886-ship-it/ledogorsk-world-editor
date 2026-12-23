(() => {
"use strict";
const M=WorldMap,W=World3D,$=id=>document.getElementById(id),canvas=$("map"),R=new EditorRenderer(canvas),VERSION="2.0.0-alpha.4";
const texts={subtitle:"РЕДАКТОР МИРА / 2.0 ALPHA",undo:"Отмена",redo:"Повтор",save:"Экспорт проекта",terrain:"Территория",paint:"Кисть",fill:"Заливка",sculpt:"Рельеф",raise:"Поднять",lower:"Опустить",smooth:"Сгладить",flatten:"Выровнять",radius:"Радиус",strength:"Сила",objects:"Объекты",select:"Выбрать / изменить",mesh:"Импорт GLB / GLTF",procedural:"Генерация",seed:"Сид",density:"Плотность",hills:"Создать холмы",trees:"Расставить растения",frame:"В кадр",grid:"Сетка",environment:"Окружение",hour:"Время суток",clear:"Ясно",fog:"Туман",rain:"Дождь",snow:"Снег",wind:"Ветер",light:"Яркость",inspector:"Свойства объекта",none:"Объект не выбран",rotation:"Поворот",scale:"Масштаб",delete:"Удалить объект",project:"Проект",width:"Ширина",height:"Высота",resize:"Размер карты",sample:"Пример мира",new:"Новый мир",open:"Открыть JSON",osm:"Импорт Overpass JSON",csv:"Экспорт CSV",terrainCsv:"CSV с высотами",updates:"Проверить обновления",controls:"WASD — ход · ПКМ — вращение · колесо — масштаб · ЛКМ — правка",grass:"Трава",road:"Дорога",water:"Вода",forest:"Лес",building:"Здание",tree:"Дерево",pine:"Сосна",rock:"Камень",house:"Дом",car:"Машина",lamp:"Фонарь",model:"Модель",gpu:"GPU",animate:"Анимация",removeAsset:"Удалить неиспользуемую модель",duplicate:"Дублировать объект",saveFile:"Сохранить в файл",exportScene:"CSV объектов",downloadUpdate:"Скачать обновление"};
Object.assign(texts,{toolsPanel:"Инструменты",scenePanel:"Сцена",libraryPanel:"Ресурсы",hierarchy:"Дерево сцены",objectName:"Название",moveMode:"Перемещение",rotateMode:"Поворот",scaleMode:"Масштаб",snap:"Привязка",vegetation:"Растительность",props:"Предметы",buildings:"Здания",imported:"Модели"});
Object.assign(texts,{paintRadius:"Радиус покраски",brushShape:"Форма кисти",circle:"Круг",square:"Квадрат",level:"Задать высоту",noise:"Шум рельефа",targetHeight:"Целевая высота",largeSample:"Большая тестовая карта"});
Object.assign(texts,{quality:"Качество",season:"Сезон",summer:"Лето",autumn:"Осень",winter:"Зима",sunAngle:"Направление солнца",shadows:"Тени на рельефе",lampLights:"Уличное освещение"});
const S=SceneTools,hiddenGroups=new Set(),closedGroups=new Set(["vegetation","props","imported"]),thumbnailCache=new Map();let transformMode="move",gizmoHandles=[];
const originals=new Map();document.querySelectorAll("[data-i]").forEach(el=>originals.set(el,el.textContent));
let locale="en",map=W.sample(),past=[],future=[],selected=null,hover=null,tile="grass",kind="tree",tool="paint",gesture=null,dirty=false,saveTimer=0,drawPending=false,savedYaw=R.yaw;
R.weatherOverlay=true;const weather=new WeatherPreview($("weatherOverlay"));let animateWeather=true,fileHandle=null;R.onInvalidate=()=>render();
try{const data=localStorage.getItem("ledogorsk.world.v2");if(data)map=W.validate(JSON.parse(data));locale=localStorage.getItem("ledogorsk.lang")==="ru"?"ru":"en";R.quality=localStorage.getItem("ledogorsk.quality")!=="fast";$("quality").setAttribute("aria-pressed",String(R.quality));}catch{}
const snapshot=()=>W.historyCopy(map),t=(en,ru)=>locale==="ru"?ru:en;
const colors={grass:"#68864e",road:"#8b8c80",water:"#367b98",forest:"#325a40",building:"#a28b76",tree:"#4e854a",pine:"#315c49",rock:"#a5aba9",house:"#b88461",car:"#7b9bba",lamp:"#bcbfb0",model:"#c1a6cd"};
function toast(msg){$("status").textContent=msg;}
function saveLater(){dirty=true;clearTimeout(saveTimer);$("autosave").textContent=t("Saving…","Сохранение…");saveTimer=setTimeout(()=>{try{localStorage.setItem("ledogorsk.world.v2",JSON.stringify(map));dirty=false;$("autosave").textContent=t("Saved locally","Сохранено локально");}catch{$("autosave").textContent=t("Export to save","Экспортируйте для сохранения");}},450);}
function render(){if(drawPending)return;drawPending=true;requestAnimationFrame(()=>{drawPending=false;R.draw(hiddenGroups.size?{...map,objects:map.objects.filter(o=>!hiddenGroups.has(S.groupOf(o.kind)))}:map,selected,hover);drawGizmo();drawBrush();$("renderStats").textContent=R.stats?R.stats.chunks+"/"+R.stats.totalChunks+" "+t("chunks","чанков")+" · "+Math.round(R.stats.ms)+" ms":"";$("gpu").textContent=R.backend==="Raster 2D"?t("CPU · 2D overview","CPU · обзор 2D"):R.backend==="WebGL2"?"GPU · WebGL2":"CPU · Canvas";weather.set(map.environment,animateWeather);});}
function syncSize(){const r=canvas.getBoundingClientRect();if(r.width<1||r.height<1)return;const d=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(r.width*d);canvas.height=Math.round(r.height*d);weather.resize(canvas.width,canvas.height);render();}
function obj(){return map.objects.find(o=>o.id===selected);}
function inspector(){const o=obj();$("selection").textContent=o?((locale==="ru"?texts[o.kind]||o.kind:o.kind)+" / "+o.id):t("No object selected","Объект не выбран");$("transform").hidden=!o;if(!o)return;$("objName").value=o.name||"";for(const [id,key] of [["objX","x"],["objY","y"],["objZ","z"],["objRotation","rotation"],["objScale","scale"]])$(id).value=Number(o[key].toFixed(2));}
function refresh(){if(!obj())selected=null;for(const k of ["width","height"])$(k).value=map[k];for(const k of ["hour","wind","light","weather","season","sunAngle"])$(k).value=map.environment[k];for(const k of ["shadows","lampLights"])$(k).checked=map.environment[k];$("sunAngleVal").textContent=String(map.environment.sunAngle)+"°";$("hourVal").textContent=String(Math.floor(map.environment.hour)%24).padStart(2,"0")+":"+String(Math.round((map.environment.hour%1)*60)).padStart(2,"0");const a=$("assets"),previous=a.value; a.replaceChildren(new Option("—",""),...map.assets.map(a=>new Option(a.name,a.id)));if(map.assets.some(a=>a.id===previous))a.value=previous;else if(map.assets.length)a.value=map.assets.at(-1).id;$("undo").disabled=!past.length;$("redo").disabled=!future.length;inspector();buildScene();buildAssets();toast(map.width+" × "+map.height+" | "+map.objects.length+" "+t("objects","объектов")+(map.attribution?" | © OpenStreetMap":""));render();}
function commit(before){past.push(before);if(past.length>25)past.shift();future=[];refresh();saveLater();}
function replace(next,frame=true){const before=snapshot();thumbnailCache.clear();hiddenGroups.clear();map=next;fileHandle=null;selected=null;hover=null;if(frame)R.reset(map);commit(before);}
function action(fn){try{const before=snapshot(),changed=fn();if(changed!==false)commit(before);}catch(e){toast(e.message);}}
function setTool(v){tool=v;for(const el of document.querySelectorAll("[data-tool]"))el.setAttribute("aria-pressed",String(el.dataset.tool===v));render();}
function buildPalette(){for(const [id,keys,handler] of [["palette",M.tiles,k=>{tile=k;setTool("paint");}]]){const el=$(id);el.replaceChildren();for(const k of keys){const b=document.createElement("button"),s=document.createElement("span");s.className="swatch";s.style.background=colors[k];b.append(s,locale==="ru"?texts[k]:k.charAt(0).toUpperCase()+k.slice(1));b.setAttribute("aria-pressed",String(id==="palette"?tile===k:kind===k));b.onclick=()=>{handler(k);buildPalette();};el.append(b);}}}
function language(){for(const [el,v] of originals)el.textContent=locale==="ru"?(texts[el.dataset.i]||v):v;$("lang").textContent=locale==="ru"?"EN":"RU";document.documentElement.lang=locale;buildPalette();$("sceneSearch").placeholder=t("Find object","Найти объект");$("assetSearch").placeholder=t("Search assets","Поиск ресурсов");refresh();}
$("lang").onclick=()=>{locale=locale==="en"?"ru":"en";try{localStorage.setItem("ledogorsk.lang",locale);}catch{}language();};
for(const b of document.querySelectorAll("[data-tool]"))b.onclick=()=>setTool(b.dataset.tool);
function undo(){if(!past.length)return;future.push(snapshot());map=past.pop();selected=null;refresh();saveLater();}
function redo(){if(!future.length)return;past.push(snapshot());map=future.pop();selected=null;refresh();saveLater();}
$("undo").onclick=undo;$("redo").onclick=redo;
function coords(e){const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height];}
function pick(e,objects=false){return R.pick(...coords(e),objects);}
function edit(i){if(i===null||i===undefined)return false;const x=i%map.width,z=Math.floor(i/map.width);if(tool==="paint")return W.paintBrush(map,x,z,Number($("paintRadius").value),tile,$("brushShape").value)>0;if(tool==="fill")return M.flood(map,x,z,tile)>0;if(["raise","lower","smooth","flatten","level","noise"].includes(tool))return W.sculpt(map,x,z,Number($("radius").value),Number($("strength").value),tool,{shape:$("brushShape").value,target:W.clamp(Number($("targetHeight").value)||0,-8,24),seed:Number($("seed").value)})>0;if(tool==="object"){if(kind==="model"&&!$("assets").value){toast(t("Import a model first","Сначала импортируйте модель"));return false;}const o=W.place(map,kind,x+.5,z+.5,$("assets").value);if(o){selected=o.id;closedGroups.delete(S.groupOf(o.kind));hiddenGroups.delete(S.groupOf(o.kind));return true;}return false;}return false;}
canvas.addEventListener("pointerleave",()=>{if(!gesture){hover=null;render();}});
canvas.addEventListener("contextmenu",e=>e.preventDefault());canvas.addEventListener("pointerdown",e=>{if(gesture)return;canvas.focus();canvas.setPointerCapture(e.pointerId);const p=coords(e);if(e.button===2||e.button===1||e.shiftKey){gesture={id:e.pointerId,type:e.button===2?"orbit":"pan",last:p};return;}if(e.button!==0)return;if(tool==="select"){const h=S.hitHandle(gizmoHandles,p[0],p[1],transformMode);if(h&&obj()){gesture={id:e.pointerId,type:"gizmo",handle:h,origin:p,object:{...obj()},before:snapshot(),changed:false};return;}selected=pick(e,true);if(obj())closedGroups.delete(S.groupOf(obj().kind));inspector();buildScene();render();return;}
 const before=snapshot(),i=pick(e),changed=edit(i);if(tool==="fill"||tool==="object"){if(changed)commit(before);return;}gesture={id:e.pointerId,type:"edit",before,last:i,changed};render();});
canvas.addEventListener("pointermove",e=>{const p=coords(e);if(gesture&&gesture.id===e.pointerId&&gesture.type==="gizmo"){const g=gesture,o=obj();if(o){const snap=$("snap").checked?(transformMode==="rotate"?15:transformMode==="scale"?.1:.5):0;const next=S.transform(g.object,g.handle,p[0]-g.origin[0],p[1]-g.origin[1],map,snap);g.changed=g.changed||["x","y","z","rotation","scale"].some(k=>next[k]!==g.object[k]);Object.assign(o,next);inspector();render();}return;}if(gesture&&gesture.id===e.pointerId&&gesture.type!=="edit"){const dx=p[0]-gesture.last[0],dy=p[1]-gesture.last[1];if(gesture.type==="orbit"&&R.mode==="3d"){R.yaw+=dx*.008;R.pitch=W.clamp(R.pitch-dy*.006,.15,1.5);}else{const c=Math.cos(R.yaw),s=Math.sin(R.yaw),u=-dx/R.zoom,v=-dy/(R.zoom*Math.max(.2,Math.sin(R.mode==="2d"?Math.PI/2:R.pitch)));R.cx+=u*c+v*s;R.cz+=-u*s+v*c;}gesture.last=p;render();return;}
 const i=pick(e);if(i!==hover){hover=i;if(i!==null)$("cursor").textContent="X "+i%map.width+" / Z "+Math.floor(i/map.width)+" / Y "+map.heights[i].toFixed(2);render();}
 if(gesture&&gesture.id===e.pointerId&&gesture.type==="edit"&&i!==gesture.last&&i!==null){if(tool==="paint"&&gesture.last!==null){const a=[gesture.last%map.width,Math.floor(gesture.last/map.width)],b=[i%map.width,Math.floor(i/map.width)],steps=Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]),1);for(let s=1;s<=steps;s++){const x=Math.round(a[0]+(b[0]-a[0])*s/steps),z=Math.round(a[1]+(b[1]-a[1])*s/steps);gesture.changed=W.paintBrush(map,x,z,Number($("paintRadius").value),tile,$("brushShape").value)>0||gesture.changed;}}else gesture.changed=edit(i)||gesture.changed;gesture.last=i;render();}});
function end(e){if(!gesture||gesture.id!==e.pointerId)return;const g=gesture;gesture=null;if((g.type==="edit"||g.type==="gizmo")&&g.changed)commit(g.before);}
for(const evt of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(evt,end);
canvas.addEventListener("wheel",e=>{e.preventDefault();R.zoom=W.clamp(R.zoom*Math.exp(-e.deltaY*.001),.5,120);render();},{passive:false});
canvas.addEventListener("keydown",e=>{const k=e.key.toLowerCase();if((e.ctrlKey||e.metaKey)&&k==="z"){e.preventDefault();e.shiftKey?redo():undo();return;}if((e.ctrlKey||e.metaKey)&&k==="y"){e.preventDefault();redo();return;}const moves={w:[0,-1],s:[0,1],a:[-1,0],d:[1,0],arrowup:[0,-1],arrowdown:[0,1],arrowleft:[-1,0],arrowright:[1,0]};if(moves[k]){e.preventDefault();const [u,v]=moves[k],c=Math.cos(R.yaw),s=Math.sin(R.yaw);R.cx+=(u*c+v*s)*.7;R.cz+=(-u*s+v*c)*.7;render();}if(e.key==="Delete"&&obj())$("delete").click();});
$("view2").onclick=()=>{if(R.mode==="3d")savedYaw=R.yaw;R.mode="2d";R.yaw=0;$("view2").classList.add("active");$("view3").classList.remove("active");render();};
$("view3").onclick=()=>{if(R.mode==="2d")R.yaw=savedYaw;R.mode="3d";$("view3").classList.add("active");$("view2").classList.remove("active");render();};
$("frame").onclick=()=>{R.reset(map);render();};$("grid").onclick=()=>{R.grid=!R.grid;$("grid").setAttribute("aria-pressed",String(R.grid));render();};
$("gpu").onclick=()=>{R.gpuEnabled=!R.gpuEnabled;$("gpu").setAttribute("aria-pressed",String(R.gpuEnabled));render();};
$("quality").onclick=()=>{R.quality=!R.quality;$("quality").setAttribute("aria-pressed",String(R.quality));try{localStorage.setItem("ledogorsk.quality",R.quality?"high":"fast");}catch{}render();};
$("weatherAnim").onclick=()=>{animateWeather=!animateWeather;$("weatherAnim").setAttribute("aria-pressed",String(animateWeather));weather.set(map.environment,animateWeather);};
$("radius").oninput=()=>{$("radiusVal").value=$("radius").value;render();};
$("paintRadius").oninput=()=>{$("paintRadiusVal").value=$("paintRadius").value;render();};
$("brushShape").onchange=render;
for(const k of ["hour","wind","light","weather","season","sunAngle"]){$(k).onchange=()=>action(()=>{map.environment[k]=["weather","season"].includes(k)?$(k).value:Number($(k).value);});}
for(const k of ["shadows","lampLights"])$(k).onchange=()=>action(()=>{map.environment[k]=$(k).checked;});
for(const [id,key] of [["objX","x"],["objY","y"],["objZ","z"],["objRotation","rotation"],["objScale","scale"]])$(id).onchange=()=>{const o=obj(),value=Number($(id).value);if(!o||!Number.isFinite(value))return;action(()=>{const range={x:[0,map.width-.001],z:[0,map.height-.001],y:[-8,24],rotation:[-36000,36000],scale:[.1,8]}[key];o[key]=W.clamp(value,...range);});};
$("objName").onchange=()=>{const o=obj();if(o)action(()=>{const name=$("objName").value.trim();if(name)o.name=name;else delete o.name;});};
$("duplicate").onclick=()=>action(()=>{const o=W.duplicate(map,selected);if(!o)return false;selected=o.id;return true;});
$("removeAsset").onclick=()=>{if(!map.assets.some(a=>a.id===$("assets").value)){toast(t("No imported model selected","Модель не выбрана"));return;}if(map.objects.some(o=>o.asset===$("assets").value)){toast(t("Model is still in use","Модель используется на карте"));return;}const id=$("assets").value;for(const key of thumbnailCache.keys())if(typeof key==="object"&&key.id===id)thumbnailCache.delete(key);action(()=>W.removeAsset(map,id));};
$("delete").onclick=()=>action(()=>{if(!selected)return false;map.objects=map.objects.filter(o=>o.id!==selected);selected=null;});
$("hills").onclick=()=>action(()=>W.hills(map,Number($("seed").value),3));
$("trees").onclick=()=>action(()=>W.populate(map,Number($("seed").value),Number($("density").value))>0);
$("resize").onclick=()=>{try{replace(W.resize(map,Number($("width").value),Number($("height").value)));}catch(e){toast(e.message);}};
$("sample").onclick=()=>replace(W.sample());$("largeSample").onclick=()=>{const m=W.create(256,256);W.hills(m,42,3);for(let z=0;z<m.height;z++)for(let x=0;x<m.width;x++){if(x===128||z===128){m.tiles[z*m.width+x]="road";m.heights[z*m.width+x]=0;}else if(x<70)m.tiles[z*m.width+x]="forest";}W.populate(m,42,.025);replace(m);};$("new").onclick=()=>replace(W.create(24,18));
function download(name,text,type){const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$("save").onclick=()=>download("ledogorsk-world.json",JSON.stringify(map,null,2),"application/json");
$("exportScene").onclick=()=>download("objects.csv",W.objectCsv(map),"text/csv");
$("saveFile").onclick=async()=>{if(!window.showSaveFilePicker){$("save").click();return;}try{if(!fileHandle)fileHandle=await window.showSaveFilePicker({suggestedName:"ledogorsk-world.json",types:[{description:"Ledogorsk world",accept:{"application/json":[".json"]}}]});const writer=await fileHandle.createWritable();await writer.write(JSON.stringify(map,null,2));await writer.close();toast(t("Saved project file","Файл проекта сохранён"));}catch(e){if(e.name!=="AbortError"){fileHandle=null;toast(e.message);}}};
$("csv").onclick=()=>download("tiles.csv",W.csv(map),"text/csv");$("terrainCsv").onclick=()=>download("terrain.csv",W.terrainCsv(map),"text/csv");
function file(id,limit,handler){$(id).onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>limit)throw Error("File too large.");await handler(f);}catch(err){toast(err.message);}finally{e.target.value="";}};}
file("open",30_000_000,async f=>replace(W.validate(JSON.parse(await f.text()))));
file("osm",12_000_000,async f=>{replace(OsmImport.parse(JSON.parse(await f.text()),Math.max(48,map.width),Math.max(48,map.height)));toast("OpenStreetMap © contributors · ODbL — retain attribution when using exported data.");});
file("meshFile",12_000_000,async f=>{const next=MeshImport.parse(await f.arrayBuffer(),f.name);const before=snapshot();const a={...next,id:W.id(map.assets,"mesh")};const checked=W.validate({...map,assets:[...map.assets,a]});map=checked;commit(before);$("assets").value=a.id;kind="model";setTool("object");buildPalette();buildAssets();toast(t("Mesh imported. Click ground to place it.","Модель импортирована. Нажмите на карту."));});
$("updates").onclick=async()=>{toast(t("Checking…","Проверка…"));try{const r=await fetch("https://raw.githubusercontent.com/g77089070886-ship-it/ledogorsk-world-editor/main/version.json",{cache:"no-store"});if(!r.ok)throw Error();const v=await r.json();$("updateLink").hidden=v.version===VERSION;toast(v.version===VERSION?t("You have the current version.","Установлена последняя версия."):t("New version "+v.version+" — download from GitHub.","Новая версия "+v.version+" — скачайте с GitHub."));}catch{toast(t("Update check unavailable offline.","Проверка недоступна без интернета."));}};
window.addEventListener("beforeunload",()=>{if(dirty){try{localStorage.setItem("ledogorsk.world.v2",JSON.stringify(map));}catch{}}});
function objectTitle(o){return o.name||(o.kind==="model"?map.assets.find(a=>a.id===o.asset)?.name:null)||(locale==="ru"?texts[o.kind]:o.kind.charAt(0).toUpperCase()+o.kind.slice(1))+" · "+o.id;}
function buildScene(){
 const tree=$("sceneTree"),scroll=tree.scrollTop;tree.replaceChildren();$("sceneCount").textContent=map.objects.length;
 const query=$("sceneSearch").value,matches=S.filter(map.objects,query,locale==="ru"?texts:{});
 for(const [group,kinds] of Object.entries(S.groups)){
  const objects=matches.filter(o=>kinds.includes(o.kind));if(query&&!objects.length)continue;
  const section=document.createElement("div");section.className="scene-group";const row=document.createElement("div");row.className="group-row";
  const title=document.createElement("button");title.className="group-title";title.textContent=(closedGroups.has(group)&&!query?"▸ ":"▾ ")+(locale==="ru"?texts[group]:group[0].toUpperCase()+group.slice(1))+" ("+objects.length+")";
  title.onclick=()=>{closedGroups.has(group)?closedGroups.delete(group):closedGroups.add(group);buildScene();};
  const visible=document.createElement("button");visible.className="visibility";visible.textContent=hiddenGroups.has(group)?"○":"●";visible.title=t("Toggle editor visibility","Видимость в редакторе");visible.setAttribute("aria-label",visible.title);visible.setAttribute("aria-pressed",String(!hiddenGroups.has(group)));visible.onclick=()=>{if(hiddenGroups.has(group))hiddenGroups.delete(group);else{hiddenGroups.add(group);if(obj()&&S.groupOf(obj().kind)===group)selected=null;}inspector();buildScene();render();};
  row.append(title,visible);section.append(row);
  if(!closedGroups.has(group)||query)for(const o of objects){const b=document.createElement("button");b.className="scene-object";b.dataset.objectId=o.id;b.textContent=objectTitle(o);b.title=b.textContent;b.setAttribute("aria-selected",String(o.id===selected));b.disabled=hiddenGroups.has(group);b.onclick=()=>{selected=o.id;setTool("select");inspector();buildScene();render();};b.ondblclick=()=>{R.cx=o.x;R.cz=o.z;render();};section.append(b);}
  tree.append(section);
 }tree.scrollTop=scroll;
}
function thumb(k,asset){
 const key=asset||k;if(thumbnailCache.has(key))return thumbnailCache.get(key).cloneNode(false);
 const c=document.createElement("canvas");c.width=96;c.height=64;const r=new EditorRenderer(c);r.gpuEnabled=false;r.grid=false;r.cx=.5;r.cz=.5;r.zoom=19;
 const m=W.create(1,1);if(asset)m.assets=[asset];W.place(m,k,.5,.5,asset?.id);if(k!=="model"||asset)r.draw(m,null,null);
 thumbnailCache.set(key,c);return c.cloneNode(false);
}
function buildAssets(){
 const grid=$("objects"),scroll=grid.scrollLeft,q=$("assetSearch").value.trim().toLowerCase();grid.replaceChildren();
 const entries=[...W.kinds.filter(k=>k!=="model").map(k=>({k,name:locale==="ru"?texts[k]:k[0].toUpperCase()+k.slice(1)})),...map.assets.map(a=>({k:"model",asset:a,name:a.name}))];
 for(const entry of entries){const {k,asset,name}=entry;if(q&&!(name+" "+k).toLowerCase().includes(q))continue;
 const b=document.createElement("button");b.className="asset-card";b.title=name;b.setAttribute("aria-pressed",String(kind===k&&(!asset||$("assets").value===asset.id)));const c=thumb(k,asset),cached=thumbnailCache.get(asset||k);c.getContext("2d").drawImage(cached,0,0);const caption=document.createElement("span");caption.textContent=name;b.append(c,caption);b.onclick=()=>{kind=k;if(asset)$("assets").value=asset.id;setTool("object");buildAssets();};grid.append(b);}
 if(!grid.children.length){const msg=document.createElement("span");msg.className="asset-empty";msg.textContent=t("No matching assets","Нет подходящих ресурсов");grid.append(msg);}grid.scrollLeft=scroll;
}
function drawBrush(){
 if(hover===null||hover===undefined||!["paint","raise","lower","smooth","flatten","level","noise"].includes(tool))return;
 const radius=Number($(tool==="paint"?"paintRadius":"radius").value);if(!radius)return;
 const x=hover%map.width,z=Math.floor(hover/map.width),ctx=R.ctx;
 ctx.save();ctx.strokeStyle="#f2dbad";ctx.lineWidth=1.5;ctx.setLineDash([4,3]);ctx.beginPath();
 const shape=$("brushShape").value,steps=shape==="square"?4:40;
 for(let i=0;i<=steps;i++){let dx,dz;if(shape==="square"){const corners=[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]];[dx,dz]=corners[i];}else{const a=i*Math.PI*2/steps;dx=Math.cos(a);dz=Math.sin(a);}
 const wx=W.clamp(x+.5+dx*(radius+.5),0,map.width-.001),wz=W.clamp(z+.5+dz*(radius+.5),0,map.height-.001);
 const p=R.project(wx,R.mode==="2d"?0:R.terrainHeight(map,wx,wz)+.04,wz);i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]);}
 ctx.stroke();ctx.restore();
}
function drawGizmo(){
 gizmoHandles=[];const o=obj();if(tool!=="select"||!o||hiddenGroups.has(S.groupOf(o.kind)))return;
 const handles=S.handles(R.project.bind(R),o,R.terrainHeight(map,o.x,o.z),transformMode,R.mode);gizmoHandles=handles;
 const ctx=R.ctx;ctx.save();ctx.lineWidth=3;ctx.font="bold 12px system-ui";ctx.lineCap="round";
 const colors={x:"#ff7474",y:"#74df94",z:"#76acff",rotate:"#ffd479",scale:"#ffd479"};
 for(const h of handles){const [x,y]=h.origin,[ex,ey]=h.end;ctx.strokeStyle=ctx.fillStyle=colors[h.axis];ctx.beginPath();
 if(h.axis==="rotate"){ctx.arc(x,y,52,0,Math.PI*2);ctx.stroke();ctx.fillText("R",x+56,y);}
 else {ctx.moveTo(x,y);ctx.lineTo(ex,ey);ctx.stroke();if(h.axis==="scale")ctx.fillRect(ex-5,ey-5,10,10);else{const a=Math.atan2(ey-y,ex-x);ctx.beginPath();ctx.moveTo(ex,ey);ctx.lineTo(ex-11*Math.cos(a-.5),ey-11*Math.sin(a-.5));ctx.lineTo(ex-11*Math.cos(a+.5),ey-11*Math.sin(a+.5));ctx.closePath();ctx.fill();ctx.fillText(h.axis.toUpperCase(),ex+5,ey-5);}}
 }ctx.restore();
}
for(const [id,mode] of [["moveMode","move"],["rotateMode","rotate"],["scaleMode","scale"]])$(id).onclick=()=>{transformMode=mode;for(const [bid,bmode] of [["moveMode","move"],["rotateMode","rotate"],["scaleMode","scale"]])$(bid).setAttribute("aria-pressed",String(bmode===mode));setTool("select");};
$("sceneSearch").oninput=buildScene;$("assetSearch").oninput=buildAssets;$("assets").onchange=buildAssets;
for(const [id,css] of [["toggleLeft","hide-tools"],["toggleRight","hide-scene"]])$(id).onclick=()=>{const hidden=document.querySelector("main").classList.toggle(css);$(id).setAttribute("aria-pressed",String(!hidden));};
$("toggleLibrary").onclick=()=>{$("assetDock").hidden=!$("assetDock").hidden;$("toggleLibrary").setAttribute("aria-pressed",String(!$("assetDock").hidden));};
new ResizeObserver(syncSize).observe(canvas);syncSize();R.reset(map);setTool("paint");language();
})();
