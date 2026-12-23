const {chromium}=require('playwright'), fs=require('fs'),path=require('path');
(async()=>{
fs.mkdirSync('screenshots',{recursive:true});
const b=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:1});
await p.goto('file://'+path.resolve('index.html'));
await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('objects'));
await p.locator('#lang').click();await p.waitForTimeout(700);
for(const name of ['3D','2D','night']){
if(name==='2D')await p.locator('#view2').click();
if(name==='night'){await p.locator('#view3').click();await p.locator('#hour').evaluate(el=>{el.value=22;el.dispatchEvent(new Event('change',{bubbles:true}));});await p.locator('#weather').selectOption('snow');}
await p.waitForTimeout(500);
const shot=await p.screenshot({path:'screenshots/Ledogorsk-'+name+'.jpg',type:'jpeg',quality:80});
const base64=shot.toString('base64');for(let i=0;i<base64.length;i+=4000)console.log('SCREENSHOT_'+name+'_'+String(i/4000).padStart(3,'0')+':'+base64.slice(i,i+4000));
}
await b.close();
})().catch(e=>{console.error(e);process.exit(1)});