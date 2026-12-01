"use strict";

const ESTADOS = ["Pendiente", "En ruta", "Entregado"];
const VISTAS = ["inicio", "clientes", "repartidores", "envios", "busquedas"];

const ENT = {
  clientes: { s: "cliente", p: "Clientes", campos: [
    { n: "nombre", e: "Nombre", t: "text" },
    { n: "telefono", e: "Teléfono", t: "tel", o: 1 },
    { n: "correo", e: "Correo", t: "email", o: 1 },
    { n: "departamento", e: "Departamento", t: "text", o: 1 },
    { n: "direccion", e: "Dirección", t: "text", o: 1 }
  ] },
  repartidores: { s: "repartidor", p: "Repartidores", campos: [
    { n: "nombre", e: "Nombre", t: "text" },
    { n: "telefono", e: "Teléfono", t: "tel", o: 1 },
    { n: "zona", e: "Zona", t: "text", o: 1 },
    { n: "disponible", e: "Disponible", t: "checkbox" }
  ] },
  envios: { s: "envío", p: "Envíos", campos: [
    { n: "clienteId", e: "Cliente", t: "ref", ref: "clientes" },
    { n: "repartidorId", e: "Repartidor", t: "ref", ref: "repartidores", o: 1 },
    { n: "departamento", e: "Departamento", t: "text", o: 1 },
    { n: "descripcion", e: "Descripción", t: "text", o: 1 },
    { n: "estado", e: "Estado", t: "select", op: ESTADOS },
    { n: "costo", e: "Costo", t: "number" },
    { n: "fecha", e: "Fecha", t: "date", o: 1 }
  ] }
};

const BUS = [
  { titulo: "Envíos pendientes o en ruta", url: "envios",
    filtros: [
      { n: "estado", e: "Estado", t: "select", op: [["", "Pendiente y en ruta"], "Pendiente", "En ruta"] },
      { n: "departamento", e: "Departamento", t: "text" },
      { n: "costoMin", e: "Costo mínimo", t: "number" },
      { n: "costoMax", e: "Costo máximo", t: "number" }
    ],
    cols: [["descripcion", "Descripción"], ["departamento", "Departamento"], ["estado", "Estado"], ["costo", "Costo"]] },
  { titulo: "Repartidores disponibles por zona", url: "repartidores-disponibles",
    filtros: [
      { n: "disponible", e: "Disponibilidad", t: "select", op: [["true", "Disponibles"], ["false", "No disponibles"]] },
      { n: "zona", e: "Zona", t: "text" }
    ],
    cols: [["nombre", "Nombre"], ["telefono", "Teléfono"], ["zona", "Zona"], ["disponible", "Disponible"]] },
  { titulo: "Pagos que requieren revisión", url: "pagos-revision",
    filtros: [
      { n: "estado", e: "Estado", t: "text" },
      { n: "montoMin", e: "Monto mínimo", t: "number" },
      { n: "montoMax", e: "Monto máximo", t: "number" },
      { n: "metodoPago", e: "Método de pago", t: "text" }
    ],
    cols: [["monto", "Monto"], ["metodoPago", "Método de pago"], ["estado", "Estado"]] },
  { titulo: "Clientes con más envíos", url: "clientes-top",
    filtros: [{ n: "minEnvios", e: "Mínimo de envíos", t: "number" }],
    cols: [["nombre", "Cliente"], ["departamento", "Departamento"], ["totalEnvios", "Envíos"], ["costoAcumulado", "Costo acumulado"]] },
  { titulo: "Repartidores con alto volumen de entregas", url: "repartidores-top",
    filtros: [{ n: "minEntregados", e: "Mínimo de entregados", t: "number" }],
    cols: [["nombre", "Repartidor"], ["zona", "Zona"], ["entregados", "Entregados"]] }
];

/* ---------- Utilidades ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = (v) => new Intl.NumberFormat("es-SV", { style: "currency", currency: "USD" }).format(Number(v) || 0);
const slug = (s) => String(s ?? "").toLowerCase().replace(/\s+/g, "-");
const si = (v) => v === true || /^disponible$/i.test(v);
const par = (o) => (Array.isArray(o) ? o : [o, o]);
const retardo = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const opc = (m, d) => ({ method: m, headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) });

async function api(url, o) {
  const r = await fetch(url, o);
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Error en la solicitud");
  return d;
}

function toast(msg, op = {}) {
  const t = document.createElement("div");
  t.className = "toast";
  t.innerHTML = `<span>${esc(msg)}</span>${op.deshacer ? "<button>Deshacer</button>" : ""}`;
  $("#toasts").append(t);
  let hecho = false;
  const cerrar = (undo) => {
    if (hecho) return;
    hecho = true;
    clearTimeout(id);
    t.classList.add("sale");
    setTimeout(() => t.remove(), 250);
    if (undo) op.deshacer(); else if (op.expira) op.expira();
  };
  const id = setTimeout(() => cerrar(false), op.deshacer ? 5000 : 2500);
  $("button", t)?.addEventListener("click", () => cerrar(true));
}

/* ---------- Datos ---------- */
const cache = { clientes: [], repartidores: [], envios: [] };
let listo = false, vista = "inicio", filtro = "", orden = { k: null, d: 1 }, visibles = [];

const nombreRef = (r, id) => (cache[r].find((x) => x._id === id) || {}).nombre || id || "";
const txt = (c, v) => c.t === "ref" ? nombreRef(c.ref, v) : c.t === "checkbox" ? (si(v) ? "Sí" : "No") : c.t === "date" ? String(v ?? "").slice(0, 10) : String(v ?? "");
const val = (c, x) => c.t === "number" ? Number(x[c.n]) || 0 : txt(c, x[c.n]).toLowerCase();

function campoHTML(c, requerido) {
  if (c.t === "checkbox") return `<label class="check"><input type="checkbox" name="${c.n}"> ${c.e}</label>`;
  const req = requerido ? "required" : "";
  let ctrl;
  if (c.t === "ref") {
    ctrl = `<select name="${c.n}" ${req}><option value="">Seleccione</option>${cache[c.ref].map((x) => `<option value="${esc(x._id)}">${esc(x.nombre)}</option>`).join("")}</select>`;
  } else if (c.t === "select") {
    ctrl = `<select name="${c.n}">${c.op.map((o) => { const [v, l] = par(o); return `<option value="${esc(v)}">${esc(l)}</option>`; }).join("")}</select>`;
  } else {
    ctrl = `<input type="${c.t}" name="${c.n}" ${c.t === "number" ? 'step="any" min="0"' : ""} ${req}>`;
  }
  return `<label>${c.e}${ctrl}</label>`;
}

function celda(c, x) {
  const v = x[c.n];
  if (c.n === "estado") return `<button class="pill ${slug(v)}" data-a="ciclo" title="Clic para avanzar el estado">${esc(v)}</button>`;
  if (c.t === "checkbox") return `<button class="sw" role="switch" aria-checked="${si(v)}" data-a="sw" title="Cambiar disponibilidad"></button>`;
  if (c.n === "costo") return money(v);
  return esc(txt(c, v));
}

const cb = (k, v) => typeof v === "boolean" ? (v ? "Sí" : "No")
  : /^(costo|monto|costoAcumulado)$/.test(k) ? money(v)
  : k === "estado" ? `<span class="pill ${slug(v)}">${esc(v)}</span>` : esc(v);

/* ---------- Navegación ---------- */
function ir() {
  const h = location.hash.slice(1);
  vista = VISTAS.includes(h) ? h : "inicio";
  filtro = "";
  orden = { k: null, d: 1 };
  document.querySelectorAll("#menu a").forEach((a) => a.classList.toggle("activo", a.dataset.v === vista));
  $("#titulo").textContent = vista in ENT ? ENT[vista].p : vista === "busquedas" ? "Búsquedas" : "Resumen";
  $("#acciones").innerHTML = vista in ENT ? `<button class="prim" data-a="nuevo">+ Nuevo ${ENT[vista].s} <kbd>N</kbd></button>` : "";
  pintar();
}

function pintar() {
  if (!listo) return;
  if (vista === "inicio") vistaInicio();
  else if (vista === "busquedas") vistaBusquedas();
  else vistaEntidad();
  badges();
}

function badges() {
  for (const k of Object.keys(ENT)) $(`#b-${k}`).textContent = cache[k].length || "";
}

function refrescar() {
  if (vista in ENT) filas();
  badges();
}

/* ---------- Resumen ---------- */
function contar(el) {
  const fin = Number(el.dataset.n), m = el.dataset.m;
  const f = (v) => m ? money(v) : Math.round(v).toLocaleString("es-SV");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = f(fin); return; }
  const t0 = performance.now();
  const paso = (t) => {
    const k = Math.min(1, (t - t0) / 700);
    el.textContent = f(fin * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}

function vistaInicio() {
  const { clientes: c, repartidores: r, envios: v } = cache;
  const disp = r.filter((x) => si(x.disponible)).length;
  const ingresos = v.reduce((s, x) => s + (Number(x.costo) || 0), 0);
  const por = ESTADOS.map((s) => [s, v.filter((x) => String(x.estado).toLowerCase() === s.toLowerCase()).length]);
  const max = Math.max(1, ...por.map((p) => p[1]));
  const kpi = (t, n, sub, href, m) => `<a class="kpi" href="${href}"><span>${t}</span><b data-n="${n}" ${m ? 'data-m="1"' : ""}>0</b><small>${sub}</small></a>`;
  $("#vista").innerHTML = `
    <div class="kpis">
      ${kpi("Clientes", c.length, "Registrados", "#clientes")}
      ${kpi("Repartidores", r.length, `${disp} disponibles`, "#repartidores")}
      ${kpi("Envíos", v.length, `${por[0][1]} pendientes`, "#envios")}
      ${kpi("Ingresos por envíos", ingresos, "Suma de costos", "#envios", 1)}
    </div>
    <div class="dos">
      <section class="panel"><h2>Envíos por estado</h2>
        ${por.map(([s, n]) => `<div class="fila-b"><span>${s}</span><div class="pista"><div class="relleno ${slug(s)}" data-w="${n / max}"></div></div><b>${n}</b></div>`).join("")}
      </section>
      <section class="panel"><h2>Últimos envíos</h2>
        <ul class="lista">${v.slice(0, 6).map((x) => `<li><span>${esc(x.descripcion || nombreRef("clientes", x.clienteId))}</span><span class="pill ${slug(x.estado)}">${esc(x.estado)}</span><b>${money(x.costo)}</b></li>`).join("") || '<li class="suave">Aún no hay envíos</li>'}</ul>
      </section>
    </div>
    <p class="atajos"><span><kbd>N</kbd> nuevo registro</span><span><kbd>/</kbd> buscar</span><span><kbd>1</kbd> a <kbd>5</kbd> cambiar de sección</span><span><kbd>Esc</kbd> cerrar formulario</span></p>`;
  document.querySelectorAll("[data-n]").forEach(contar);
  setTimeout(() => document.querySelectorAll(".relleno").forEach((el) => el.style.setProperty("--w", el.dataset.w)), 40);
}

/* ---------- CRUD ---------- */
function vistaEntidad() {
  const e = ENT[vista];
  $("#vista").innerHTML = `
    <div class="herramientas">
      <input id="q" type="search" placeholder="Buscar en ${e.p.toLowerCase()} (tecla /)" aria-label="Buscar">
      <span id="cuenta" class="suave"></span>
      <button class="sec" data-a="csv">Exportar CSV</button>
    </div>
    <div class="tabla-wrap"><table>
      <thead><tr>${e.campos.map((c) => `<th data-k="${c.n}" tabindex="0">${c.e}</th>`).join("")}<th></th></tr></thead>
      <tbody id="cuerpo" class="entra"></tbody>
    </table></div>`;
  filas();
  setTimeout(() => $("#cuerpo")?.classList.remove("entra"), 700);
}

function filas() {
  const e = ENT[vista], q = filtro.toLowerCase(), todos = cache[vista];
  let l = q ? todos.filter((x) => e.campos.some((c) => txt(c, x[c.n]).toLowerCase().includes(q))) : todos.slice();
  if (orden.k) {
    const c = e.campos.find((c) => c.n === orden.k);
    l.sort((a, b) => { const A = val(c, a), B = val(c, b); return (A > B ? 1 : A < B ? -1 : 0) * orden.d; });
  }
  visibles = l;
  $("#cuerpo").innerHTML = l.map((x, i) => `<tr data-id="${esc(x._id)}" style="--i:${Math.min(i, 12)}">${e.campos.map((c) => `<td>${celda(c, x)}</td>`).join("")}<td class="acc"><button class="ic" data-a="editar">Editar</button><button class="ic mal" data-a="eliminar">Eliminar</button></td></tr>`).join("")
    || `<tr><td class="vacio" colspan="${e.campos.length + 1}">${q ? "Nada coincide con la búsqueda" : "Aún no hay registros. Presione N para crear el primero."}</td></tr>`;
  $("#cuenta").textContent = `${l.length} de ${todos.length}`;
  document.querySelectorAll("th[data-k]").forEach((th) => { th.dataset.o = th.dataset.k === orden.k ? (orden.d > 0 ? "asc" : "desc") : ""; });
}

function abrirForm(clave, id) {
  const e = ENT[clave], x = id ? cache[clave].find((i) => i._id === id) : null, f = $("#form");
  f.dataset.k = clave;
  f.dataset.id = id || "";
  $("#fTitulo").textContent = `${x ? "Editar" : "Nuevo"} ${e.s}`;
  $("#campos").innerHTML = e.campos.map((c) => campoHTML(c, !c.o)).join("");
  $("#fErr").textContent = "";
  for (const c of e.campos) {
    const el = f.elements[c.n];
    if (x) { if (c.t === "checkbox") el.checked = si(x[c.n]); else el.value = c.t === "date" ? String(x[c.n] ?? "").slice(0, 10) : (x[c.n] ?? ""); }
    else if (c.t === "date") el.value = new Date().toISOString().slice(0, 10);
  }
  $("#modal").showModal();
}

async function enviar(ev) {
  ev.preventDefault();
  const f = ev.currentTarget, k = f.dataset.k, id = f.dataset.id, e = ENT[k], d = {};
  for (const c of e.campos) {
    const el = f.elements[c.n];
    d[c.n] = c.t === "checkbox" ? el.checked : c.t === "number" ? (el.value === "" ? "" : Number(el.value)) : el.value.trim();
  }
  try {
    if (id) {
      await api(`/api/${k}/${id}`, opc("PUT", d));
      Object.assign(cache[k].find((x) => x._id === id), Object.fromEntries(Object.entries(d).filter(([, v]) => v !== "")));
    } else {
      cache[k].unshift(await api(`/api/${k}`, opc("POST", d)));
    }
    $("#modal").close();
    refrescar();
    toast(id ? "Cambios guardados" : `Se creó el ${e.s}`);
  } catch (err) {
    $("#fErr").textContent = err.message;
  }
}

async function patch(clave, id, cambios) {
  const x = cache[clave].find((i) => i._id === id), previo = { ...x };
  Object.assign(x, cambios);
  refrescar();
  try { await api(`/api/${clave}/${id}`, opc("PUT", cambios)); }
  catch (err) { Object.assign(x, previo); refrescar(); toast(err.message); }
}

function eliminar(clave, id) {
  const l = cache[clave], i = l.findIndex((x) => x._id === id), x = l[i];
  l.splice(i, 1);
  refrescar();
  toast(`Se eliminó el ${ENT[clave].s}`, {
    deshacer: () => { l.splice(i, 0, x); refrescar(); },
    expira: () => api(`/api/${clave}/${id}`, { method: "DELETE" }).catch((e) => { l.splice(i, 0, x); refrescar(); toast(e.message); })
  });
}

/* ---------- Búsquedas ---------- */
function vistaBusquedas() {
  $("#vista").innerHTML = `<div class="grid-bus">${BUS.map((b, i) => `
    <section class="panel" data-i="${i}">
      <div class="cab"><h2>${b.titulo}</h2><button class="sec peq" data-a="csv">CSV</button></div>
      <form class="filtros">${b.filtros.map((f) => campoHTML(f, false)).join("")}</form>
      <div class="tabla-wrap"><table>
        <thead><tr>${b.cols.map((c) => `<th>${c[1]}</th>`).join("")}</tr></thead><tbody></tbody>
      </table></div>
      <p class="suave resumen"></p>
    </section>`).join("")}</div>`;
  document.querySelectorAll(".panel[data-i]").forEach(correr);
}

async function correr(p) {
  const b = BUS[p.dataset.i], prm = new URLSearchParams(), n = (p._n = (p._n || 0) + 1);
  new FormData($(".filtros", p)).forEach((v, k) => { if (v !== "") prm.append(k, v); });
  p.classList.add("carga");
  try {
    const d = await api(`/api/busquedas/${b.url}?${prm}`);
    if (n !== p._n) return;
    p._d = d;
    $("tbody", p).innerHTML = d.map((x) => `<tr>${b.cols.map(([k]) => `<td>${cb(k, x[k])}</td>`).join("")}</tr>`).join("")
      || `<tr><td class="vacio" colspan="${b.cols.length}">Sin resultados con estos filtros</td></tr>`;
    $(".resumen", p).textContent = `${d.length} resultado${d.length === 1 ? "" : "s"}`;
  } catch (err) {
    if (n === p._n) $(".resumen", p).textContent = err.message;
  } finally {
    if (n === p._n) p.classList.remove("carga");
  }
}

function exportar(btn) {
  const p = btn.closest(".panel");
  let cols, datos, nombre;
  if (p) {
    const b = BUS[p.dataset.i];
    cols = b.cols; nombre = b.url;
    datos = (p._d || []).map((x) => cols.map(([k]) => x[k]));
  } else {
    const e = ENT[vista];
    cols = e.campos.map((c) => [c.n, c.e]); nombre = vista;
    datos = visibles.map((x) => e.campos.map((c) => txt(c, x[c.n])));
  }
  const csv = [cols.map((c) => c[1]), ...datos].map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv" })), download: `${nombre}.csv` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast("CSV descargado");
}

/* ---------- Eventos ---------- */
document.addEventListener("click", (ev) => {
  const th = ev.target.closest("th[data-k]");
  if (th) { orden = { k: th.dataset.k, d: orden.k === th.dataset.k ? -orden.d : 1 }; filas(); return; }
  const b = ev.target.closest("[data-a]");
  if (!b) return;
  const a = b.dataset.a, id = b.closest("tr")?.dataset.id;
  if (a === "nuevo") abrirForm(vista);
  else if (a === "editar") abrirForm(vista, id);
  else if (a === "eliminar") eliminar(vista, id);
  else if (a === "csv") exportar(b);
  else if (a === "reintentar") cargar();
  else if (a === "ciclo") {
    const x = cache.envios.find((i) => i._id === id);
    const i = ESTADOS.findIndex((s) => s.toLowerCase() === String(x.estado).toLowerCase());
    patch("envios", id, { estado: ESTADOS[(i + 1) % ESTADOS.length] });
  } else if (a === "sw") {
    patch("repartidores", id, { disponible: !si(cache.repartidores.find((i) => i._id === id).disponible) });
  }
});

document.addEventListener("dblclick", (ev) => {
  const tr = ev.target.closest("tbody tr[data-id]");
  if (tr && !ev.target.closest("button")) abrirForm(vista, tr.dataset.id);
});

const buscarTxt = retardo(() => filas(), 120);
const buscarApi = retardo((p) => correr(p), 300);
document.addEventListener("input", (ev) => {
  if (ev.target.id === "q") { filtro = ev.target.value; buscarTxt(); }
  else if (ev.target.closest(".filtros")) buscarApi(ev.target.closest(".panel"));
});
document.addEventListener("submit", (ev) => { if (ev.target.classList.contains("filtros")) ev.preventDefault(); });

document.addEventListener("keydown", (ev) => {
  if (ev.ctrlKey || ev.metaKey || ev.altKey || $("#modal").open || /^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName)) return;
  const k = ev.key.toLowerCase();
  if (k === "/" && $("#q")) { ev.preventDefault(); $("#q").focus(); }
  else if (k === "n" && vista in ENT) { ev.preventDefault(); abrirForm(vista); }
  else if (/^[1-5]$/.test(k)) location.hash = VISTAS[k - 1];
  else if (k === "enter" && ev.target.matches("th[data-k]")) ev.target.click();
});

$("#form").addEventListener("submit", enviar);
$("#cancelar").addEventListener("click", () => $("#modal").close());
$("#modal").addEventListener("click", (ev) => { if (ev.target === ev.currentTarget) ev.currentTarget.close(); });

const rotuloTema = () => { $("#tema").textContent = document.documentElement.dataset.tema === "oscuro" ? "Cambiar a tema claro" : "Cambiar a tema oscuro"; };
$("#tema").addEventListener("click", () => {
  const t = document.documentElement.dataset.tema === "oscuro" ? "claro" : "oscuro";
  document.documentElement.dataset.tema = t;
  try { localStorage.setItem("tema", t); } catch (e) {}
  rotuloTema();
});
rotuloTema();

/* ---------- Inicio ---------- */
async function cargar() {
  $("#vista").innerHTML = '<div class="esq"></div><div class="esq"></div><div class="esq"></div>';
  try {
    const [c, r, v] = await Promise.all(Object.keys(ENT).map((k) => api(`/api/${k}`)));
    Object.assign(cache, { clientes: c, repartidores: r, envios: v });
    listo = true;
    ir();
  } catch (err) {
    $("#vista").innerHTML = `<div class="panel centro"><h2>No se pudieron cargar los datos</h2><p class="suave">${esc(err.message)}</p><button class="prim" data-a="reintentar">Reintentar</button></div>`;
  }
}

addEventListener("hashchange", ir);
ir();
cargar();