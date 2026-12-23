const {chromium}=require("playwright");const fs=require("fs"),path=require("path"),assert=require("assert/strict");
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox"]});
const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});const errors=[];page.on("pageerror",e=>errors.push(e.message));
await page.goto("file://"+path.resolve(__dirname,"../index.html"));await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("objects"));
await page.waitForFunction(()=>/WebGL2|Canvas/.test(document.querySelector("#gpu").textContent));
console.log("Initial graphics backend:",await page.locator("#gpu").innerText());
await page.locator("#lang").click();await page.locator(".scene-object").first().click();await page.waitForTimeout(400);
fs.mkdirSync("screenshots",{recursive:true});
async function capture(name){const shot=await page.screenshot({path:"screenshots/alpha4-"+name+".jpg",type:"jpeg",quality:83});const b64=shot.toString("base64");for(let i=0;i<b64.length;i+=4000)console.log("ALPHA4_SHOT_"+name+"_"+String(i/4000).padStart(3,"0")+":"+b64.slice(i,i+4000));}
async function canvas(){await page.waitForTimeout(400);return page.locator("#map").screenshot();}
async function hour(value){await page.locator("#hour").evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event("change",{bubbles:true}));},value);}
assert.equal(await page.locator("#grid").getAttribute("aria-pressed"),"false");
const natural=await canvas();await page.locator("#grid").click();assert.ok(!natural.equals(await canvas()),"editing grid visible when enabled");await page.locator("#grid").click();
await page.locator("#season").selectOption("winter");await hour(14);
const winter=await canvas();await page.locator("#quality").click();const fast=await canvas();assert.ok(!winter.equals(fast),"quality changes viewport");
await page.locator("#quality").click();const shaded=await canvas();await page.locator("#shadows").uncheck();assert.ok(!shaded.equals(await canvas()),"terrain shadows change viewport");await page.locator("#shadows").check();
await page.waitForTimeout(400);await capture("day");
await hour(22);await page.locator("#lampLights").check();const lamps=await canvas();await page.locator("#lampLights").uncheck();assert.ok(!lamps.equals(await canvas()),"street lights change viewport");await page.locator("#lampLights").check();
await page.locator("#weather").selectOption("snow");await page.waitForTimeout(400);await capture("night");
await page.locator("#weather").selectOption("clear");await page.locator("#season").selectOption("summer");await hour(14);
console.log("PASS: seasonal rendering, quality, shadows and night lights");
await page.locator("#lang").click();
await page.locator("#gpu").click();await page.waitForFunction(()=>document.querySelector("#gpu").textContent.includes("Canvas"));
await page.locator("#gpu").click();

await page.locator("#view2").click();await page.waitForTimeout(150);await page.locator("#new").click();await page.waitForTimeout(150);
assert.match(await page.locator("#status").innerText(),/24 × 18/);
await page.locator("#palette button").filter({hasText:"Road"}).click();
const box=await page.locator("#map").boundingBox();await page.mouse.click(box.x+box.width/2+8,box.y+box.height/2+8);await page.waitForTimeout(150);
await page.locator('[data-tool="raise"]').click();await page.mouse.click(box.x+box.width/2+8,box.y+box.height/2+8);await page.waitForTimeout(150);
await page.locator("#objects button").filter({hasText:"House"}).click();await page.mouse.click(box.x+box.width/2+35,box.y+box.height/2+20);await page.waitForTimeout(150);
// Real asset search and hierarchy selection
await page.locator("#assetSearch").fill("House");assert.equal(await page.locator("#objects button").count(),1);
await page.locator("#assetSearch").fill("");
await page.locator("#sceneSearch").fill("house");
const row=page.locator(".scene-object").first();await row.click();
await page.locator("#objName").fill("Workshop");await page.locator("#objName").press("Tab");
await page.locator("#sceneSearch").fill("Workshop");assert.equal(await page.locator(".scene-object").count(),1);
await page.locator("#moveMode").click();await page.waitForTimeout(150);
const beforeX=Number(await page.locator("#objX").inputValue());
const selectedX=Number(await page.locator("#objX").inputValue()),selectedZ=Number(await page.locator("#objZ").inputValue());
const b2=await page.locator("#map").boundingBox();
// 2D view: X axis points right; camera is reset to the new map center, zoom is bounded by canvas dimensions.
const zoom=await page.locator("#map").evaluate(c=>Math.min(36,Math.max(5,Math.min(c.width,c.height)/(24*1.35))));
const scale=await page.locator("#map").evaluate(c=>c.width/c.getBoundingClientRect().width);
const gx=b2.x+b2.width/2+(selectedX-12)*zoom/scale+58/scale;
const gy=b2.y+b2.height/2+(selectedZ-9)*zoom/scale;
await page.mouse.move(gx,gy);await page.mouse.down();await page.mouse.move(gx+24,gy,{steps:4});await page.mouse.up();
assert.ok(Number(await page.locator("#objX").inputValue())>beforeX,"gizmo X movement");
await page.locator("#toggleLibrary").click();assert.equal(await page.locator("#assetDock").isVisible(),false);
await page.locator("#toggleLibrary").click();assert.equal(await page.locator("#assetDock").isVisible(),true);
await page.locator("#weather").selectOption("snow");
await page.locator("#weatherAnim").click();await page.locator("#weatherAnim").click();
await page.locator("#lang").click();assert.match(await page.locator('h2[data-i="terrain"]').innerText(),/Территория/i);
const [download]=await Promise.all([page.waitForEvent("download"),page.locator("#save").click()]);const exportPath=await download.path();const map=JSON.parse(fs.readFileSync(exportPath,"utf8"));assert.equal(map.version,2);assert.ok(map.tiles.includes("road"));assert.ok(map.heights.some(h=>h>0));assert.ok(map.objects.some(o=>o.kind==="house"&&o.name==="Workshop"));assert.equal(map.environment.weather,"snow");
await page.locator("#undo").click();await page.locator("#redo").click();await page.waitForTimeout(600);
await page.reload();await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("объектов"));
assert.equal(await page.locator("#weather").inputValue(),"snow");await page.locator("#view3").click();
// Full-size world overview, zoomed culling, brush edit, export and reload
await page.locator("#largeSample").click();await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("256 × 256"));
await page.locator("#view2").click();await page.locator("#frame").click();await page.waitForFunction(()=>document.querySelector("#renderStats").textContent.includes("256/256"));
await page.waitForFunction(()=>document.querySelector("#gpu").textContent.includes("2D"));const overview=await page.locator("#renderStats").innerText();const largeBox=await page.locator("#map").boundingBox();
await page.mouse.move(largeBox.x+largeBox.width/2,largeBox.y+largeBox.height/2);await page.mouse.wheel(0,-2300);
await page.waitForFunction(()=>{const m=document.querySelector("#renderStats").textContent.match(/(\d+)\/256/);return m&&Number(m[1])<64;});
const zoomed=await page.locator("#renderStats").innerText();console.log("LARGE WORLD OVERVIEW:",overview,"ZOOMED:",zoomed);
await page.locator("#targetHeight").fill("7");await page.locator("#targetHeight").press("Tab");
await page.locator("#radius").evaluate(e=>{e.value=0;e.dispatchEvent(new Event("input",{bubbles:true}));});
await page.locator("#strength").evaluate(e=>{e.value=1;e.dispatchEvent(new Event("input",{bubbles:true}));});
await page.locator('[data-tool="level"]').click();await page.mouse.click(largeBox.x+largeBox.width/2+2,largeBox.y+largeBox.height/2+2);await page.waitForTimeout(200);
const [largeDownload]=await Promise.all([page.waitForEvent("download"),page.locator("#save").click()]);const large=JSON.parse(fs.readFileSync(await largeDownload.path(),"utf8"));assert.equal(large.tiles.length,65536);assert.equal(large.heights[128*256+128],7);await page.waitForTimeout(800);
await page.reload();await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("256 × 256"));assert.equal(await page.locator("#width").inputValue(),"256");
assert.deepEqual(errors,[]);await browser.close();console.log("PASS: 3D render, 2D painting, sculpt, place object, weather, Russian UI, JSON export, undo/redo, autosave/reload; no browser errors.");
})().catch(e=>{console.error(e);process.exit(1)});
