"use strict";

const NexusSun = (() => {
  const months = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
  const hsp = [4.1, 4.8, 5.6, 6.2, 6.6, 6.4, 5.8, 5.6, 5.4, 5.1, 4.5, 4.0];
  const days = [31,28,31,30,31,30,31,31,30,31,30,31];
  const rad = Math.PI / 180;
  function position(month, latitude, hour) {
    const day = days.slice(0, month).reduce((a,b) => a+b,0) + 15;
    const d = 23.44 * rad * Math.sin(2 * Math.PI * (day - 81) / 365);
    const l = latitude * rad;
    const h = (hour - 12) * 15 * rad;
    const east = -Math.cos(d) * Math.sin(h);
    const north = Math.cos(l) * Math.sin(d) - Math.sin(l) * Math.cos(d) * Math.cos(h);
    const up = Math.sin(l) * Math.sin(d) + Math.cos(l) * Math.cos(d) * Math.cos(h);
    return { east, north, up, altitude: Math.asin(Math.max(-1,Math.min(1,up))) / rad,
      azimuth: (Math.atan2(east,north) / rad + 360) % 360 };
  }
  function hoursLabel(value) {
    const minutes = Math.round(value * 60);
    return String(Math.floor(minutes / 60)).padStart(2,"0") + ":" + String(minutes % 60).padStart(2,"0");
  }
  return { months, hsp, days, position, hoursLabel };
})();
