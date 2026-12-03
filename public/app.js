"use strict";

// Catálogos compartidos con el servidor (public/catalogos.js)
const { DEPARTAMENTOS, ESTADOS_ENVIO: ESTADOS, ESTADOS_REPARTIDOR, ESTADOS_PAGO, METODOS_PAGO, VELOCIDADES, VELOCIDAD_DEFECTO, clave } = window.Catalogos;
const CICLO = ["pendiente", "en ruta", "entregado"];
const VISTAS = ["inicio", "clientes", "repartidores", "envios", "rutas", "busquedas"];
const opDeptos = (vacio) => [["", vacio], ...DEPARTAMENTOS];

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
    { n: "zona", e: "Zona (departamento)", t: "select", op: () => opDeptos("Sin asignar"), o: 1 },
    { n: "estado", e: "Estado", t: "select", op: ESTADOS_REPARTIDOR }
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
  ] },
  // Rutas usa su propia vista (tarjetas) y formulario (planificador); estos campos sirven para CSV y búsqueda
  rutas: { s: "ruta", f: 1, p: "Rutas", campos: [
    { n: "nombre", e: "Nombre", t: "text" },
    { n: "departamento_cubierto", e: "Departamento", t: "text" },
    { n: "repartidor_id", e: "Repartidor", t: "ref", ref: "repartidores", o: 1 },
    { n: "municipios", e: "Municipios", t: "lista", o: 1 },
    { n: "kilometraje_aprox", e: "Distancia (km)", t: "number", o: 1 },
    { n: "tiempo_estimado_min", e: "Tiempo (min)", t: "number", o: 1 }
  ] }
};

// Género gramatical: "Nuevo cliente" / "Nueva ruta", "el envío" / "la ruta"
const nuevo = (e) => `${e.f ? "Nueva" : "Nuevo"} ${e.s}`;
const art = (e) => `${e.f ? "la" : "el"} ${e.s}`;

// Qué documentos referencian a cada entidad (se valida también en el servidor)
const USOS = {
  clientes: [["envios", "cliente_id", "envío"]],
  repartidores: [["envios", "repartidor_id", "envío"], ["rutas", "repartidor_id", "ruta"]],
  rutas: [["envios", "ruta_id", "envío"]]
};
const plural = (n, palabra) => `${n} ${palabra}${n === 1 ? "" : "s"}`;

const BUS = [
  { titulo: "Envíos pendientes o en ruta", url: "envios",
    filtros: [
      { n: "estado", e: "Estado", t: "select", op: [["", "Pendiente y en ruta"], "pendiente", "en ruta"] },
      { n: "departamento", e: "Departamento", t: "select", op: () => opDeptos("Todos") },
      { n: "costoMin", e: "Costo mínimo", t: "number" },
      { n: "costoMax", e: "Costo máximo", t: "number" }
    ],
    cols: [["codigo_rastreo", "Código"], ["destino", "Destino"], ["estado", "Estado"], ["costo", "Costo"], ["fecha_envio", "Fecha de envío"]] },
  { titulo: "Repartidores disponibles por zona", url: "repartidores-disponibles",
    filtros: [
      { n: "disponible", e: "Disponibilidad", t: "select", op: [["true", "Activos"], ["false", "No activos"]] },
      { n: "zona", e: "Zona (departamento)", t: "select", op: () => opDeptos("Todas") }
    ],
    cols: [["nombre", "Nombre"], ["vehiculo", "Vehículo"], ["estado", "Estado"], ["zona", "Zona"]] },
  { titulo: "Pagos que requieren revisión", url: "pagos-revision",
    filtros: [
      { n: "estado", e: "Estado", t: "select", op: [["", "Pendientes y fallidos"], ...ESTADOS_PAGO] },
      { n: "metodo", e: "Método de pago", t: "select", op: [["", "Todos"], ...METODOS_PAGO] },
      { n: "montoMin", e: "Monto mínimo", t: "number" },
      { n: "montoMax", e: "Monto máximo", t: "number" }
    ],
    cols: [["envio", "Envío"], ["cliente", "Cliente"], ["monto", "Monto"], ["metodo_pago", "Método"], ["estado", "Estado"], ["fecha_pago", "Fecha"]] },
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
const par = (o) => (Array.isArray(o) ? o : [o, o]);
const retardo = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const opc = (m, d) => ({ method: m, headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) });

async function api(url, o) {
  const r = await fetch(url, o);
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Error en la solicitud");
  return d;
}

// Acciones diferidas (p. ej. borrados con "Deshacer") que deben ejecutarse aunque se cierre la página
const pendientes = new Set();
addEventListener("pagehide", () => { for (const cerrar of [...pendientes]) cerrar(false); });

function toast(msg, op = {}) {
  const t = document.createElement("div");
  t.className = "toast";
  t.innerHTML = `<span>${esc(msg)}</span>${op.deshacer ? "<button>Deshacer</button>" : ""}`;
  $("#toasts").append(t);
  let hecho = false;
  const cerrar = (undo) => {
    if (hecho) return;
    hecho = true;
    pendientes.delete(cerrar);
    clearTimeout(id);
    t.classList.add("sale");
    setTimeout(() => t.remove(), 250);
    if (undo) op.deshacer(); else if (op.expira) op.expira();
  };
  const id = setTimeout(() => cerrar(false), op.deshacer ? 5000 : 2500);
  if (op.expira) pendientes.add(cerrar);
  $("button", t)?.addEventListener("click", () => cerrar(true));
}

/* ---------- Datos ---------- */
const cache = { clientes: [], repartidores: [], envios: [], rutas: [] };
let listo = false, vista = "inicio", filtro = "", orden = { k: null, d: 1 }, visibles = [];
let filtroSig = ""; // filtro que se aplica al entrar a la siguiente vista (p. ej. "Ver envíos" de una ruta)

const buscarRef = (r, id) => id ? cache[r].find((x) => String(x._id) === String(id)) : undefined;
const nombreRef = (r, id) => buscarRef(r, id)?.nombre || id || "";
const plano = (v) => Array.isArray(v) ? v.join(", ")
  : v && typeof v === "object" ? Object.values(v).filter((x) => x !== "" && x != null).join(", ") : String(v ?? "");
const txt = (c, v) => c.t === "ref" ? nombreRef(c.ref, v) : c.t === "date" ? String(v ?? "").slice(0, 10) : plano(v);
const val = (c, x) => c.t === "number" ? Number(x[c.n]) || 0 : txt(c, x[c.n]).toLowerCase();

const claves = (c, ent) => {
  const m = cache[ent].find((x) => x[c.n] && typeof x[c.n] === "object");
  return m ? [...new Set([...c.def, ...Object.keys(m[c.n])])] : c.def;
};

function campoHTML(c, requerido, ent) {
  const req = requerido ? "required" : "";
  if (c.t === "obj") {
    // El subcampo "departamento" se elige de la lista para evitar errores de tildes o departamentos inexistentes
    return claves(c, ent).map((k) => k === "departamento"
      ? `<label>${c.e}: ${esc(k)}<select name="${c.n}.${esc(k)}">${opDeptos("Seleccione").map((o) => { const [v, l] = par(o); return `<option value="${esc(v)}">${esc(l)}</option>`; }).join("")}</select></label>`
      : `<label>${c.e}: ${esc(k)}<input type="text" name="${c.n}.${esc(k)}"></label>`).join("");
  }
  let ctrl;
  if (c.t === "ref") {
    ctrl = `<select name="${c.n}" ${req}><option value="">Seleccione</option>${cache[c.ref].map((x) => `<option value="${esc(x._id)}">${esc(x.nombre)}</option>`).join("")}</select>`;
  } else if (c.t === "select") {
    const ops = typeof c.op === "function" ? c.op() : c.op;
    ctrl = `<select name="${c.n}">${ops.map((o) => { const [v, l] = par(o); return `<option value="${esc(v)}">${esc(l)}</option>`; }).join("")}</select>`;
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
      return `${i > 0 ? `<div class="prog-line${i <= idx ? " done" : ""}" data-i="${i - 1}"></div>` : ""}` +
        `<div class="prog-step" data-i="${i}"><div class="prog-dot ${cls}"></div><div class="prog-label ${cls}">${p}</div></div>`;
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
  filtro = filtroSig;
  filtroSig = "";
  orden = { k: null, d: 1 };
  document.querySelectorAll("#menu a").forEach((a) => a.classList.toggle("activo", a.dataset.v === vista));
  $("#titulo").textContent = vista in ENT ? ENT[vista].p : vista === "busquedas" ? "Búsquedas" : "Resumen";
  $("#acciones").innerHTML = vista in ENT ? `<button class="prim" data-a="nuevo">+ ${nuevo(ENT[vista])} <kbd>N</kbd></button>` : "";
  pintar();
}

function pintar() {
  if (!listo) return;
  if (vista === "inicio") vistaInicio();
  else if (vista === "busquedas") vistaBusquedas();
  else if (vista === "rutas") vistaRutas();
  else vistaEntidad();
  badges();
}

function badges() {
  for (const k of Object.keys(ENT)) $(`#b-${k}`).textContent = cache[k].length || "";
}

function refrescar() {
  if (vista === "rutas") vistaRutas();
  else if (vista in ENT) filas();
  badges();
}

/* ---------- Resumen ---------- */
function contar(el) {
  const fin = Number(el.dataset.n), m = el.dataset.m;
  const f = (v) => m ? money(v) : Math.round(v).toLocaleString("es-SV");
  if (document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = f(fin); return; }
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
    .map(([id, n]) => {
      const rep = buscarRef("repartidores", id);
      return rep ? { ...rep, entregas: n } : { nombre: `(repartidor no encontrado: ${id})`, huerfano: true, entregas: n };
    });

  const kpi = (t, n, sub, href, m, alerta) =>
    `<a class="kpi${alerta ? " kpi-alerta" : ""}" href="${href}"><span>${t}</span><b data-n="${n}" ${m ? 'data-m="1"' : ""}>0</b><small>${sub}</small></a>`;

  $("#vista").innerHTML = `
    <div class="kpis">
      ${kpi("Clientes", c.length, "Registrados", "#clientes")}
      ${kpi("Repartidores", r.length, `${disp} activos`, "#repartidores")}
      ${kpi("Rutas", cache.rutas.length, `${new Set(cache.rutas.map((x) => x.departamento_cubierto).filter(Boolean)).size} de ${DEPARTAMENTOS.length} departamentos`, "#rutas")}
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
              <div class="rep-avatar">${rep.huerfano ? "?" : esc(iniciales(rep.nombre))}</div>
              <div class="rep-info">
                <strong>${esc(rep.nombre || "(sin nombre)")}</strong>
                <span>${esc([rep.vehiculo, rep.zona].filter(Boolean).join(" · ") || "—")}</span>
              </div>
              <div class="rep-count">${rep.entregas}</div>
            </div>`).join("")
          : '<p class="suave" style="padding:.5rem 0">Sin entregas registradas</p>'}
      </section>
    </div>
    <p class="atajos"><span><kbd>N</kbd> nuevo registro</span><span><kbd>/</kbd> buscar</span><span><kbd>1</kbd> a <kbd>6</kbd> cambiar de sección</span><span><kbd>Esc</kbd> cerrar formulario</span></p>`;
  document.querySelectorAll("[data-n]").forEach(contar);
}

/* ---------- CRUD ---------- */
function vistaEntidad() {
  const e = ENT[vista];
  $("#vista").innerHTML = `
    <div class="herramientas">
      <input id="q" type="search" placeholder="Buscar en ${e.p.toLowerCase()} (tecla /)" aria-label="Buscar" value="${esc(filtro)}">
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
  $("#cuerpo").innerHTML = l.map((x, i) => `<tr data-id="${esc(x._id)}" style="--i:${Math.min(i, 12)}">${e.campos.map((c) => `<td data-label="${esc(c.e)}">${celda(c, x)}</td>`).join("")}<td class="acc"><button class="ic" data-a="editar">Editar</button><button class="ic mal" data-a="eliminar">Eliminar</button></td></tr>`).join("")
    || `<tr><td class="vacio" colspan="${e.campos.length + 1}">${q ? "Nada coincide con la búsqueda" : "Aún no hay registros. Presione N para crear el primero."}</td></tr>`;
  $("#cuenta").textContent = `${l.length} de ${todos.length}`;
  document.querySelectorAll("th[data-k]").forEach((th) => { th.dataset.o = th.dataset.k === orden.k ? (orden.d > 0 ? "asc" : "desc") : ""; });
}

function abrirForm(clave, id) {
  if (clave === "rutas") return abrirRuta(id);
  const e = ENT[clave], x = id ? cache[clave].find((i) => i._id === id) : null, f = $("#form");
  f.dataset.k = clave;
  f.dataset.id = id || "";
  $("#fTitulo").textContent = x ? `Editar ${e.s}` : nuevo(e);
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
      // Un valor heredado fuera de la lista de zonas no se ofrece (el servidor lo rechazaría): queda "Sin asignar"
      if (c.t === "select" && v && c.n !== "zona" && ![...el.options].some((o) => o.value === v)) el.add(new Option(v, v));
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
  if (k === "rutas") return enviarRuta(f, id);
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
      // Replica en caché lo que hace el servidor: los vacíos se eliminan
      const x = cache[k].find((i) => i._id === id);
      for (const [c, v] of Object.entries(d)) {
        if (v === "") delete x[c];
        else if (typeof v === "object") {
          const o = { ...(x[c] && typeof x[c] === "object" ? x[c] : {}), ...v };
          x[c] = Object.fromEntries(Object.entries(o).filter(([, s]) => s !== ""));
        } else x[c] = v;
      }
    } else {
      cache[k].unshift(await api(`/api/${k}`, opc("POST", d)));
    }
    $("#modal").close();
    refrescar();
    toast(id ? "Cambios guardados" : `Se creó ${art(e)}`);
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
  // Verificación inmediata con los datos en memoria; el servidor vuelve a validarlo
  const uso = (USOS[clave] || []).map(([c, campo, et]) => [cache[c].filter((x) => String(x[campo]) === String(id)).length, et]).filter(([n]) => n);
  if (uso.length) { toast(`No se puede eliminar: tiene ${uso.map(([n, et]) => plural(n, et)).join(" y ")} ${uso.length === 1 && uso[0][0] === 1 ? "asociado" : "asociados"}`); return; }
  const l = cache[clave], i = l.findIndex((x) => x._id === id), x = l[i];
  l.splice(i, 1);
  refrescar();
  toast(`Se eliminó ${art(ENT[clave])}`, {
    deshacer: () => { l.splice(i, 0, x); refrescar(); },
    expira: () => api(`/api/${clave}/${id}`, { method: "DELETE", keepalive: true }).catch((e) => { l.splice(i, 0, x); refrescar(); toast(e.message); })
  });
}

/* ---------- Rutas: planificador ---------- */
let rtDepto = ""; // filtro por departamento (desde el mapa de cobertura o el selector)

const activo = (r) => /^activo$/i.test(r?.estado);
const iniciales = (n) => String(n || "?").split(" ").filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
const duracion = (min) => {
  const m = Math.round(Number(min) || 0);
  return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`;
};
const velocidad = (vehiculo) => VELOCIDADES[clave(vehiculo || "")] || VELOCIDAD_DEFECTO;
const rutasDe = (repId) => cache.rutas.filter((x) => String(x.repartidor_id) === String(repId));
const enviosDe = (rutaId) => cache.envios.filter((x) => String(x.ruta_id) === String(rutaId));

// Problemas detectados en una ruta, para avisar antes de que afecten las entregas
function alertasRuta(x) {
  const rep = buscarRef("repartidores", x.repartidor_id), a = [];
  if (!x.repartidor_id) a.push("Sin repartidor");
  else if (!rep) a.push("Repartidor no existe");
  else {
    if (!activo(rep)) a.push("Repartidor inactivo");
    if (rep.zona && x.departamento_cubierto && rep.zona !== x.departamento_cubierto) a.push(`Fuera de zona (${rep.zona})`);
  }
  if (!(x.municipios || []).length) a.push("Sin municipios");
  return a;
}

// Municipios ya conocidos de un departamento (rutas, clientes y envíos), para sugerirlos
function municipiosDe(depto) {
  const s = new Map();
  const add = (m) => { if (m && String(m).trim()) s.set(clave(m), String(m).trim()); };
  cache.rutas.filter((x) => x.departamento_cubierto === depto).forEach((x) => (x.municipios || []).forEach(add));
  cache.clientes.filter((x) => x.direccion?.departamento === depto).forEach((x) => add(x.direccion.municipio));
  cache.envios.filter((x) => x.destino?.departamento === depto).forEach((x) => add(x.destino.municipio));
  return [...s.values()].sort((a, b) => a.localeCompare(b, "es"));
}

// Ranking de repartidores para un departamento: activos de la zona con menos rutas primero
function rankingRepartidores(depto, rutaId) {
  const carga = (r) => rutasDe(r._id).filter((x) => x._id !== rutaId).length;
  const lista = cache.repartidores.map((r) => ({ r, n: carga(r), zona: !!depto && r.zona === depto, ok: activo(r) }));
  lista.sort((a, b) => (b.ok - a.ok) || (b.zona - a.zona) || (a.n - b.n) || String(a.r.nombre).localeCompare(String(b.r.nombre), "es"));
  return lista;
}

function vistaRutas() {
  const deptos = DEPARTAMENTOS.map((d) => ({ d, n: cache.rutas.filter((x) => x.departamento_cubierto === d).length }));
  const max = Math.max(1, ...deptos.map((x) => x.n));
  const cubiertos = deptos.filter((x) => x.n).length;
  const km = cache.rutas.reduce((s, x) => s + (Number(x.kilometraje_aprox) || 0), 0);
  const conAlerta = cache.rutas.filter((x) => alertasRuta(x).length).length;

  $("#vista").innerHTML = `
    <div class="kpis">
      <div class="kpi"><span>Rutas</span><b>${cache.rutas.length}</b><small>${cache.rutas.filter((x) => x.repartidor_id).length} con repartidor</small></div>
      <div class="kpi"><span>Cobertura</span><b>${cubiertos}/${DEPARTAMENTOS.length}</b><small>departamentos con ruta</small></div>
      <div class="kpi"><span>Distancia total</span><b>${km.toLocaleString("es-SV")} km</b><small>suma de todas las rutas</small></div>
      <div class="kpi${conAlerta ? " kpi-alerta" : ""}"><span>Requieren atención</span><b>${conAlerta}</b><small>rutas con avisos</small></div>
    </div>
    <section class="panel rt-mapa">
      <div class="cab"><h2>Cobertura por departamento</h2><span class="suave">Clic para filtrar · los vacíos se pueden crear al instante</span></div>
      <div class="rt-deptos">${deptos.map(({ d, n }) => `
        <button type="button" class="rt-depto${n ? "" : " vacio-d"}${rtDepto === d ? " sel" : ""}" data-a="rt-depto" data-depto="${esc(d)}" style="--w:${n / max}"
          title="${n ? `${n} ruta${n === 1 ? "" : "s"} en ${esc(d)}` : `Crear la primera ruta en ${esc(d)}`}">
          <span>${esc(d)}</span><b>${n || "+"}</b>
        </button>`).join("")}
      </div>
    </section>
    <div class="herramientas">
      <input id="q" type="search" placeholder="Buscar ruta, municipio o repartidor (tecla /)" aria-label="Buscar rutas" value="${esc(filtro)}">
      <select id="rt-f-depto" aria-label="Filtrar por departamento">${opDeptos("Todos los departamentos").map((o) => {
        const [v, l] = par(o); return `<option value="${esc(v)}"${v === rtDepto ? " selected" : ""}>${esc(l)}</option>`;
      }).join("")}</select>
      <span id="cuenta" class="suave"></span>
      <button class="sec" data-a="csv">Exportar CSV</button>
    </div>
    <div id="rt-lista" class="rt-grid entra"></div>`;
  $("#rt-f-depto").addEventListener("change", (ev) => { rtDepto = ev.target.value; vistaRutas(); });
  listaRutas();
  setTimeout(() => $("#rt-lista")?.classList.remove("entra"), 700);
}

function listaRutas() {
  const cont = $("#rt-lista");
  if (!cont) return;
  const q = clave(filtro);
  const l = cache.rutas.filter((x) => (!rtDepto || x.departamento_cubierto === rtDepto) && (!q || clave([
    x.nombre, x.departamento_cubierto, ...(x.municipios || []), nombreRef("repartidores", x.repartidor_id)
  ].join(" ")).includes(q)));
  visibles = l;
  $("#cuenta").textContent = `${l.length} de ${cache.rutas.length}`;
  cont.innerHTML = l.map(tarjetaRuta).join("") || `<div class="panel centro"><h2>${cache.rutas.length ? "Ninguna ruta coincide" : "Aún no hay rutas"}</h2>
    <p class="suave">${rtDepto ? `No hay rutas en ${esc(rtDepto)}.` : "Cree la primera ruta para empezar a asignar envíos."}</p>
    <button class="prim" data-a="rt-nueva" data-depto="${esc(rtDepto)}">+ Nueva ruta${rtDepto ? ` en ${esc(rtDepto)}` : ""}</button></div>`;
}

function tarjetaRuta(x, i) {
  const rep = buscarRef("repartidores", x.repartidor_id);
  const al = alertasRuta(x);
  const munis = x.municipios || [];
  const env = enviosDe(x._id);
  const cuenta = Object.fromEntries(ESTADOS.map((e) => [e, env.filter((v) => clave(v.estado) === clave(e)).length]));
  const km = Number(x.kilometraje_aprox) || 0, min = Number(x.tiempo_estimado_min) || 0;
  const vel = km && min ? Math.round(km / (min / 60)) : 0;
  return `
  <article class="rt-card${al.length ? " con-alerta" : ""}" data-id="${esc(x._id)}" style="--i:${Math.min(i, 12)}">
    <header>
      <div><h3>${esc(x.nombre)}</h3><span class="zona-badge">${esc(x.departamento_cubierto || "Sin departamento")}</span></div>
    </header>
    ${al.length ? `<ul class="rt-alertas">${al.map((a) => `<li>⚠ ${esc(a)}</li>`).join("")}</ul>` : ""}
    <div class="rep-item rt-rep">
      <div class="rep-avatar${rep ? "" : " vacio-a"}">${rep ? esc(iniciales(rep.nombre)) : "?"}</div>
      <div class="rep-info"><strong>${esc(rep?.nombre || "Sin repartidor asignado")}</strong>
        <span>${rep ? esc([rep.vehiculo, rep.zona && `zona ${rep.zona}`, activo(rep) ? "activo" : "inactivo"].filter(Boolean).join(" · ")) : "Edite la ruta para asignar uno"}</span></div>
    </div>
    <div class="rt-munis">${munis.slice(0, 6).map((m) => `<span class="chip">${esc(m)}</span>`).join("")}${munis.length > 6 ? `<span class="chip mas" title="${esc(munis.slice(6).join(", "))}">+${munis.length - 6}</span>` : ""}${munis.length ? "" : '<span class="suave">Sin municipios</span>'}</div>
    <dl class="rt-datos">
      <div><dt>Distancia</dt><dd>${km ? `${km.toLocaleString("es-SV")} km` : "—"}</dd></div>
      <div><dt>Tiempo</dt><dd>${min ? duracion(min) : "—"}</dd></div>
      <div><dt>Promedio</dt><dd>${vel ? `${vel} km/h` : "—"}</dd></div>
      <div><dt>Paradas</dt><dd>${munis.length}</dd></div>
    </dl>
    <div class="rt-carga" title="Envíos asignados a esta ruta">
      <div class="rt-barra">${env.length ? ESTADOS.map((e) => cuenta[e] ? `<i class="${slug(e)}" style="flex:${cuenta[e]}" title="${cuenta[e]} ${e}"></i>` : "").join("") : ""}</div>
      <small>${env.length ? ESTADOS.filter((e) => cuenta[e]).map((e) => `${cuenta[e]} ${e}`).join(" · ") : "Sin envíos asignados"}</small>
    </div>
    <footer>
      <button class="sec peq" data-a="rt-envios" ${env.length ? "" : "disabled"}>Ver ${plural(env.length, "envío")} →</button>
      <span class="rt-menu"><button class="ic" data-a="editar">Editar</button><button class="ic" data-a="rt-duplicar" title="Crear una ruta nueva a partir de esta">Duplicar</button><button class="ic mal" data-a="eliminar">Eliminar</button></span>
    </footer>
  </article>`;
}

const buscarRutas = retardo(() => listaRutas(), 120);

function accionRuta(a, b, id) {
  if (a === "rt-depto") {
    const d = b.dataset.depto;
    // Departamento sin rutas: abrir directamente el planificador para ese departamento
    if (!cache.rutas.some((x) => x.departamento_cubierto === d)) return abrirRuta(null, { departamento_cubierto: d });
    rtDepto = rtDepto === d ? "" : d;
    vistaRutas();
  } else if (a === "rt-nueva") abrirRuta(null, { departamento_cubierto: b.dataset.depto || "" });
  else if (a === "rt-duplicar") {
    const x = buscarRef("rutas", id);
    abrirRuta(null, { ...x, nombre: `${x.nombre} (copia)` });
  } else if (a === "rt-envios") {
    filtroSig = buscarRef("rutas", id)?.nombre || "";
    location.hash = "#envios";
  } else if (a === "rt-asignar") {
    const sel = $("#form").elements.repartidor_id;
    sel.value = b.dataset.rep;
    sel.dispatchEvent(new Event("change", { bubbles: true }));
  } else if (a === "rt-estimar") {
    $("#form").elements.tiempo_estimado_min.value = b.dataset.min;
    actualizarPlan();
  } else if (a === "rt-chip-add") {
    agregarChips(b.dataset.m);
  } else if (a === "rt-chip-del") {
    plan.chips = plan.chips.filter((m) => m !== b.dataset.m);
    pintarChips();
  }
}

/* Formulario planificador */
const plan = { chips: [], id: "", nombreAuto: "" };

function abrirRuta(id, base = {}) {
  const x = id ? buscarRef("rutas", id) : base, f = $("#form");
  f.dataset.k = "rutas";
  f.dataset.id = id || "";
  plan.id = id || "";
  plan.chips = [...(x.municipios || [])];
  plan.nombreAuto = "";
  $("#fTitulo").textContent = id ? "Editar ruta" : "Nueva ruta";
  $("#fErr").textContent = "";
  $("#campos").innerHTML = `
    <label class="ancho">Nombre de la ruta<input name="nombre" required maxlength="80" placeholder="Ej. Ruta San Miguel Centro"></label>
    <label>Departamento<select name="departamento_cubierto" required>${opDeptos("Seleccione").map((o) => { const [v, l] = par(o); return `<option value="${esc(v)}">${esc(l)}</option>`; }).join("")}</select></label>
    <label>Repartidor<select name="repartidor_id"></select></label>
    <div class="ancho rt-sug" id="rt-sug" aria-live="polite"></div>
    <div class="ancho"><span class="lbl">Municipios / paradas <small class="suave">(Enter o coma para agregar)</small></span>
      <div class="chips-in" id="rt-chips"></div>
      <div class="rt-sugeridos" id="rt-munis-sug"></div>
    </div>
    <label>Distancia aproximada (km)<input name="kilometraje_aprox" type="number" min="0" step="any" placeholder="0"></label>
    <label>Tiempo estimado (min)<input name="tiempo_estimado_min" type="number" min="0" step="1" placeholder="0"></label>
    <div class="ancho rt-est" id="rt-est" aria-live="polite"></div>`;
  f.elements.nombre.value = x.nombre || "";
  f.elements.departamento_cubierto.value = x.departamento_cubierto || "";
  f.elements.kilometraje_aprox.value = x.kilometraje_aprox ?? "";
  f.elements.tiempo_estimado_min.value = x.tiempo_estimado_min ?? "";
  opcionesRepartidor(x.repartidor_id || "");
  pintarChips();
  actualizarPlan();

  f.elements.departamento_cubierto.addEventListener("change", () => {
    opcionesRepartidor(f.elements.repartidor_id.value);
    // Nombre sugerido mientras el usuario no haya escrito uno propio
    const d = f.elements.departamento_cubierto.value, n = f.elements.nombre;
    if (d && (!n.value || n.value === plan.nombreAuto)) n.value = plan.nombreAuto = `Ruta ${d}`;
    pintarChips();
    actualizarPlan();
  });
  for (const n of ["repartidor_id", "kilometraje_aprox", "tiempo_estimado_min"]) f.elements[n].addEventListener("input", actualizarPlan);
  f.elements.repartidor_id.addEventListener("change", actualizarPlan);
  $("#modal").showModal();
  (id ? f.elements.nombre : x.departamento_cubierto ? f.elements.nombre : f.elements.departamento_cubierto).focus();
}

function opcionesRepartidor(sel) {
  const f = $("#form"), depto = f.elements.departamento_cubierto.value;
  const rk = rankingRepartidores(depto, plan.id);
  const op = ({ r, n }) => `<option value="${esc(r._id)}">${esc(r.nombre)} — ${esc(r.vehiculo || "sin vehículo")} · ${n} ruta${n === 1 ? "" : "s"}</option>`;
  const grupo = (t, l) => l.length ? `<optgroup label="${esc(t)}">${l.map(op).join("")}</optgroup>` : "";
  f.elements.repartidor_id.innerHTML = `<option value="">Sin asignar</option>`
    + grupo(depto ? `Recomendados · zona ${depto}` : "Activos", rk.filter((x) => x.ok && (x.zona || !depto)))
    + grupo("Otros activos", depto ? rk.filter((x) => x.ok && !x.zona) : [])
    + grupo("Inactivos", rk.filter((x) => !x.ok));
  f.elements.repartidor_id.value = sel;
  if (f.elements.repartidor_id.value !== String(sel)) f.elements.repartidor_id.value = "";
}

// Recalcula sugerencia de repartidor, avisos y estimación de tiempo
function actualizarPlan() {
  const f = $("#form"), depto = f.elements.departamento_cubierto.value;
  const rep = buscarRef("repartidores", f.elements.repartidor_id.value);
  const mejor = depto ? rankingRepartidores(depto, plan.id).find((x) => x.ok && x.zona) : null;

  const avisos = [];
  if (rep && !activo(rep)) avisos.push(`${rep.nombre} está inactivo`);
  if (rep && depto && rep.zona && rep.zona !== depto) avisos.push(`${rep.nombre} trabaja en ${rep.zona}, no en ${depto}`);
  let sug = "";
  if (!depto) sug = '<span class="suave">Elija un departamento para recibir una recomendación de repartidor.</span>';
  else if (mejor && String(mejor.r._id) !== String(rep?._id)) {
    sug = `<span>★ Recomendado: <b>${esc(mejor.r.nombre)}</b> (${esc(mejor.r.vehiculo || "sin vehículo")}, zona ${esc(depto)}, ${mejor.n} ruta${mejor.n === 1 ? "" : "s"})</span>
      <button type="button" class="sec peq" data-a="rt-asignar" data-rep="${esc(mejor.r._id)}">Asignar</button>`;
  } else if (mejor) sug = `<span class="ok-t">✓ Repartidor recomendado para ${esc(depto)}</span>`;
  else sug = `<span class="suave">No hay repartidores activos con zona ${esc(depto)}.</span>`;
  $("#rt-sug").innerHTML = sug + avisos.map((a) => `<span class="aviso-t">⚠ ${esc(a)}</span>`).join("");

  const km = Number(f.elements.kilometraje_aprox.value) || 0, min = Number(f.elements.tiempo_estimado_min.value) || 0;
  const vel = velocidad(rep?.vehiculo);
  const est = km ? Math.round(km / vel * 60) : 0;
  let t = "";
  if (km) {
    t = `<span>≈ <b>${duracion(est)}</b> a ${vel} km/h${rep?.vehiculo ? ` (${esc(rep.vehiculo)})` : " (promedio)"}</span>`;
    if (est !== min) t += `<button type="button" class="sec peq" data-a="rt-estimar" data-min="${est}">Usar estimado</button>`;
    const real = min ? km / (min / 60) : 0;
    if (real > 90) t += `<span class="aviso-t">⚠ ${Math.round(real)} km/h promedio parece demasiado rápido</span>`;
  } else t = '<span class="suave">Ingrese la distancia para estimar el tiempo según el vehículo del repartidor.</span>';
  $("#rt-est").innerHTML = t;
}

function pintarChips() {
  const depto = $("#form").elements.departamento_cubierto.value;
  $("#rt-chips").innerHTML = plan.chips.map((m) => `<span class="chip">${esc(m)}<button type="button" data-a="rt-chip-del" data-m="${esc(m)}" aria-label="Quitar ${esc(m)}">×</button></span>`).join("")
    + `<input id="rt-chip-in" list="rt-dl" placeholder="${plan.chips.length ? "Agregar otro…" : "Escriba un municipio…"}" aria-label="Agregar municipio">`;
  const conocidos = depto ? municipiosDe(depto) : [];
  const faltan = conocidos.filter((m) => !plan.chips.some((c) => clave(c) === clave(m)));
  $("#rt-munis-sug").innerHTML = (faltan.length ? `<span class="suave">Sugeridos en ${esc(depto)}:</span>` : "")
    + faltan.map((m) => `<button type="button" class="chip sug" data-a="rt-chip-add" data-m="${esc(m)}">+ ${esc(m)}</button>`).join("")
    + `<datalist id="rt-dl">${faltan.map((m) => `<option value="${esc(m)}">`).join("")}</datalist>`;
  const inp = $("#rt-chip-in");
  inp.addEventListener("keydown", (ev) => {
    if ((ev.key === "Enter" || ev.key === ",") && inp.value.trim()) { ev.preventDefault(); agregarChips(inp.value); }
    else if (ev.key === "Enter") ev.preventDefault();
    else if (ev.key === "Backspace" && !inp.value && plan.chips.length) { plan.chips.pop(); pintarChips(); }
  });
  inp.addEventListener("change", () => { if (inp.value.trim() && faltan.some((m) => m === inp.value.trim())) agregarChips(inp.value); });
}

function agregarChips(texto) {
  const depto = $("#form").elements.departamento_cubierto.value, conocidos = municipiosDe(depto);
  for (let m of String(texto).split(",")) {
    m = m.trim().replace(/\s+/g, " ");
    if (!m) continue;
    m = conocidos.find((c) => clave(c) === clave(m)) || m; // usa la escritura conocida (tildes)
    if (!plan.chips.some((c) => clave(c) === clave(m))) plan.chips.push(m);
  }
  pintarChips();
  $("#rt-chip-in").focus();
}

async function enviarRuta(f, id) {
  const pendiente = $("#rt-chip-in")?.value.trim();
  if (pendiente) agregarChips(pendiente);
  const num = (n) => f.elements[n].value === "" ? "" : Number(f.elements[n].value);
  const d = {
    nombre: f.elements.nombre.value.trim(),
    departamento_cubierto: f.elements.departamento_cubierto.value,
    repartidor_id: f.elements.repartidor_id.value,
    municipios: plan.chips,
    kilometraje_aprox: num("kilometraje_aprox"),
    tiempo_estimado_min: num("tiempo_estimado_min")
  };
  try {
    if (id) {
      await api(`/api/rutas/${id}`, opc("PUT", d));
      const x = buscarRef("rutas", id);
      for (const [k, v] of Object.entries(d)) {
        if (v === "" || (Array.isArray(v) && !v.length)) delete x[k]; else x[k] = v;
      }
    } else {
      cache.rutas.unshift(await api("/api/rutas", opc("POST", d)));
    }
    $("#modal").close();
    if (vista === "rutas") vistaRutas(); else refrescar();
    badges();
    toast(id ? "Ruta actualizada" : `Se creó la ruta "${d.nombre}"`);
  } catch (err) {
    $("#fErr").textContent = err.message;
  }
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
    $("tbody", p).innerHTML = d.map((x) => `<tr>${b.cols.map(([k, l]) => `<td data-label="${esc(l)}">${cb(k, x[k])}</td>`).join("")}</tr>`).join("")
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
  const a = b.dataset.a, id = b.closest("[data-id]")?.dataset.id;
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
    let cancelado = false, hecho = false;
    const actual = xr?.zona || "";
    td.innerHTML = `<div class="zona-edit-wrap"><select class="zona-input" aria-label="Zona">${opDeptos("Sin asignar").map((o) => {
      const [v, l] = par(o); return `<option value="${esc(v)}"${v === actual ? " selected" : ""}>${esc(l)}</option>`;
    }).join("")}</select><button class="zona-cancel ic">✕</button></div>`;
    const inp = td.querySelector(".zona-input");
    inp.focus();
    inp.addEventListener("change", () => guardar());
    const guardar = () => {
      if (hecho || cancelado) return; // evita doble guardado (Enter + blur)
      hecho = true;
      const val = inp.value.trim();
      td.innerHTML = prevHTML;
      if (val !== (xr?.zona || "")) patch("repartidores", eid, { zona: val });
    };
    inp.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") { ev.preventDefault(); guardar(); }
      if (ev.key === "Escape") { ev.stopPropagation(); cancelado = true; td.innerHTML = prevHTML; }
    });
    inp.addEventListener("blur", () => { if (!cancelado) setTimeout(guardar, 150); });
    td.querySelector(".zona-cancel").addEventListener("mousedown", () => { cancelado = true; });
    td.querySelector(".zona-cancel").addEventListener("click", () => { td.innerHTML = prevHTML; });
  } else if (a.startsWith("rt-")) {
    accionRuta(a, b, id);
  } else if (a === "sw") {
    patch("repartidores", id, { estado: /^activo$/i.test(cache.repartidores.find((i) => i._id === id).estado) ? "inactivo" : "activo" });
  }
});

document.addEventListener("dblclick", (ev) => {
  const tr = ev.target.closest("tbody tr[data-id], .rt-card[data-id]");
  if (tr && !ev.target.closest("button, a, select, input")) abrirForm(vista, tr.dataset.id);
});

const buscarTxt = retardo(() => filas(), 120);
const buscarApi = retardo((p) => correr(p), 300);
document.addEventListener("input", (ev) => {
  if (ev.target.id === "q") { filtro = ev.target.value; vista === "rutas" ? buscarRutas() : buscarTxt(); }
  else if (ev.target.closest(".filtros")) buscarApi(ev.target.closest(".panel"));
});
document.addEventListener("submit", (ev) => { if (ev.target.classList.contains("filtros")) ev.preventDefault(); });

document.addEventListener("keydown", (ev) => {
  if (ev.ctrlKey || ev.metaKey || ev.altKey || $("#modal").open || /^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName)) return;
  const k = ev.key.toLowerCase();
  if (k === "/" && $("#q")) { ev.preventDefault(); $("#q").focus(); }
  else if (k === "n" && vista in ENT) { ev.preventDefault(); abrirForm(vista); }
  else if (/^[1-6]$/.test(k)) location.hash = VISTAS[k - 1];
  else if (k === "enter" && ev.target.matches("th[data-k]")) ev.target.click();
});

$("#form").addEventListener("submit", enviar);
$("#cancelar").addEventListener("click", () => $("#modal").close());
$("#modal").addEventListener("click", (ev) => { if (ev.target === ev.currentTarget) ev.currentTarget.close(); });

const rotuloTema = () => { $("#tema").textContent = document.documentElement.dataset.tema === "oscuro" ? "☀ Modo claro" : "🌙 Modo oscuro"; };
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
    const claves = Object.keys(ENT);
    const datos = await Promise.all(claves.map((k) => api(`/api/${k}`)));
    claves.forEach((k, i) => { cache[k] = datos[i]; });
    listo = true;
    ir();
  } catch (err) {
    $("#vista").innerHTML = `<div class="panel centro"><h2>No se pudieron cargar los datos</h2><p class="suave">${esc(err.message)}</p><button class="prim" data-a="reintentar">Reintentar</button></div>`;
  }
}

addEventListener("hashchange", ir);
ir();
cargar();
