(function(root){
"use strict";
class WeatherPreview{
  constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext("2d");this.env={weather:"clear",wind:0};this.animate=true;this.running=false;this.tick=this.tick.bind(this);}
  resize(w,h){this.canvas.width=w;this.canvas.height=h;this.draw(0);}
  set(env,animate){const was=this.env.weather;this.env={...env};this.animate=animate;if(was!==env.weather||!this.running)this.draw(performance.now());if(animate&&!this.running&&["rain","snow"].includes(env.weather)){this.running=true;requestAnimationFrame(this.tick);}}
  tick(time){if(!this.animate||!["rain","snow"].includes(this.env.weather)){this.running=false;this.draw(time);return;}this.draw(time);requestAnimationFrame(this.tick);}
  draw(time){const {canvas:c,ctx}=this,w=c.width,h=c.height;ctx.clearRect(0,0,w,h);if(!w||!h||!["rain","snow"].includes(this.env.weather))return;const snow=this.env.weather==="snow",elapsed=this.animate?time:0;ctx.strokeStyle=snow?"rgba(235,248,250,.68)":"rgba(168,210,233,.56)";ctx.lineWidth=snow?2:1;ctx.beginPath();const count=Math.min(320,Math.max(70,Math.floor(w*h/4400)));
    const hash=(i,k)=>{let v=Math.imul(i+1,1664525)^Math.imul(k+7,1013904223);v=Math.imul(v^(v>>>16),2246822519);return ((v^(v>>>13))>>>0)/4294967296;};
    for(let i=0;i<count;i++){const speed=(snow?.022:.32)*(0.6+hash(i,2)*1.4),sway=snow?Math.sin(elapsed*.001+hash(i,3)*6.28)*12:0;
      const x=((hash(i,0)*w+elapsed*this.env.wind*(snow?.021:.11)+sway)%w+w)%w,y=(hash(i,1)*h+elapsed*speed)%h,dx=this.env.wind*(snow?3:12);
      ctx.moveTo(x,y);ctx.lineTo(x+dx,y+(snow?1+hash(i,4)*2:9+hash(i,4)*9));}ctx.stroke();}
}
root.WeatherPreview=WeatherPreview;
})(globalThis);
