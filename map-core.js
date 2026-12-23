(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.WorldMap = api;
})(globalThis, function () {
  "use strict";
  const tiles = Object.freeze(["grass", "road", "water", "forest", "building"]);
  function dimensions(w, h) {
    if (![w,h].every(n => Number.isInteger(n) && n >= 1 && n <= 128)) throw new Error("Dimensions must be integers from 1 to 128.");
  }
  function create(w=24,h=18) {
    dimensions(w,h);
    return {version:1,width:w,height:h,tiles:Array(w*h).fill("grass")};
  }
  function validate(map) {
    if (!map || map.version !== 1) throw new Error("Unsupported map version.");
    dimensions(map.width,map.height);
    if (!Array.isArray(map.tiles) || map.tiles.length !== map.width*map.height || !Array.from(map.tiles).every(t=>tiles.includes(t))) throw new Error("Invalid tile data.");
    return {version:1,width:map.width,height:map.height,tiles:[...map.tiles]};
  }
  function index(map,x,y) {
    return Number.isInteger(x) && Number.isInteger(y) && x>=0 && y>=0 && x<map.width && y<map.height ? y*map.width+x : -1;
  }
  function paint(map,x,y,tile) {
    if (!tiles.includes(tile)) throw new Error("Unknown tile.");
    const i=index(map,x,y);
    if (i<0 || map.tiles[i]===tile) return false;
    map.tiles[i]=tile; return true;
  }
  function flood(map,x,y,tile) {
    if (!tiles.includes(tile)) throw new Error("Unknown tile.");
    const first=index(map,x,y);
    if(first<0 || map.tiles[first]===tile) return 0;
    const target=map.tiles[first], stack=[first];
    map.tiles[first]=tile; let changed=0;
    while(stack.length) {
      const i=stack.pop(); changed++;
      const xx=i%map.width, yy=Math.floor(i/map.width);
      for(const [nx,ny] of [[xx-1,yy],[xx+1,yy],[xx,yy-1],[xx,yy+1]]) {
        const n=index(map,nx,ny);
        if(n>=0 && map.tiles[n]===target){map.tiles[n]=tile;stack.push(n);}
      }
    }
    return changed;
  }
  function resize(map,w,h) {
    const next=create(w,h);
    for(let y=0;y<Math.min(h,map.height);y++) for(let x=0;x<Math.min(w,map.width);x++) next.tiles[y*w+x]=map.tiles[y*map.width+x];
    return next;
  }
  function csv(map) {
    const data=validate(map);
    return ["x,y,tile",...data.tiles.map((tile,i)=>[i%data.width,Math.floor(i/data.width),tile].join(","))].join("\n")+"\n";
  }
  return {tiles,create,validate,paint,flood,resize,csv};
});
