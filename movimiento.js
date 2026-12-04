"use strict";

const sunCanvas = $("sun-canvas");
const ctx = sunCanvas.getContext("2d");
const hourControl = $("solar-hour");
let frame = 0;
let playing = false;
let lastTick = 0;
let clock = +hourControl.value;

function project(x, y, z = 0) { return [438 - x * 72 + y * 15, 404 + x * 8 + y * 49 - z * 42]; }
function shape(points, fill, stroke) {
  ctx.beginPath();
  points.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
}
// The sky uses elevation above the horizon; ground depth belongs only to the roof.
function sunPoint(pos) {
  const horizontal = (-72 * pos.east + 15 * pos.north) / Math.hypot(72, 15);
  return [450 + 405 * horizontal, 282 - 235 * pos.up];
}
function ridgeHeight(x, layer) {
  return 260 + layer*12 + 9*Math.sin(x/72 + layer) + 5*Math.cos(x/29);
}
function directSun(sun) {
  if (sun.up <= 0) return 0;
  const [x,y] = sunPoint(sun);
  const skyline = Math.min(282, ridgeHeight(x,0), ridgeHeight(x,1));
  // A partially visible disk gradually produces a defined shadow.
  return ramp(-10,10,skyline-y) * ramp(0,4,sun.altitude);
}
function ramp(low, high, value) {
  const t = Math.min(1, Math.max(0, (value-low)/(high-low)));
  return t*t*(3-2*t);
}
function drawSun() {
  const latitude = $("latitude").valueAsNumber;
  if (!Number.isFinite(latitude) || !$("latitude").validity.valid) return;
  const month = +$("month").value;
  const hour = playing ? clock : +hourControl.value;
  const sun = NexusSun.position(month, latitude, hour);
  const daylight = sun.up > 0;
  const twilight = ramp(-12, 3, sun.altitude);
  const midday = ramp(0, 32, sun.altitude);
  const tone = (night, dawn, noon) => {
    const channels = night.map((v,i) => {
      const warm = v + (dawn[i] - v) * twilight;
      return Math.round(warm + (noon[i] - warm) * midday);
    });
    return "rgb(" + channels.join(",") + ")";
  };
  const sky = ctx.createLinearGradient(0,0,0,284);
  sky.addColorStop(0, tone([4,10,26],[24,42,78],[18,68,112]));
  sky.addColorStop(.68, tone([12,25,47],[108,104,149],[78,153,195]));
  sky.addColorStop(1, tone([19,34,54],[246,166,126],[168,213,227]));
  ctx.fillStyle = sky;
  ctx.fillRect(0,0,900,520);
  const [sx,sy] = sunPoint(sun);
  ctx.save();
  ctx.globalAlpha = ramp(-8,3,sun.altitude);
  const glow = ctx.createRadialGradient(sx,sy,0,sx,sy,68);
  glow.addColorStop(0,"#fff1c7"); glow.addColorStop(.24,"#ffd69888"); glow.addColorStop(1,"#ffc08800");
  ctx.fillStyle=glow; ctx.fillRect(sx-68,sy-68,136,136);
  ctx.beginPath(); ctx.arc(sx,sy,10,0,2*Math.PI); ctx.fillStyle="#fff5d6"; ctx.fill();
  ctx.restore();
  // Distant ridges provide a fixed horizon for the seasonal path.
  for (let layer = 0; layer < 2; layer++) {
    const ridge = [[0,284]];
    for (let x = 0; x <= 900; x += 5) {
      ridge.push([x, ridgeHeight(x,layer)]);
    }
    ridge.push([900,284]);
    shape(ridge, layer ? tone([12,25,40],[49,58,78],[49,74,96]) : tone([17,34,54],[87,82,104],[88,116,139]));
  }
  ctx.fillStyle = tone([10,21,34],[39,48,58],[38,64,81]);
  ctx.fillRect(0,282,900,238);
  ctx.lineWidth = 1;
  ctx.save();
  ctx.beginPath(); ctx.rect(0,282,900,238); ctx.clip();
  for(let x=-9;x<=8;x++) shape([project(x,-6),project(x,6)],null,"#52749365");
  for(let y=-6;y<=6;y++) shape([project(-9,y),project(8,y)],null,"#52749365");
  ctx.beginPath();
  ctx.restore();
  let pen = false;
  for(let h=0;h<=24;h+=.1) {
    const point = NexusSun.position(month,latitude,h);
    const [pathX,pathY] = sunPoint(point);
    if(point.up <= 0 || pathY >= Math.min(282,ridgeHeight(pathX,0),ridgeHeight(pathX,1))) { pen=false; continue; }
    const [x,y] = sunPoint(point);
    if(pen) ctx.lineTo(x,y); else ctx.moveTo(x,y);
    pen=true;
  }
  ctx.setLineDash([4,7]);
  ctx.strokeStyle = "#ffdf9e";
  ctx.stroke();
  ctx.setLineDash([]);
  const panels = [-1.35,.72].map(y => [[-1.9,y,.36],[1.2,y,.36],[1.2,y+1.1,.91],[-1.9,y+1.1,.91]]);
  const beam = directSun(sun);
  if (beam > 0) {
    ctx.save(); ctx.beginPath(); ctx.rect(0,282,900,238); ctx.clip();
    const groundHit = ([x,y,z]) => project(x-z*sun.east/sun.up, y-z*sun.north/sun.up);
    const opacity = beam * (.15 + .44*ramp(6,22,sun.altitude));
    ctx.strokeStyle = "rgba(5,14,24," + opacity + ")";
    ctx.lineWidth = 1.8;
    ctx.lineCap = "round";
    ctx.filter = "blur(" + (0.7 + 2*(1-ramp(3,22,sun.altitude))) + "px)";
    for (const panel of panels) {
      shape(panel.map(groundHit), "rgba(5,14,24," + opacity + ")");
      for (const corner of panel) {
        const foot = project(corner[0],corner[1]);
        const tip = groundHit(corner);
        ctx.beginPath(); ctx.moveTo(...foot); ctx.lineTo(...tip); ctx.stroke();
      }
    }
    ctx.restore();
  }
  for(const panel of panels) {
    for(const [x,y,z] of panel) shape([project(x,y,0),project(x,y,z)],null,"#a1bad4");
    shape(panel.map(p=>project(...p)), tone([15,31,49],[25,40,58],[20,48 + Math.round(24*beam*ramp(0,.5,sun.up-.5*sun.north)),86]), "#94cfff");
    const [x,y] = panel[0];
    for(let col=1; col<8; col++) {
      const cx=x+3.1*col/8;
      shape([project(cx,y,.36),project(cx,y+1.1,.91)],null,"#578db5");
    }
    for(let row=1; row<3; row++) {
      const cy=y+1.1*row/3, z=.36+.55*row/3;
      shape([project(x,cy,z),project(x+3.1,cy,z)],null,"#578db5");
    }
  }
  ctx.font="700 18px Segoe UI";
  ctx.fillStyle="#e3f3ff";
  ctx.font="600 13px Segoe UI";
  ctx.fillStyle="#c5d9e7";
  ctx.fillText("VISTA HACIA EL SUR",24,32);
  $("solar-time").textContent=NexusSun.hoursLabel(hour);
  $("sun-readout").textContent=daylight
    ? "Elevación " + num(sun.altitude,1) + "° · Azimut " + num(sun.azimuth,1) + "° desde el norte"
    : "Sol bajo el horizonte · Sin sombra directa";
}
function tick(time) {
  if(!playing) return;
  if(lastTick) clock=(clock+Math.min(time-lastTick,90)*.00065)%24;
  lastTick=time;
  hourControl.value=clock;
  drawSun();
  frame=requestAnimationFrame(tick);
}
function stopSun() {
  playing=false; cancelAnimationFrame(frame);
  $("solar-play").setAttribute("aria-pressed","false");
  $("solar-play").textContent="Reproducir día";
}
$("solar-play").addEventListener("click",()=>{
  if(playing) { stopSun(); return; }
  playing=true; clock=+hourControl.value; lastTick=0;
  $("solar-play").setAttribute("aria-pressed","true"); $("solar-play").textContent="Pausar";
  frame=requestAnimationFrame(tick);
});
hourControl.addEventListener("input",()=>{stopSun();drawSun();});
$("reset").addEventListener("click",()=>{stopSun();hourControl.value=9;drawSun();});
for(const id of ["month","latitude"]) $(id).addEventListener("input",drawSun);
document.addEventListener("visibilitychange",()=>{if(document.hidden) stopSun();});

drawSun();
