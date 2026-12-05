"use strict";

const $ = id => document.getElementById(id);
const model = NexusModel;
const catalog = NexusCatalog;
const productByModel = new Map(catalog.map(product => [product.modelo, product]));
const numberFormats = new Map();
function num(value, digits = 2) {
  if (value == null) return "Por confirmar";
  if (!numberFormats.has(digits)) {
    numberFormats.set(digits, new Intl.NumberFormat("es-MX", {maximumFractionDigits:digits}));
  }
  return numberFormats.get(digits).format(value);
}
const pesoFormat = new Intl.NumberFormat("es-MX", {style:"currency", currency:"MXN"});
const money = value => value == null ? "Por cotizar" : pesoFormat.format(value);
const esc = value => String(value ?? "").replace(/[&<>"']/g, char =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const equipment = ["panel", "inverter", "battery"];
const optional = new Set(["tariff", "coldVoc"]);
const quote = new Map();
const fmt = (value, units) => value == null ? "Por confirmar" : num(value) + " " + units;
const sourceURL = "https://files.support.epson.com/docid/cpd5/cpd58409/source/specifications/reference/bl1485fi_1480fi/spex_electrical_bl1485fi_1480fi.html";
const hoymilesPDF = "https://ftp3.syscom.mx/usuarios/ftp/2023/08/23/a28bb/HYS-LV-USG1-Series_Datasheet_EN_V1.0.pdf";
const mitsubishiPDF = "https://www.mitsubishielectric.es/aire-acondicionado/wp-content/uploads/2019/03/Especificaciones-tecnicas-Cassettes-PLA.pdf";
const stockStatus = item => item.disponibilidad || "Por confirmar";
const stockText = item => stockStatus(item) + (item.existencia == null ? "" : " · " + item.existencia + " piezas reportadas");

const categoriesByInput = {
  panel: ["Panel"],
  inverter: ["Inversor híbrido", "Inversor aislado", "Inversor de red", "Microinversor", "Inversor y baterías"],
  battery: ["Batería"]
};
function limitation(id, item) {
  if (id === "panel") return "Falta integrar Vmp e Imp para dimensionar las cadenas.";
  if (id === "battery") {
    if (item.especificaciones.includes("AGM")) return "El banco de 12 V requiere conexiones en serie. El simulador configura módulos en paralelo.";
    if (item.especificaciones.includes("alta tensión")) return "Requiere un sistema de baterías de alta tensión.";
    return "Falta verificar tensión nominal exacta, capacidad en Ah y configuración del banco.";
  }
  if (item.categoria === "Microinversor" || item.categoria === "Inversor de red") return "Su arquitectura de conexión a red requiere otro esquema de almacenamiento.";
  if (item.categoria === "Inversor y baterías") return "Sistema integrado con almacenamiento incluido.";
  if (item.especificaciones.includes("3 MPPT")) return "Este equipo tiene tres MPPT. El simulador configura dos entradas.";
  return "Falta integrar el intervalo MPPT y los límites eléctricos de entrada.";
}
function setupSelect(id, profiles) {
  const select = $(id);
  const records = catalog.filter(item => categoriesByInput[id].includes(item.categoria));
  const supported = records.filter(item => Object.hasOwn(profiles,item.modelo));
  const references = records.filter(item => !Object.hasOwn(profiles,item.modelo));
  for (const [label, items, disabled] of [["Simulación disponible",supported,false],["Solo consulta",references,true]]) {
    const group = document.createElement("optgroup");
    group.label = label;
    for (const item of items) {
      const option = new Option(item.marca + " · " + item.modelo + (stockStatus(item) === "Disponible" ? "" : " (" + stockStatus(item) + ")"),item.modelo);
      option.disabled = disabled;
      group.append(option);
    }
    select.append(group);
  }
  const details = document.createElement("details");
  details.className = "model-guide";
  details.innerHTML = "<summary>" + supported.length + " de " + records.length + " modelos para simular · Ver fichas</summary>" +
    records.map(item => '<p><a target="_blank" rel="noopener" href="' + esc(item.url) + '">' + esc(item.modelo) + '</a> · ' +
      esc(Object.hasOwn(profiles,item.modelo) ? "Simulable. Consulta las comprobaciones de la combinación elegida." : limitation(id,item)) + '</p>').join("");
  select.closest("label").after(details);
  // Keep the guide next to its control in the responsive field grid.
  const wrapper = document.createElement("div");
  const label = select.closest("label");
  label.before(wrapper);
  wrapper.append(label,details);
}
setupSelect("panel", model.panels);
setupSelect("inverter", model.inverters);
setupSelect("battery", model.batteries);

function addLoad(values = ["Nuevo equipo", 1, 100, 1, 100]) {
  const row = document.createElement("tr");
  const fields = [
    { label: "Nombre del equipo", type: "text", limits: 'maxlength="100" required' },
    { label: "Cantidad", type: "number", limits: 'min="0" max="10000" step="1" required' },
    { label: "Potencia por equipo en W", type: "number", limits: 'min="0" step="any" required' },
    { label: "Horas diarias", type: "number", limits: 'min="0" max="24" step="any" required' },
    { label: "Porcentaje de uso", type: "number", limits: 'min="0" max="100" step="any" required' }
  ];
  row.innerHTML = fields.map(({ label, type, limits }, index) =>
    '<td><input aria-label="' + label + '" type="' + type + '" ' + limits + ' value="' + esc(values[index]) + '"></td>'
  ).join("") + '<td class="row-energy"></td><td><button type="button" class="remove" aria-label="Quitar equipo">×</button></td>';
  row.querySelector("button").addEventListener("click", () => { row.remove(); render(); });
  $("loads").append(row);
  return row;
}

function unitPrice(key) {
  return quote.has(key) ? quote.get(key) : productByModel.get(key).precioMXN;
}

function buildBudget() {
  $("budget").replaceChildren();
  for (const key of equipment) {
    const sku = $(key).value;
    const item = productByModel.get(sku);
    const row = document.createElement("tr");
    row.innerHTML = '<td><a href="' + esc(item.url) + '" target="_blank" rel="noopener">' + esc(sku) +
      '</a></td><td class="quantity"></td><td><input aria-label="Precio unitario ' + esc(sku) +
      '" type="number" min="0" step="any" placeholder="Pendiente" value="' + esc(unitPrice(sku)) +
      '"></td><td class="subtotal"></td>';
    row.querySelector("input").addEventListener("input", event => {
      const input = event.currentTarget;
      if (input.validity.valid) quote.set(sku, input.value === "" ? null : input.valueAsNumber);
    });
    $("budget").append(row);
  }
}

function restore() {
  for (const [key, value] of Object.entries(model.defaults)) $(key).value = value ?? "";
  $("loads").replaceChildren();
  model.baseLoads.forEach(add => addLoad(add));
  buildBudget();
  render();
}
$("month").innerHTML = NexusSun.months.map((label, index) => '<option value="' + index + '">' + label + '</option>').join("");

function readInputs() {
  const c = {};
  for (const key of Object.keys(model.defaults)) {
    const input = $(key);
    if (input.tagName === "SELECT") { c[key] = key === "month" ? Number(input.value) : input.value; continue; }
    if (!input.validity.valid || (input.value === "" && !optional.has(key))) return null;
    c[key] = input.value === "" ? null : input.valueAsNumber;
  }
  c.loads = [];
  for (const row of $("loads").rows) {
    const inputs = Array.from(row.querySelectorAll("input"));
    if (inputs.some(input => !input.validity.valid) || !inputs[0].value.trim()) return null;
    c.loads.push(inputs.map(input => input.type === "number" ? input.valueAsNumber : input.value.trim()));
  }
  const priceInputs = Array.from($("budget").querySelectorAll("input"));
  if (priceInputs.some(input => !input.validity.valid)) return null;
  c.prices = equipment.map(key => unitPrice(c[key]));
  return c;
}

function metrics(rows, className) {
  return rows.map(([label, value]) => '<div class="' + className +
    '"><b>' + esc(value) + '</b><span>' + esc(label) + '</span></div>').join("");
}
function dataList(rows) {
  return '<dl class="list-data">' + rows.map(([label, value]) =>
    "<div><dt>" + esc(label) + "</dt><dd>" + esc(value) + "</dd></div>").join("") + "</dl>";
}
function bars(rows, title) {
  const max = Math.max(0.001, ...rows.map(row => row[1]));
  return '<div class="bars" role="group" aria-label="' + esc(title) + '">' +
    rows.map(([label, value], index) => '<div class="bar-row"><div class="bar-label"><span>' +
      esc(label) + '</span><strong>' + fmt(value, "kWh") + '</strong></div><div class="track" aria-hidden="true"><span class="' +
      (index === 0 ? "alt" : "") + '" style="width:' + (value / max * 100) + '%"></span></div></div>').join("") + "</div>";
}
function balance(r) {
  return bars([["Consumo diario", r.daily], ["Generación diaria estimada", r.generation]], "Balance diario de energía");
}
function monthlyChart(c, r) {
  const ceiling = Math.max(1, r.daily, ...r.monthly.map(m => m.dailyGeneration));
  const rows = r.monthly.map((m,i) => {
    const name = NexusSun.months[i];
    const selected = i === c.month ? " active-month" : "";
    return '<div class="month-column' + selected + '" title="' + name + ' · ' + fmt(m.dailyGeneration,"kWh/día") + '"><b>' + num(m.dailyGeneration,1) + '</b><div class="month-plot"><i style="height:' + (100*m.dailyGeneration/ceiling) + '%"></i><span style="bottom:' + (100*r.daily/ceiling) + '%"></span></div><small>' + name.slice(0,3) + '</small></div>';
  }).join("");
  const difference = r.generation - r.daily;
  return '<h3>Generación y consumo por mes</h3><p>Barras de generación estimada por día de uso. La línea marca el consumo de ' + fmt(r.daily,"kWh/día") + '.</p><div class="month-grid">' + rows + '</div><p><strong>' + NexusSun.months[c.month] + '</strong> · ' + (difference < 0 ? "Déficit diario de " : "Excedente diario de ") + fmt(Math.abs(difference),"kWh") + '. El caso del aula contempla apoyo de la red. La autonomía del banco corresponde a las cargas de respaldo seleccionadas.</p>';
}
function alternative(c, r) {
  if (c.series <= 1 || c.strings1 !== 1 || c.strings2 !== 1 || r.payback == null) return null;
  const candidate = model.calculate({ ...c, series: c.series - 1 });
  if (candidate.checks.some(check => check.status !== "ok") ||
      candidate.payback == null || candidate.payback >= r.payback) return null;
  return candidate;
}
function alternatives(c, r, smaller = alternative(c, r)) {
  const shifted = c.capture < 85 && r.payback != null ? model.calculate({ ...c, capture: 85 }) : null;
  const parts = [];
  if (smaller) {
    const lowMonths = smaller.monthly.filter(period => period.dailyGeneration < r.daily).length;
    parts.push("<p><strong>" + smaller.count + " paneles</strong> · " + money(smaller.capex) +
      " · " + fmt(smaller.payback, "años") + ". La producción diaria del mes activo sería " +
      fmt(smaller.generation, "kWh") + ". El balance diario queda corto en " + lowMonths +
      " de 12 meses del perfil estimado.</p>");
  }
  if (shifted) parts.push("<p><strong>85 % de aprovechamiento</strong> · " + fmt(shifted.payback, "años") +
    ". Depende de que el consumo coincida con la generación solar, por ejemplo, al cargar equipos en horas de sol. Valídalo con mediciones horarias.</p>");
  return parts.join("");
}
function validation(r) {
  const labels = { ok: "Cumple", pending: "Por confirmar", bad: "Revisar" };
  return r.checks.map(({ status, text }) => '<div class="check ' + status +
    '"><strong>' + labels[status] + '</strong> ' + esc(text) + '</div>').join("");
}
function economics(r, c) {
  return dataList([
    ["Subtotal de equipos principales", money(r.equipmentSubtotal)],
    ["Instalación estimada", money(r.installationTotal)],
    ["Inversión inicial", money(r.capex)],
    ["Energía de red evitada al año", fmt(r.avoided, "kWh")],
    ["Ahorro anual estimado", c.tariff == null ? "Captura la tarifa" : money(r.savings)],
    ["Recuperación simple", r.payback == null ? (r.savings === 0 ? "Sin ahorro económico" : "Pendiente de cotización y tarifa") : fmt(r.payback, "años")]
  ]);
}
function availability(c, r) {
  const issues = equipment.flatMap((key, index) => {
    const item = productByModel.get(c[key]);
    const quantity = [r.count, 1, c.batteries][index];
    const limit = parseInt(item.existencia, 10);
    const insufficient = Number.isFinite(limit) && quantity > limit;
    if (stockStatus(item) === "Disponible" && !insufficient) return [];
    return ['<p class="check pending"><strong>' + esc(item.modelo) + '</strong> ' +
      esc(stockText(item)) + (insufficient ? ' · Cantidad requerida: ' + quantity : '') + '</p>'];
  });
  return issues.join("");
}
function render() {
  const c = readInputs();
  $("print").disabled = !c;
  if (!c) {
    $("summary").textContent = "Revisa los campos vacíos o fuera de rango para actualizar los resultados.";
    for (const id of ["annual-chart", "array-size", "array-layout", "balance", "validation", "economics", "hero-metrics", "report-preview", "printed-report", "availability", "tech-summary", "scenario-status", "return-options"]) $(id).replaceChildren();
    for (const cell of document.querySelectorAll(".row-energy,.quantity,.subtotal")) cell.textContent = "—";
    return;
  }
  const r = model.calculate(c);
  $("array-size").textContent = fmt(r.kwp, "kWp");
  $("array-layout").textContent = r.count + " módulos · " + (c.strings1 + c.strings2) + " cadenas de " + c.series;
  $("hero-metrics").innerHTML = metrics([
    ["Consumo del caso", fmt(r.daily, "kWh/día")], ["Potencia instalada", fmt(r.kwp, "kWp")],
    ["Energía útil de batería", fmt(r.usable, "kWh")]
  ], "metric");
  $("summary").innerHTML = '<div class="stats">' + metrics([
    ["Demanda simultánea", fmt(r.peak, "kW")], ["Módulos por energía / instalados", r.minimumPanels + " / " + r.count],
    ["Banco nominal", fmt(r.nominal, "kWh")], ["Autonomía sin sol", fmt(r.autonomy, "h")]
  ], "") + "</div>" + dataList([
    ["Arreglo", c.series + " en serie × " + (c.strings1 + c.strings2) + " cadenas"],
    ["Tensión de operación por cadena", fmt(r.vmp, "V")],
    ["Corriente en MPPT 1 / 2", r.imp.map(numValue => num(numValue)).join(" / ") + " A"],
    ["Banco de baterías", model.batteries[c.battery].v + " V · " + r.ah + " Ah"],
    ["Baterías mínimas por energía", r.minimumBatteries + " para " + num(c.backupHours) + " h"]
  ]);
  $("annual-chart").innerHTML = monthlyChart(c,r);
  $("balance").innerHTML = balance(r);
  $("validation").innerHTML = validation(r);
  const failed = r.checks.filter(check => check.status === "bad").length;
  const missing = r.checks.filter(check => check.status === "pending").length;
  $("tech-summary").innerHTML = '<div class="tech-state"><strong>' +
    (failed ? "El arreglo requiere ajustes" : missing ? "Comprobación parcial" : "Compatible en el escenario de diseño") +
    '</strong><span>' + (r.checks.length - failed - missing) + " de " + r.checks.length +
    " comprobaciones dentro de límites</span></div>" + dataList([
      ["Voc de la cadena en frío", fmt(r.coldVoc, "V")],
      ["Tablero supuesto", c.supply === "unknown" ? "Por confirmar" : c.supply + " V CA"],
      ["Temperatura de diseño", fmt(c.minTemp, "°C")]
    ]);
  const delta = r.generation - r.daily;
  $("scenario-status").textContent = (delta >= 0 ? "Excedente estimado: " : "Déficit estimado: ") + fmt(Math.abs(delta), "kWh/día") + ".";
  $("economics").innerHTML = economics(r, c);
  const smaller = alternative(c, r);
  $("return-options").innerHTML = alternatives(c, r, smaller);
  if (smaller) $("return-options").insertAdjacentHTML("beforeend",
    '<button type="button" class="button outline compact" data-return="smaller">Probar con dos paneles menos</button>');
  if (c.capture < 85 && r.payback != null) $("return-options").insertAdjacentHTML("beforeend",
    '<button type="button" class="button outline compact" data-return="shifted">Probar 85 % de aprovechamiento</button>');
  $("availability").innerHTML = availability(c, r);
  Array.from($("loads").rows).forEach((row, index) => row.querySelector(".row-energy").textContent = num(r.loads[index].kwh));
  Array.from($("budget").rows).forEach((row, index) => {
    row.querySelector(".quantity").textContent = [r.count, 1, c.batteries][index];
    row.querySelector(".subtotal").textContent = money(r.subtotals[index]);
  });
  if (!$("report-preview").hidden) updateReport(c, r);
}

function table(headers, rows) {
  return '<table><thead><tr>' + headers.map(h => '<th scope="col">' + esc(h) + '</th>').join("") +
    '</tr></thead><tbody>' + rows.map(row => '<tr>' + row.map(value => '<td>' + esc(value) + '</td>').join("") +
    '</tr>').join("") + '</tbody></table>';
}
function report(c, r) {
  const solarHour = +$("solar-hour").value;
  const sun = NexusSun.position(c.month, c.latitude, solarHour);
  const responsible = $("author").value.trim() || $("author").defaultValue;
  const student = $("studentId").value.trim() || $("studentId").defaultValue;
  const products = equipment.map(key => productByModel.get(c[key]));
  const estimatedCoverage = r.generation >= r.daily ?
    "La generación estimada cubre el consumo en el balance de energía del día de referencia." :
    "La generación estimada queda por debajo del consumo del día de referencia.";
  const pending = r.checks.filter(check => check.status !== "ok").length;
  return '<section class="doc-cover"><img src="assets/logo-nexus-energy.png" alt="Nexus Energy">' +
    '<span>PROPUESTA TÉCNICA COMERCIAL</span><h2>Sistema solar para un aula escolar</h2><p>TE1020 · Análisis de circuitos eléctricos</p>' +
    '<p>Responsable: ' + esc(responsible) + ' · Matrícula: ' + esc(student) + '</p></section>' +
    '<section><h3>Resumen ejecutivo</h3><p>' + estimatedCoverage +
    ' Con los parámetros actuales, el banco estima ' + fmt(r.autonomy, "h") +
    ' de respaldo a ' + fmt(c.backup, "kW") + '. Validaciones con datos pendientes o fuera de rango: ' + pending + '.</p>' +
    '<p><strong>Mes analizado: ' + NexusSun.months[c.month] + '.</strong> Día 15, latitud ' + num(c.latitude, 3) +
    '°, hora solar ' + NexusSun.hoursLabel(solarHour) + ', elevación ' + num(sun.altitude, 1) +
    '° y azimut ' + num(sun.azimuth, 1) + '° desde el norte. Recurso solar del mes: ' + num(c.hsp) +
    ' HSP/día. La posición solar y las sombras ilustrativas se calculan por separado de la estimación energética.</p>' +
    '<div class="stats">' + metrics([
      ["Consumo diario", fmt(r.daily, "kWh")], ["Potencia fotovoltaica", fmt(r.kwp, "kWp")],
      ["Generación estimada", fmt(r.generation, "kWh/día")]
    ], "") + '</div>' + balance(r) + '</section>' +
    '<section><h3>Inventario y análisis de consumo</h3>' +
    table(["Equipo", "Cant.", "W/u", "h/día", "Uso %", "kWh/día"], r.loads.map(row =>
      [row.name, num(row.quantity), num(row.w), num(row.hours), num(row.factor), num(row.kwh)]
    ).concat([["Total", "", "", "", "", num(r.daily)]])) +
    '<p>Demanda simultánea estimada: ' + fmt(r.peak, "kW") + '. Energía diaria calculada como cantidad × potencia × horas × fracción de uso.</p></section>' +
    '<section class="doc-page"><h3>Configuración fotovoltaica y almacenamiento</h3>' +
    bars(r.loads.slice().sort((a, b) => b.kwh - a.kwh).slice(0, 3).map(row => [row.name, row.kwh]), "Cargas con mayor consumo diario") +
    dataList([
      ["Módulos por cadena", c.series], ["Cadenas en MPPT 1 / 2", c.strings1 + " / " + c.strings2],
      ["Módulos mínimos por energía / instalados", r.minimumPanels + " / " + r.count], ["Vmp / Voc nominal de una cadena", fmt(r.vmp, "V") + " / " + fmt(r.voc, "V")],
      ["Corriente de operación en MPPT 1 / 2", r.imp.map(value => num(value)).join(" / ") + " A"],
      ["Voc en frío / temperatura de diseño", fmt(r.coldVoc, "V") + " / " + fmt(c.minTemp, "°C")],
      ["Tablero supuesto", c.supply === "unknown" ? "Por confirmar" : c.supply + " V CA"],
      ["Banco", c.batteries + " en paralelo · " + model.batteries[c.battery].v + " V · " + r.ah + " Ah"],
      ["Energía nominal / utilizable", fmt(r.nominal, "kWh") + " / " + fmt(r.usable, "kWh")],
      ["Baterías mínimas para la autonomía objetivo", r.minimumBatteries + " para " + num(c.backupHours) + " h"]
    ]) + validation(r) + '</section>' +
    '<section class="doc-page"><h3>Presupuesto y recuperación</h3>' +
    table(["Modelo", "Cantidad", "Precio unitario MXN", "Subtotal MXN"], products.map((item, index) =>
      [item.modelo, [r.count, 1, c.batteries][index], money(c.prices[index]), money(r.subtotals[index])]
    ).concat(r.installation.map(([label, qty, price]) => [label, qty, money(price), money(qty * price)]))) +
    economics(r, c) + availability(c, r) + alternatives(c, r) +
    '<p>Precios de referencia tomados de la tabla del curso. Montaje con referencia VEKTOR8R. Tarifa, protecciones, cableado y mano de obra son supuestos editables. IVA, vigencia y existencias sujetos a confirmación.</p>' +
    '<p>Tarifa: ' + (c.tariff == null ? "por capturar" : money(c.tariff) + " MXN/kWh") +
    '. Uso anual: ' + num(c.days) + ' días. Aprovechamiento: ' + num(c.capture) +
    ' %. La recuperación simple divide la inversión entre el ahorro anual estimado.</p></section>' +
    '<section><h3>Supuestos y límites</h3><ul><li>Para el Mitsubishi MGPLZ-100VEA, la ficha indica 2.79 kW eléctricos nominales en frío para el conjunto completo. El caso inicial usa 13.5 horas de servicio y un 70 % de carga equivalente como supuesto. Se supone la unidad exterior dedicada PUZ-SM100VKA de la ficha. La conexión real queda sujeta a confirmación de Mantenimiento. El respaldo inicial excluye el aire.</li>' +
    '<li>La potencia de las cargas, las horas y el aprovechamiento se estiman. Las bocinas Bose son pasivas y se modela el consumo del amplificador.</li>' +
    '<li>La generación usa ' + num(c.hsp) + ' horas solares pico y ' + num(c.pr) +
    ' % de rendimiento global. La autonomía usa ' + num(c.dod) + ' % de descarga y ' + num(c.eta) +
    ' % de eficiencia, con carga constante y sin aporte solar.</li>' +
    '<li>El ahorro anual suma los balances de 12 meses. Usa la menor entre producción y demanda diaria, multiplicada por el aprovechamiento y por los días de uso repartidos por mes. Las HSP del perfil son ilustrativas. La edición de HSP sustituye el valor del mes activo. Se excluyen excedentes, degradación, cargos por demanda y reposiciones.</li>' +
    '<li>Se modela un tablero de 120/240 V y temperatura mínima de −10 °C como supuestos iniciales. El Voc de los LONGi se ajusta con −0.20 %/°C según ficha. Consulta los valores activos en la sección eléctrica.</li><li>Dimensionamiento preliminar. Se requieren mediciones del inmueble y revisión de las condiciones de operación antes de instalar.</li></ul></section>' +
    '<section class="doc-page">' + monthlyChart(c,r) + '<h3>Anexo · Fichas y referencias</h3><ul class="source-list">' +
    products.map(item => '<li><strong>' + esc(item.marca + " " + item.modelo) + '.</strong> ' + esc(item.especificaciones) +
      ' <a href="' + esc(item.url) + '">' + esc(item.proveedor) + '</a> · ' + esc(item.fechaConsulta) + '</li>').join("") +
    (c.inverter === "HYS9.6LVUSG1" ? '<li><a href="' + hoymilesPDF + '">Hoymiles · ficha técnica HYS-LV-USG1</a></li>' : '') +
    '<li><a href="https://static.longi.com/LR_7_72_HVH_630_650_M_30_30_and_15_Explorer_BGV_02_20241118_EN_Draft_426c93d9d1.pdf#page=2">LONGi · coeficiente térmico del Voc</a></li>' +
    '<li><a href="' + mitsubishiPDF + '">Mitsubishi Electric · especificaciones MGPLZ-100VEA</a></li>' +
    '<li><a href="' + sourceURL + '">Epson · BrightLink 1485Fi+ y consumo eléctrico</a></li></ul></section>';
}

let lastReport = "";
function updateReport(c, r) {
  const content = report(c, r);
  if (lastReport !== content || !$("printed-report").firstChild) {
    $("printed-report").innerHTML = content;
    lastReport = content;
  }
  if (!$("report-preview").hidden) $("report-preview").innerHTML = '<div class="document">' + content + '</div>';
}

const categories = [...new Set(catalog.map(item => item.categoria))];
$("category").innerHTML = '<option value="">Todas las categorías</option>' + categories
  .map(category => '<option>' + esc(category) + '</option>').join("");
const normalize = text => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
let shown = 12;
function renderCatalog() {
  const terms = normalize($("catalog-search").value.trim()).split(/\s+/).filter(Boolean);
  const category = $("category").value;
  const stock = $("stock-filter").value;
  const matches = catalog.filter(item => {
    const text = normalize([item.categoria, item.marca, item.modelo, item.especificaciones].join(" "));
    return (!category || item.categoria === category) && (!stock || stockStatus(item) === stock) &&
      terms.every(term => text.includes(term));
  });
  $("catalog-count").textContent = matches.length ? "Mostrando " + Math.min(matches.length, shown) +
    " de " + matches.length + " equipos" : "No encontramos equipos con esos filtros.";
  $("catalog-list").innerHTML = matches.slice(0, shown).map(item =>
    '<article class="card product"><div class="eyebrow">' + esc(item.categoria) + '</div><h3>' +
    esc(item.marca + " · " + item.modelo) + '</h3><p>' + esc(item.especificaciones) + '</p>' +
    '<p>' + esc(item.nota) + '</p><small>' + esc(money(unitPrice(item.modelo))) +
    ' MXN · ' + esc(item.proveedor) + ' · ' + esc(item.fechaConsulta) + '</small><p class="stock-status">' +
    esc(stockText(item)) + (item.notaComercial && item.notaComercial !== stockStatus(item) ? " · " + esc(item.notaComercial) : "") +
    '</p><a href="' + esc(item.url) +
    '" target="_blank" rel="noopener">Consultar ficha</a></article>').join("");
  $("more").hidden = matches.length <= shown;
}

$("simulador").addEventListener("input", event => {
  if (equipment.includes(event.target.id)) buildBudget();
  render();
  if (event.target.closest("#budget")) renderCatalog();
});
$("month").addEventListener("input", () => {
  $("hsp").value = NexusSun.hsp[+$("month").value];
  render();
});
$("latitude").addEventListener("input", render);
$("solar-hour").addEventListener("change", () => { if (!$("report-preview").hidden) render(); });
$("reset").addEventListener("click", restore);
$("return-options").addEventListener("click", event => {
  const mode = event.target.dataset.return;
  if (mode === "smaller") $("series").value = Number($("series").value) - 1;
  else if (mode === "shifted") $("capture").value = 85;
  else return;
  render();
  $("economics").setAttribute("tabindex", "-1");
  $("economics").focus({preventScroll: true});
});
$("scenario-controls").addEventListener("click", event => {
  const mode = event.target.dataset.scenario;
  if (!mode) return;
  const resource = NexusSun.hsp[+$("month").value];
  $("hsp").value = mode === "cloud" ? (resource * .7).toFixed(1) : resource;
  const air = Array.from($("loads").rows).find(row => row.querySelector("input").value.includes("MGPLZ-100VEA"));
  if (air) air.querySelector('[aria-label="Porcentaje de uso"]').value = mode === "full" ? 100 : 70;
  render();
});
$("add-load").addEventListener("click", () => { addLoad().querySelector("input").select(); render(); });
$("catalog-search").addEventListener("input", () => { shown = 12; renderCatalog(); });
$("category").addEventListener("change", () => { shown = 12; renderCatalog(); });
$("stock-filter").addEventListener("change", () => { shown = 12; renderCatalog(); });
$("more").addEventListener("click", () => {
  const firstNew = shown;
  shown += 12;
  renderCatalog();
  $("catalog-list").children[firstNew]?.querySelector("a")?.focus();
});
$("propuesta").addEventListener("input", () => { const c = readInputs(); if (c) updateReport(c, model.calculate(c)); });
$("preview").addEventListener("click", () => {
  const panel = $("report-preview");
  panel.hidden = !panel.hidden;
  $("preview").setAttribute("aria-expanded", String(!panel.hidden));
  $("preview").textContent = panel.hidden ? "Vista previa" : "Cerrar vista previa";
  const c = readInputs();
  if (c) updateReport(c, model.calculate(c));
  else if (!panel.hidden) panel.textContent = "Revisa las entradas del simulador.";
});
function preparePrint() {
  const c = readInputs();
  if (!c) return false;
  updateReport(c, model.calculate(c));
  return true;
}
$("print").addEventListener("click", async () => {
  if (!preparePrint()) return;
  const logo = $("printed-report").querySelector("img");
  await logo.decode().catch(() => {});
  window.print();
});
window.addEventListener("beforeprint", preparePrint);
restore();
renderCatalog();
