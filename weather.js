(function(root){
"use strict";
class WeatherPreview{
  constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext("2d");this.env={weather:"clear",wind:0};this.animate=true;this.running=false;this.tick=this.tick.bind(this);}
  resize(w,h){this.canvas.width=w;this.canvas.height=h;this.draw(0);}
  set(env,animate){const was=this.env.weather;this.env={...env};this.animate=animate;if(was!==env.weather||!this.running)this.draw(performance.now());if(animate&&!this.running&&["rain","snow"].includes(env.weather)){this.running=true;requestAnimationFrame(this.tick);}}
  tick(time){if(!this.animate||!["rain","snow"].includes(this.env.weather)){this.running=false;this.draw(time);return;}this.draw(time);requestAnimationFrame(this.tick);}
  draw(time){const {canvas:c,ctx}=this,w=c.width,h=c.height;ctx.clearRect(0,0,w,h);if(!w||!h||!["rain","snow"].includes(this.env.weather))return;const snow=this.env.weather==="snow",elapsed=this.animate?time:0;ctx.strokeStyle=snow?"rgba(235,248,250,.68)":"rgba(168,210,233,.56)";ctx.lineWidth=snow?2:1;ctx.beginPath();const count=Math.min(320,Math.max(70,Math.floor(w*h/4400)));for(let i=0;i<count;i++){const x=((i*137.3+elapsed*this.env.wind*(snow?.025:.12))%w+w)%w,y=(i*81.7+elapsed*(snow?.038:.48))%h;const dx=this.env.wind*(snow?3:12);ctx.moveTo(x,y);ctx.lineTo(x+dx,y+(snow?1.8:12));}ctx.stroke();}
}
root.WeatherPreview=WeatherPreview;
})(globalThis);
