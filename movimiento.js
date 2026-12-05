"use strict";

const sunCanvas = $("sun-canvas");
const ctx = sunCanvas.getContext("2d", {alpha:false});
const hourControl = $("solar-hour");
const timeField = $("solar-time");
const mobileScene = matchMedia("(pointer: coarse), (max-width: 760px)");
let paintRequest = 0;
function queueScene() {
  if (!paintRequest) paintRequest = requestAnimationFrame(() => {
    paintRequest = 0;
    if (!playing) drawSun();
  });
}
let sceneVisible = true;
let frame = 0;
let playing = false;
let lastTick = 0;
let clock = +hourControl.value;

// Horizontal camera, in metres. East, north and height share one world space.
const cameraAngle = $("camera-angle");
let yaw = Number(cameraAngle.value)*Math.PI/180;
const cameraHeight = 1.64;
function cameraXY(x,y) {
  return [-x*Math.cos(yaw)+y*Math.sin(yaw), -x*Math.sin(yaw)-y*Math.cos(yaw)];
}
function project(x,y,z=0) {
  const [side,forward] = cameraXY(x,y);
  const scale = 660 / (7.3 + forward);
  return [450+side*scale,282+(cameraHeight-z)*scale];
}
// Clip long ground shadows at the near plane before perspective division.
function visibleGround(points) {
  const result=[];
  for (let i=0;i<points.length;i++) {
    const a=points[i], b=points[(i+1)%points.length];
    const da=7.3+cameraXY(...a)[1], db=7.3+cameraXY(...b)[1];
    if (da>=.5) result.push(a);
    if ((da>=.5)!==(db>=.5)) {
      const t=(.5-da)/(db-da);
      result.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
    }
  }
  return result.map(v=>project(...v));
}
cameraAngle.addEventListener("input",()=>{yaw=Number(cameraAngle.value)*Math.PI/180;queueScene();});
function shape(points, fill, stroke) {
  ctx.beginPath();
  points.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
}
// The sky uses elevation above the horizon; ground depth belongs only to the roof.
function sunPoint(pos) {
  const [side,forward] = cameraXY(pos.east,pos.north);
  return [450 + 450*Math.atan2(side,forward)/(Math.PI/2), 282 - 235 * pos.up];
}
function ridgeHeight(x, layer) {
  const angle = (x-450)*Math.PI/900;
  return 260 + layer*12 + 9*Math.sin(4*angle + layer) + 5*Math.cos(9*angle);
}
function directSun(sun) {
  if (sun.up <= 0) return 0;
  const x = 450 + 450*Math.atan2(-sun.east,-sun.north)/(Math.PI/2);
  const y = 282 - 235*sun.up;
  const skyline = Math.min(282, ridgeHeight(x,0), ridgeHeight(x,1));
  // A partially visible disk gradually produces a defined shadow.
  return ramp(-10,10,skyline-y) * ramp(0,4,sun.altitude);
}
function ramp(low, high, value) {
  const t = Math.min(1, Math.max(0, (value-low)/(high-low)));
  return t*t*(3-2*t);
}
function drawModule(panel, sun, beam, ambient) {
  const [x,y,z] = panel[0];
  const surface = (u,v) => project(x + 3.1*u, y + 1.1*v, z + .55*v);
  const metal = Math.round(64 + 104*ambient);
  const trim = "rgb(" + metal + "," + (metal+13) + "," + (metal+28) + ")";
  const eyeX = 7.3*Math.sin(yaw), eyeY = 7.3*Math.cos(yaw);
  const thickness = .085;
  const topVisible = cameraHeight > z + .5*(eyeY-y);
  const undersideVisible = cameraHeight < z + .5*(eyeY-y) - thickness;
  const top = panel.map(v => project(...v));
  const bottom = panel.map(([px,py,pz]) => project(px,py,pz-thickness));
  // Each post ends flush with the backsheet. Its camera-facing sides are opaque.
  function posts() {
    const feet = panel.map(([px,py]) => [
      px + (px === x ? .08 : -.08), py + (py === y ? .08 : -.08)
    ]).sort((a,b) => cameraXY(...b)[1]-cameraXY(...a)[1]);
    for (const [px,py] of feet) {
      const corners = [[px-.035,py-.035],[px+.035,py-.035],[px+.035,py+.035],[px-.035,py+.035]];
      const base = corners.map(([cx,cy])=>project(cx,cy));
      const cap = corners.map(([cx,cy])=>project(cx,cy,z+.5*(cy-y)-thickness));
      for (const face of [eyeX>px ? 1 : 3, eyeY>py ? 2 : 0]) {
        const next=(face+1)%4;
        shape([base[face],base[next],cap[next],cap[face]], face%2 ? "#53677b" : trim);
      }
    }
  }
  if (undersideVisible) shape(bottom,"#283849",null);
  posts();
  const visibleEdges = [eyeY<y, eyeX>x+3.1, eyeY>y+1.1, eyeX<x];
  visibleEdges.forEach((visible,a) => {
    if (!visible) return;
    const b=(a+1)%4;
    shape([top[a],top[b],bottom[b],bottom[a]],a%2 ? "#425870" : trim);
  });
  if (!topVisible) return;
  shape(top,"#102535",trim);
  const glass = ctx.createLinearGradient(top[1][0],top[1][1],top[3][0],top[3][1]);
  glass.addColorStop(0,"#091b30");
  const sheen = .5 + .26 * sun.east;
  glass.addColorStop(sheen,"rgb(22,"+Math.round(41+36*ambient+17*beam)+","+Math.round(65+54*ambient)+")");
  glass.addColorStop(1,"#122e4c");
  let cells = cellPaths.get(panel);
  if (!cells || cells.yaw !== yaw) {
    const path = new Path2D();
    for (let row=0; row<4; row++) {
      for (let col=0; col<12; col++) {
        const left=.013+col*.0815, right=left+.077;
        const back=.043+row*.235, front=back+.215;
        path.moveTo(...surface(left,back));
        path.lineTo(...surface(right,back));
        path.lineTo(...surface(right,front));
        path.lineTo(...surface(left,front));
        path.closePath();
      }
    }
    cells = {yaw,path};
    cellPaths.set(panel,cells);
  }
  ctx.fillStyle = glass;
  ctx.fill(cells.path);
  ctx.lineWidth=.7;
  shape([surface(.5,0),surface(.5,1)],null,trim);
  ctx.lineWidth=1;
}
const panels = [-1.35,.72].map(y => [[-1.9,y,.36],[1.2,y,.36],[1.2,y+1.1,.91],[-1.9,y+1.1,.91]]);
const cellPaths = new Map();
let solarSamples;
let cachedOrbit;
function orbitPath(month,latitude) {
  if (cachedOrbit && cachedOrbit.month === month && cachedOrbit.latitude === latitude && cachedOrbit.yaw === yaw) return cachedOrbit.path;
  const path = new Path2D();
  let pen = false;
  if (!solarSamples || solarSamples.month !== month || solarSamples.latitude !== latitude) {
    const points = Array.from({length:241}, (_,i) => NexusSun.position(month,latitude,i/10));
    solarSamples = {month,latitude,points};
  }
  for (const point of solarSamples.points) {
    const [pathX,pathY] = sunPoint(point);
    if(Math.abs(pathX-450)>450 || point.up <= 0 || pathY >= Math.min(282,ridgeHeight(pathX+yaw*900/Math.PI,0),ridgeHeight(pathX+yaw*900/Math.PI,1))) { pen=false; continue; }

    if(pen) path.lineTo(pathX,pathY); else path.moveTo(pathX,pathY);
    pen=true;
  }
  cachedOrbit = {month,latitude,yaw,path};
  return path;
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
  const haze = ctx.createLinearGradient(0,207,0,282);
  haze.addColorStop(0,"rgba(189,208,227,0)");
  haze.addColorStop(1,"rgba(189,208,227," + (.14*twilight) + ")");
  ctx.fillStyle=haze; ctx.fillRect(0,207,900,75);
  // Distant ridges provide a fixed horizon for the seasonal path.
  for (let layer = 0; layer < 2; layer++) {
    const ridge = [[0,284]];
    for (let x = 0; x <= 900; x += 5) {
      ridge.push([x, ridgeHeight(x+yaw*900/Math.PI,layer)]);
    }
    ridge.push([900,284]);
    shape(ridge, layer ? tone([12,25,40],[49,58,78],[49,74,96]) : tone([17,34,54],[87,82,104],[88,116,139]));
  }
  const roof = ctx.createLinearGradient(0,282,0,520);
  roof.addColorStop(0,tone([16,25,40],[92,84,86],[96,123,137]));
  roof.addColorStop(.35,tone([12,22,34],[55,58,68],[52,77,94]));
  roof.addColorStop(1,tone([8,15,27],[28,36,49],[25,43,62]));
  ctx.fillStyle = roof;
  ctx.fillRect(0,282,900,238);
  ctx.lineWidth = 1;
  ctx.save();
  ctx.beginPath(); ctx.rect(0,282,900,238); ctx.clip();
  for(let x=-12;x<=12;x++) shape(visibleGround([[x,-18],[x,6]]),null,"#8cb8d52e");
  for(let y=-18;y<=6;y++) shape(visibleGround([[-12,y],[12,y]]),null,"#8cb8d52e");
  ctx.beginPath();
  ctx.restore();
  ctx.setLineDash([4,7]);
  ctx.strokeStyle = "#ffdf9e";
  ctx.stroke(orbitPath(month,latitude));
  ctx.setLineDash([]);
  const beam = directSun(sun);
  if (beam > 0) {
    ctx.save(); ctx.beginPath(); ctx.rect(0,282,900,238); ctx.clip();
    const groundHit = ([x,y,z]) => [x-z*sun.east/sun.up, y-z*sun.north/sun.up];
    const opacity = beam * (.15 + .44*ramp(6,22,sun.altitude));
    ctx.strokeStyle = "rgba(5,14,24," + opacity + ")";
    ctx.lineWidth = 1.8;
    ctx.lineCap = "round";
    const softness = .65 + 1.8*(1-ramp(3,22,sun.altitude));
    for (const panel of panels) {
      if (!mobileScene.matches) ctx.filter = "blur(" + softness + "px)";
      shape(visibleGround(panel.map(groundHit)), "rgba(5,14,24," + opacity + ")");
      for (const corner of panel) {
        const [x,y,z] = corner;
        const foot = [x + (x===panel[0][0] ? .08 : -.08), y + (y===panel[0][1] ? .08 : -.08)];
        const tip = groundHit([...foot,z-.085+.5*(foot[1]-y)]);
        if (!mobileScene.matches) ctx.filter = "blur(.6px)";
        shape(visibleGround([foot,tip]),null,ctx.strokeStyle);
        const [cx,cy] = project(...foot);
        ctx.beginPath(); ctx.ellipse(cx,cy,4,1.7,0,0,2*Math.PI);
        ctx.fillStyle = "rgba(4,12,21," + .32*beam + ")"; ctx.fill();
      }
    }
    ctx.restore();
  }
  panels.sort((a,b) => cameraXY(...b[0])[1]-cameraXY(...a[0])[1]);
  for (const panel of panels) drawModule(panel, sun, beam, twilight);
  ctx.font="700 18px Segoe UI";
  ctx.fillStyle="#e3f3ff";
  ctx.font="600 13px Segoe UI";
  ctx.fillStyle="#c5d9e7";
  const bearing = (Number(cameraAngle.value)+180)%360;
  const cardinal = ["N","NE","E","SE","S","SO","O","NO"][Math.round(bearing/45)%8];
  ctx.fillText("VISTA · " + cardinal,24,32);
  $("orbit-value").textContent = cameraAngle.value + "°";
  if (document.activeElement !== timeField) timeField.value = NexusSun.hoursLabel(hour);
  $("sun-readout").textContent=daylight
    ? "Elevación " + num(sun.altitude,1) + "° · Azimut " + num(sun.azimuth,1) + "° desde el norte"
    : "Sol bajo el horizonte · Sin sombra directa";
}
function tick(time) {
  if (!playing || !sceneVisible) return;
  if (mobileScene.matches && lastTick && time-lastTick < 32) {
    frame=requestAnimationFrame(tick);
    return;
  }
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
timeField.addEventListener("focus", () => {
  stopSun();
  timeField.select();
});
timeField.addEventListener("keydown", event => {
  if (event.key === "Escape") timeField.value = NexusSun.hoursLabel(+hourControl.value);
  if (event.key === "Enter" || event.key === "Escape") {
    event.preventDefault();
    timeField.blur();
  }
});
timeField.addEventListener("blur", () => {
  const parts = /^(\d{1,2}):?([0-5]\d)$/.exec(timeField.value.trim());
  if (parts && Number(parts[1]) < 24) {
    hourControl.value = Number(parts[1]) + Number(parts[2])/60;
    hourControl.dispatchEvent(new Event("input", {bubbles:true}));
    hourControl.dispatchEvent(new Event("change", {bubbles:true}));
  }
  timeField.value = NexusSun.hoursLabel(+hourControl.value);
});
hourControl.addEventListener("input",()=>{stopSun();queueScene();});
$("reset").addEventListener("click",()=>{stopSun();hourControl.value=9;cameraAngle.value=20;yaw=Math.PI/9;drawSun();});
for(const id of ["month","latitude"]) $(id).addEventListener("input",queueScene);
document.addEventListener("visibilitychange",()=>{if(document.hidden) stopSun();});

function resizeScene(cssWidth) {
  if (!cssWidth) return;
  const width = mobileScene.matches ? Math.min(900, Math.round(cssWidth * Math.min(devicePixelRatio,1.5))) : 900;
  const height = Math.max(1,Math.round(width*520/900));
  if (sunCanvas.width !== width || sunCanvas.height !== height) {
    sunCanvas.width = width;
    sunCanvas.height = height;
  }
  ctx.setTransform(width/900,0,0,height/520,0,0);
  queueScene();
}
sunCanvas.style.aspectRatio = "900 / 520";
new ResizeObserver(([entry]) => resizeScene(entry.contentRect.width)).observe(sunCanvas);
mobileScene.addEventListener("change", () => resizeScene(sunCanvas.getBoundingClientRect().width));
if ("IntersectionObserver" in window) {
  new IntersectionObserver(([entry]) => {
    sceneVisible = entry.isIntersecting;
    if (!playing) return;
    cancelAnimationFrame(frame);
    lastTick=0;
    if (sceneVisible) frame=requestAnimationFrame(tick);
  }).observe(sunCanvas);
}
resizeScene(sunCanvas.getBoundingClientRect().width);
let scrub = null;
sunCanvas.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0) return;
  scrub = {id:event.pointerId, x:event.clientX, y:event.clientY, angle:+cameraAngle.value, active:false};
  sunCanvas.setPointerCapture(event.pointerId);
});
sunCanvas.addEventListener("pointermove", event => {
  if (!scrub || event.pointerId !== scrub.id) return;
  const dx = event.clientX - scrub.x;
  if (!scrub.active) {
    if (Math.abs(dx) < 4 || Math.abs(dx) < Math.abs(event.clientY - scrub.y)) return;
    scrub.active = true;
    sunCanvas.classList.add("scrubbing");
  }
  const degrees = scrub.angle + dx * 360 / sunCanvas.getBoundingClientRect().width;
  cameraAngle.value = ((Math.round(degrees) % 360) + 360) % 360;
  cameraAngle.dispatchEvent(new Event("input", {bubbles:true}));
});
function finishScrub(event) {
  if (!scrub || event.pointerId !== scrub.id) return;
  scrub = null;
  sunCanvas.classList.remove("scrubbing");
}
sunCanvas.addEventListener("lostpointercapture",finishScrub);
sunCanvas.addEventListener("pointerup",finishScrub);
sunCanvas.addEventListener("pointercancel",finishScrub);
