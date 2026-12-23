const {chromium}=require("playwright");const fs=require("fs"),path=require("path"),assert=require("assert/strict");
(async()=>{const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});const errors=[];page.on("pageerror",e=>errors.push(e.message));
await page.goto("file://"+path.resolve(__dirname,"../index.html"));await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("objects"));

await page.locator("#view2").click();await page.waitForTimeout(150);await page.locator("#new").click();await page.waitForTimeout(150);
assert.match(await page.locator("#status").innerText(),/24 × 18/);
await page.locator("#palette button").filter({hasText:"Road"}).click();
const box=await page.locator("#map").boundingBox();await page.mouse.click(box.x+box.width/2+8,box.y+box.height/2+8);await page.waitForTimeout(150);
await page.locator('[data-tool="raise"]').click();await page.mouse.click(box.x+box.width/2+8,box.y+box.height/2+8);await page.waitForTimeout(150);
await page.locator("#objects button").filter({hasText:"House"}).click();await page.mouse.click(box.x+box.width/2+35,box.y+box.height/2+20);await page.waitForTimeout(150);
await page.locator("#weather").selectOption("snow");
await page.locator("#lang").click();assert.match(await page.locator('h2[data-i="terrain"]').innerText(),/Территория/);
const [download]=await Promise.all([page.waitForEvent("download"),page.locator("#save").click()]);const exportPath=await download.path();const map=JSON.parse(fs.readFileSync(exportPath,"utf8"));assert.equal(map.version,2);assert.ok(map.tiles.includes("road"));assert.ok(map.heights.some(h=>h>0));assert.ok(map.objects.some(o=>o.kind==="house"));assert.equal(map.environment.weather,"snow");
await page.locator("#undo").click();await page.locator("#redo").click();await page.waitForTimeout(600);
await page.reload();await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("объектов"));
assert.equal(await page.locator("#weather").inputValue(),"snow");await page.locator("#view3").click();
assert.deepEqual(errors,[]);await browser.close();console.log("PASS: 3D render, 2D painting, sculpt, place object, weather, Russian UI, JSON export, undo/redo, autosave/reload; no browser errors.");
})().catch(e=>{console.error(e);process.exit(1)});
