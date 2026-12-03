"use strict";

const ESTADOS = ["pendiente", "en ruta", "entregado", "devuelto"];
const CICLO = ["pendiente", "en ruta", "entregado"];
const VISTAS = ["inicio", "clientes", "repartidores", "envios", "busquedas"];

const ENT = {
  clientes: { s: "cliente", p: "Clientes", campos: [
    { n: "nombre", e: "Nombre", t: "text" },
    { n: "correo", e: "Correo", t: "email", o: 1 },
    { n: "telefono", e: "Teléfono", t: "tel", o: 1 },
    { n: "direccion", e: "Dirección", t: "obj", def: ["calle", "municipio", "departamento"], o: 1 }
  ] },
  repartidores: { s: "repartidor", p: "Repartidores", campos: [
    { n: "nombre", e: "Nombre", t: "text" },
    { n: "telefono", e: "Teléfono", t: "tel", o: 1 },
    { n: "vehiculo", e: "Vehículo", t: "text", o: 1 },
    { n: "zona", e: "Zona", t: "text", o: 1 },
    { n: "estado", e: "Estado", t: "select", op: ["activo", "inactivo"] }
  ] },
  envios: { s: "envío", p: "Envíos", campos: [
    { n: "codigo_rastreo", e: "Código", t: "text", o: 1 },
    { n: "cliente_id", e: "Cliente", t: "ref", ref: "clientes" },
    { n: "repartidor_id", e: "Repartidor", t: "ref", ref: "repartidores", o: 1 },
    { n: "ruta_id", e: "Ruta", t: "ref", ref: "rutas", o: 1 },
    { n: "destino", e: "Destino", t: "obj", def: ["municipio", "departamento"], o: 1 },
    { n: "estado", e: "Estado", t: "select", op: ESTADOS },
    { n: "costo", e: "Costo", t: "number" },
    { n: "peso_kg", e: "Peso (kg)", t: "number", o: 1 },
    { n: "fecha_envio", e: "Fecha de envío", t: "date", o: 1, hoy: 1 },
    { n: "fecha_entrega", e: "Fecha de entrega", t: "date", o: 1 }
  ] }
};

const BUS = [
  { titulo: "Envíos pendientes o en ruta", url: "envios",
    filtros: [
      { n: "estado", e: "Estado", t: "select", op: [["", "Pendiente y en ruta"], "pendiente", "en ruta"] },
      { n: "departamento", e: "Departamento", t: "text" },
      { n: "costoMin", e: "Costo mínimo", t: "number" },
      { n: "costoMax", e: "Costo máximo", t: "number" }
    ],
    cols: [["codigo_rastreo", "Código"], ["destino", "Destino"], ["estado", "Estado"], ["costo", "Costo"], ["fecha_envio", "Fecha de envío"]] },
  { titulo: "Repartidores disponibles por zona", url: "repartidores-disponibles",
    filtros: [
      { n: "disponible", e: "Disponibilidad", t: "select", op: [["true", "Activos"], ["false", "No activos"]] },
      { n: "zona", e: "Zona (departamento o municipio)", t: "text" }
    ],
    cols: [["nombre", "Nombre"], ["vehiculo", "Vehículo"], ["estado", "Estado"], ["zona", "Zona"]] },
  { titulo: "Clientes con más envíos", url: "clientes-top",
    filtros: [{ n: "minEnvios", e: "Mínimo de envíos", t: "number" }],
    cols: [["nombre", "Cliente"], ["departamento", "Departamento"], ["totalEnvios", "Envíos"], ["costoAcumulado", "Costo acumulado"]] },
  { titulo: "Repartidores con alto volumen de entregas", url: "repartidores-top",
    filtros: [{ n: "minEntregados", e: "Mínimo de entregados", t: "number" }],
    cols: [["nombre", "Repartidor"], ["vehiculo", "Vehículo"], ["zona", "Zona"], ["entregados", "Entregados"]] }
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
const cache = { clientes: [], repartidores: [], envios: [], rutas: [] };
let listo = false, vista = "inicio", filtro = "", orden = { k: null, d: 1 }, visibles = [];

const nombreRef = (r, id) => (cache[r].find((x) => x._id === id) || {}).nombre || id || "";
const plano = (v) => Array.isArray(v) ? v.join(", ")
  : v && typeof v === "object" ? Object.values(v).filter((x) => x !== "" && x != null).join(", ") : String(v ?? "");
const txt = (c, v) => c.t === "ref" ? nombreRef(c.ref, v) : c.t === "date" ? String(v ?? "").slice(0, 10) : plano(v);
const val = (c, x) => c.t === "number" ? Number(x[c.n]) || 0 : txt(c, x[c.n]).toLowerCase();

const claves = (c, ent) => {
  const m = cache[ent].find((x) => x[c.n] && typeof x[c.n] === "object");
  return m ? Object.keys(m[c.n]) : c.def;
};

function campoHTML(c, requerido, ent) {
  const req = requerido ? "required" : "";
  if (c.t === "obj") {
    return claves(c, ent).map((k) => `<label>${c.e}: ${esc(k)}<input type="text" name="${c.n}.${esc(k)}"></label>`).join("");
  }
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

function barraProgreso(estado) {
  const e = String(estado || "").toLowerCase();
  if (e === "devuelto") {
    return `<div class="prog-wrap devuelto"><span class="prog-tag">↩ Devuelto</span></div>`;
  }
  const pasos = ["pendiente", "en ruta", "entregado"];
  const idx = pasos.indexOf(e);
  return `<div class="prog-wrap" data-a="ciclo" title="Clic para avanzar estado">${
    pasos.map((p, i) => {
      const cls = i < idx ? "done" : i === idx ? "current" : "";
      return `${i > 0 ? `<div class="prog-line${i <= idx ? " done" : ""}"></div>` : ""}` +
        `<div class="prog-step"><div class="prog-dot ${cls}"></div><div class="prog-label ${cls}">${p}</div></div>`;
    }).join("")
  }</div>`;
}

function celda(c, x) {
  const v = x[c.n];
  if (c.n === "estado") {
    if (vista === "envios") return barraProgreso(v);
    return `<button class="pill ${slug(v)}" data-a="sw" title="Clic para cambiar el estado">${esc(v)}</button>`;
  }
  if (c.n === "zona") {
    return v
      ? `<span class="zona-badge" data-a="zona-edit" data-id="${esc(x._id)}">${esc(v)}</span>`
      : `<span class="zona-vacia" data-a="zona-edit" data-id="${esc(x._id)}">+ Asignar zona</span>`;
  }
  if (c.n === "costo") return money(v);
  return esc(txt(c, v));
}

const cb = (k, v) => /^(costo|monto|costoAcumulado)$/.test(k) ? money(v)
  : k === "estado" ? `<span class="pill ${slug(v)}">${esc(v)}</span>`
  : /^fecha/.test(k) ? esc(String(v ?? "").slice(0, 10)) : esc(plano(v));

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
  const disp = r.filter((x) => /^activo$/i.test(x.estado)).length;

  const ahora = Date.now();
  const alertas = v
    .filter((x) => /^pendiente$/i.test(x.estado) && !isNaN(new Date(x.fecha_envio)) && (ahora - new Date(x.fecha_envio).getTime()) > 3 * 86400000)
    .sort((a, b) => new Date(a.fecha_envio) - new Date(b.fecha_envio))
    .slice(0, 5);

  const repMap = {};
  v.filter((x) => /^entregado$/i.test(x.estado)).forEach((x) => { if (x.repartidor_id) repMap[x.repartidor_id] = (repMap[x.repartidor_id] || 0) + 1; });
  const topRep = Object.entries(repMap).sort((a, b) => b[1] - a[1]).slice(0, 3)
    .map(([id, n]) => ({ ...(cache.repartidores.find((x) => x._id === id) || {}), entregas: n }));

  const iniciales = (n) => String(n || "?").split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  const kpi = (t, n, sub, href, m, alerta) =>
    `<a class="kpi${alerta ? " kpi-alerta" : ""}" href="${href}"><span>${t}</span><b data-n="${n}" ${m ? 'data-m="1"' : ""}>0</b><small>${sub}</small></a>`;

  $("#vista").innerHTML = `
    <div class="kpis">
      ${kpi("Clientes", c.length, "Registrados", "#clientes")}
      ${kpi("Repartidores", r.length, `${disp} activos`, "#repartidores")}
      ${kpi("Envíos", v.length, `${v.filter((x) => /^pendiente$/i.test(x.estado)).length} pendientes`, "#envios")}
      ${kpi("Atención requerida", alertas.length, "Envíos +3 días pendiente", "#envios", false, alertas.length > 0)}
    </div>
    <div class="dos">
      <section class="panel">
        <h2>⚠ Envíos pendientes hace más de 3 días</h2>
        ${alertas.length
          ? alertas.map((x) => {
              const dias = Math.floor((ahora - new Date(x.fecha_envio).getTime()) / 86400000);
              return `<div class="alerta-item"><div class="alerta-dot"></div><div class="alerta-txt"><strong>${esc(x.codigo_rastreo || x._id)}</strong> — ${esc(nombreRef("clientes", x.cliente_id))}</div><span class="alerta-dias">${dias}d</span></div>`;
            }).join("")
          : '<p class="suave" style="padding:.5rem 0">Sin alertas activas ✓</p>'}
      </section>
      <section class="panel">
        <h2>🏆 Top repartidores</h2>
        ${topRep.length
          ? topRep.map((rep) => `
            <div class="rep-item">
              <div class="rep-avatar">${esc(iniciales(rep.nombre))}</div>
              <div class="rep-info">
                <strong>${esc(rep.nombre || "(sin nombre)")}</strong>
                <span>${esc([rep.vehiculo, rep.zona].filter(Boolean).join(" · ") || "—")}</span>
              </div>
              <div class="rep-count">${rep.entregas}</div>
            </div>`).join("")
          : '<p class="suave" style="padding:.5rem 0">Sin entregas registradas</p>'}
      </section>
    </div>
    <p class="atajos"><span><kbd>N</kbd> nuevo registro</span><span><kbd>/</kbd> buscar</span><span><kbd>1</kbd> a <kbd>5</kbd> cambiar de sección</span><span><kbd>Esc</kbd> cerrar formulario</span></p>`;
  document.querySelectorAll("[data-n]").forEach(contar);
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
  $("#campos").innerHTML = e.campos.map((c) => campoHTML(c, !c.o, clave)).join("");
  $("#fErr").textContent = "";
  for (const c of e.campos) {
    if (c.t === "obj") {
      for (const k of claves(c, clave)) f.elements[`${c.n}.${k}`].value = x?.[c.n]?.[k] ?? "";
      continue;
    }
    const el = f.elements[c.n];
    if (x) {
      const v = c.t === "date" ? String(x[c.n] ?? "").slice(0, 10) : (x[c.n] ?? "");
      if (c.t === "select" && v && ![...el.options].some((o) => o.value === v)) el.add(new Option(v, v));
      el.value = v;
    } else if (c.hoy) {
      el.value = new Date().toISOString().slice(0, 10);
    }
  }
  $("#modal").showModal();
}

async function enviar(ev) {
  ev.preventDefault();
  const f = ev.currentTarget, k = f.dataset.k, id = f.dataset.id, e = ENT[k], d = {};
  for (const c of e.campos) {
    if (c.t === "obj") {
      d[c.n] = Object.fromEntries(claves(c, k).map((s) => [s, f.elements[`${c.n}.${s}`].value.trim()]));
      continue;
    }
    const el = f.elements[c.n];
    d[c.n] = c.t === "number" ? (el.value === "" ? "" : Number(el.value)) : el.value.trim();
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
    const i = CICLO.findIndex((s) => s.toLowerCase() === String(x.estado).toLowerCase());
    patch("envios", id, { estado: CICLO[(i + 1) % CICLO.length] });
  } else if (a === "zona-edit") {
    const eid = b.dataset.id;
    const xr = cache.repartidores.find((i) => i._id === eid);
    const td = b.closest("td");
    const prevHTML = td.innerHTML;
    let cancelado = false;
    td.innerHTML = `<div class="zona-edit-wrap"><input class="zona-input" type="text" value="${esc(xr?.zona || "")}" placeholder="Zona" maxlength="60"><button class="zona-cancel ic">✕</button></div>`;
    const inp = td.querySelector(".zona-input");
    inp.focus(); inp.select();
    const guardar = async () => {
      const val = inp.value.trim();
      td.innerHTML = prevHTML;
      await patch("repartidores", eid, { zona: val });
      filas();
    };
    inp.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") { ev.preventDefault(); guardar(); }
      if (ev.key === "Escape") { cancelado = true; td.innerHTML = prevHTML; }
    });
    inp.addEventListener("blur", () => { if (!cancelado) setTimeout(guardar, 150); });
    td.querySelector(".zona-cancel").addEventListener("mousedown", () => { cancelado = true; });
    td.querySelector(".zona-cancel").addEventListener("click", () => { td.innerHTML = prevHTML; });
  } else if (a === "sw") {
    patch("repartidores", id, { estado: /^activo$/i.test(cache.repartidores.find((i) => i._id === id).estado) ? "inactivo" : "activo" });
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

/* ---------- Inicio ---------- */
async function cargar() {
  $("#vista").innerHTML = '<div class="esq"></div><div class="esq"></div><div class="esq"></div>';
  try {
    const [c, r, v, ru] = await Promise.all([...Object.keys(ENT), "rutas"].map((k) => api(`/api/${k}`)));
    Object.assign(cache, { clientes: c, repartidores: r, envios: v, rutas: ru });
    listo = true;
    ir();
  } catch (err) {
    $("#vista").innerHTML = `<div class="panel centro"><h2>No se pudieron cargar los datos</h2><p class="suave">${esc(err.message)}</p><button class="prim" data-a="reintentar">Reintentar</button></div>`;
  }
}

addEventListener("hashchange", ir);
ir();
cargar();
