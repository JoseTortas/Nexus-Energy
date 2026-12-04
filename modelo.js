"use strict";

const NexusModel = (() => {
  const panels = {
    LR772HVH645M: { w: 645, vmp: 44.46, imp: 14.51, voc: 53.8, isc: 15.21, vocCoeff: -0.002 },
    LR754HVH475M: { w: 475, vmp: 33.16, imp: 14.33 },
    "LP182*210M66QNB660W": { w: 660, vmp: 42.86, imp: 660 / 42.86 }
  };
  const inverters = {
    "HYS9.6LVUSG1": {
      ac: 9.6, pv: 14.4, channels: 2, stringsPerMPPT: 2, minMPPT: 125, maxMPPT: 500,
      maxVoc: 550, maxImp: 32, maxIsc: 40, batteryMin: 40, batteryMax: 60,
      batteryCurrent: 200, supplies: ["120/240"], compatible: ["RES20010K"]
    },
    "S6EH2P(8)K02SVYDL": {
      ac: 8, pv: 12.8, channels: 2, minMPPT: 90, maxMPPT: 435, maxVoc: 500,
      maxImp: 42, maxIsc: 48, batteryMin: 40, batteryMax: 60, batteryCurrent: 190,
      supplies: ["127/220", "120/240"], compatible: ["V5BATTERY", "RES20010K"]
    },
    PV398048TLV: {
      ac: 8, pv: 5, channels: null, minMPPT: 64, maxMPPT: 235,
      supplies: [], compatible: []
    }
  };
  const batteries = {
    V12: { v: 51.2, ah: 230 },
    "LP16-48100": { v: 51.2, ah: 100 },
    RES1005K: { v: 51.2, ah: 100 },
    V5BATTERY: { v: 51.2, ah: 100, minV: 44.8, maxV: 57.6, amps: 100, parallel: 3 },
    RES20010K: { v: 51.2, ah: 200, minV: 44.8, maxV: 57.6, amps: 200, parallel: 15 },
    RES39220K: { v: 51.2, ah: 392, minV: 44.8, amps: 200 }
  };
  const baseLoads = [
    ["Mitsubishi Electric MGPLZ-100VEA", 1, 2790, 13.5, 70],
    ["Proyector Epson BrightLink 1485Fi+", 1, 381, 4, 100],
    ["Paneles LED de techo", 4, 40, 6, 100],
    ["Computadora y monitor Dell", 1, 250, 6, 100],
    ["Amplificador de bocinas Bose", 1, 120, 4, 100],
    ["Laptops en los contactos", 10, 65, 4, 100],
    ["Carga de celulares", 4, 20, 2, 100],
    ["Televisión", 1, 100, 1, 100]
  ];
  const defaults = {
    panel: "LR772HVH645M", inverter: "HYS9.6LVUSG1", battery: "RES20010K",
    month: 11, latitude: 28.63, hsp: 4, pr: 80, series: 8, strings1: 1, strings2: 1, coldVoc: null, minTemp: -10, supply: "120/240",
    batteries: 1, dod: 80, eta: 90, backup: 1.741, backupHours: 3,
    tariff: 3.5, days: 200, capture: 75, mount: 3690.88, protection: 8500, cable: 6000, extra: 18000
  };
  const n = value => Number(value.toFixed(2)).toLocaleString("es-MX");
  function calculate(c) {
    const checks = [];
    function check(status, text) { checks.push({ status, text }); }
    function compare(ok, message) { check(ok ? "ok" : "bad", message); }

    const panel = panels[c.panel], inverter = inverters[c.inverter], battery = batteries[c.battery];
    const loads = c.loads.map(([name, quantity, w, hours, factor]) => ({
      name, quantity, w, hours, factor, kw: quantity * w / 1000,
      kwh: quantity * w * hours * factor / 100000
    }));
    const daily = loads.reduce((sum, row) => sum + row.kwh, 0);
    const peak = loads.filter(row => row.hours * row.factor > 0).reduce((sum, row) => sum + row.kw, 0);
    const count = c.series * (c.strings1 + c.strings2);
    const kwp = count * panel.w / 1000;
    const yieldPerPanel = panel.w / 1000 * c.hsp * c.pr / 100;
    const minimumPanels = Math.ceil(daily / yieldPerPanel);
    const generation = count * yieldPerPanel;
    const vmp = c.series * panel.vmp;
    const voc = panel.voc == null ? null : c.series * panel.voc;
    const moduleVoc = c.coldVoc ?? (panel.vocCoeff == null ? null : panel.voc * (1 + panel.vocCoeff * (c.minTemp - 25)));
    const coldVoc = moduleVoc == null ? null : c.series * moduleVoc;
    const imp = [c.strings1 * panel.imp, c.strings2 * panel.imp];
    const isc = panel.isc == null ? null : [c.strings1 * panel.isc, c.strings2 * panel.isc];
    const ah = c.batteries * battery.ah;
    const nominal = battery.v * ah / 1000;
    const usable = nominal * c.dod * c.eta / 10000;
    const minimumBatteries = Math.ceil(c.backup * c.backupHours * 10000 / (battery.v * battery.ah / 1000 * c.dod * c.eta));
    const current = battery.minV ? c.backup * 1000 / (battery.minV * c.eta / 100) : null;

    compare(kwp <= inverter.pv, `Potencia FV: ${n(kwp)} / ${n(inverter.pv)} kWp de límite de diseño.`);
    compare(vmp >= inverter.minMPPT && vmp <= inverter.maxMPPT, `Vmp por cadena: ${n(vmp)} V frente a ${inverter.minMPPT}–${inverter.maxMPPT} V del MPPT. Valores nominales.`);
    if (inverter.channels == null) check("pending", "Confirma el número de MPPT independientes en la ficha del inversor.");
    if (inverter.stringsPerMPPT) compare([c.strings1, c.strings2].every(value => value <= inverter.stringsPerMPPT),
      `Máximo de ${inverter.stringsPerMPPT} cadenas por MPPT según ficha.`);
    if (inverter.maxVoc == null) check("pending", "Falta el límite absoluto de entrada FV para validar el Voc.");
    else if (voc != null && voc >= inverter.maxVoc) compare(false, `Voc nominal ${n(voc)} V supera o alcanza el límite de ${inverter.maxVoc} V.`);
    else if (coldVoc == null) check("pending", `Voc nominal ${voc == null ? "sin dato" : n(voc) + " V"}. Introduce el Voc del módulo corregido por frío para compararlo con ${inverter.maxVoc} V.`);
    else if (panel.voc && moduleVoc < panel.voc) compare(false, "El Voc corregido en frío ingresado es menor al Voc nominal del módulo.");
    else compare(coldVoc < inverter.maxVoc, `Voc en frío por cadena: ${n(coldVoc)} / ${inverter.maxVoc} V.`);
    if (inverter.maxImp) compare(imp.every(i => i <= inverter.maxImp), `Corriente de operación: ${imp.map(n).join(" / ")} A por MPPT. Máximo ${inverter.maxImp} A por entrada.`);
    else check("pending", "Falta confirmar la corriente de entrada permitida por MPPT.");
    if (isc && inverter.maxIsc) compare(isc.every(i => i <= inverter.maxIsc), `Cortocircuito nominal: ${isc.map(n).join(" / ")} A por MPPT. Límite ${inverter.maxIsc} A por entrada.`);
    else check("pending", "Faltan datos de cortocircuito para validar la corriente máxima.");
    check(Math.max(peak, c.backup) > inverter.ac ? "bad" : "pending", `Revisión inicial: demanda ${n(peak)} kW y respaldo ${n(c.backup)} kW frente a ${inverter.ac} kVA nominales. Confirma demanda en kVA, cargas por fase y picos de arranque.`);
    if (c.supply === "unknown" || !inverter.supplies.length) check("pending", "Confirma tensión, fases y neutro del tablero.");
    else compare(inverter.supplies.includes(c.supply), `Tablero: ${c.supply} V CA. Tensión documentada del inversor: ${inverter.supplies.join(" o ")} V CA.`);
    if (inverter.compatible.includes(c.battery)) check("ok", "Syscom lista la batería como compatible con este inversor.");
    else check("pending", "Verifica la compatibilidad del BMS para esta combinación.");
    if ([battery.minV, battery.maxV, inverter.batteryMin, inverter.batteryMax].every(Number.isFinite)) {
      compare(battery.minV >= inverter.batteryMin && battery.maxV <= inverter.batteryMax,
        `Banco ${battery.minV}–${battery.maxV} V frente a ${inverter.batteryMin}–${inverter.batteryMax} V del inversor.`);
    } else check("pending", "Confirma el rango completo de operación del banco y el inversor.");
    if (current != null && battery.amps && inverter.batteryCurrent) {
      const available = Math.min(c.batteries * battery.amps, inverter.batteryCurrent);
      compare(current <= available, `Descarga estimada para respaldo: ${n(current)} / ${available} A continuos disponibles.`);
    } else check("pending", "Completa los límites de corriente de descarga del inversor y del banco.");
    if (!battery.parallel || c.batteries > battery.parallel) check("pending", "Confirma el máximo de baterías en paralelo y las barras colectoras requeridas.");
    compare(usable >= c.backup * c.backupHours, `Energía utilizable ${n(usable)} kWh frente a ${n(c.backup * c.backupHours)} kWh para el respaldo solicitado.`);
    const installation = [["Montaje · kits de 4 módulos", Math.ceil(count / 4), c.mount], ["Protecciones", 1, c.protection], ["Cableado", 1, c.cable], ["Mano de obra", 1, c.extra]];
    const installationTotal = installation.reduce((sum, [,qty,price]) => sum + qty * price, 0);
    const subtotals = c.prices.map((price, i) => price == null ? null : price * [count, 1, c.batteries][i]);
    const equipmentSubtotal = c.prices.every(price => price != null) ? subtotals.reduce((sum, price) => sum + price, 0) : null;
    const capex = equipmentSubtotal == null ? null : equipmentSubtotal + installationTotal;
    const monthly = NexusSun.hsp.map((hours, index) => {
      const resource = index === c.month ? c.hsp : hours;
      const dailyGeneration = kwp * resource * c.pr / 100;
      return { resource, dailyGeneration, avoided: Math.min(daily, dailyGeneration) * c.capture / 100 * c.days * NexusSun.days[index] / 365 };
    });
    const avoided = monthly.reduce((sum, period) => sum + period.avoided, 0);
    const savings = c.tariff == null ? null : avoided * c.tariff;
    const payback = capex != null && savings > 0 ? capex / savings : null;

    return { loads, daily, peak, count, kwp, minimumPanels, generation, vmp, voc, coldVoc,
      imp, isc, ah, nominal, usable, minimumBatteries, autonomy: usable / c.backup, checks,
      subtotals, equipmentSubtotal, installation, installationTotal, capex, monthly, avoided, savings, payback };
  }
  return { panels, inverters, batteries, baseLoads, defaults, calculate };
})();

