# RapidExpress Redesign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rediseñar RapidExpress con tema Dark Tech Púrpura, barra de progreso en envíos, zona editable inline en repartidores y dashboard mejorado.

**Architecture:** Solo frontend — reescritura completa de `public/style.css` y modificaciones puntuales en `public/app.js`. El backend no se toca. No hay framework de tests; la verificación es visual corriendo `node server.js` y abriendo el navegador.

**Tech Stack:** Vanilla JS, Express (static), MongoDB (sin cambios en esta tarea)

---

## Archivos a modificar

| Archivo | Qué cambia |
|---|---|
| `public/style.css` | Reescritura completa — tema Dark Tech Púrpura + nuevas clases |
| `public/app.js` | `vistaInicio()`, `celda()`, nueva `barraProgreso()`, handler `zona-edit`, eliminar lógica de tema |
| `public/index.html` | Eliminar script de tema y botón `#tema` |

---

## Task 1: Reescritura completa de style.css

**Files:**
- Modify: `public/style.css` (reescritura total)

- [ ] **Step 1: Reemplazar style.css con el tema Dark Tech Púrpura**

```css
* { margin: 0; padding: 0; box-sizing: border-box; }

:root {
  --fondo: #0f172a; --panel: #1e293b; --tinta: #f1f5f9; --suave: #94a3b8; --borde: #334155;
  --ruta: #8b5cf6; --ruta-h: #7c3aed; --naranja: #f59e0b;
  --ok: #4ade80; --aviso: #f59e0b; --peligro: #f87171; --r: 12px;
  color-scheme: dark;
}

body { font: 15px/1.5 system-ui, -apple-system, sans-serif; background: var(--fondo); color: var(--tinta); display: grid; grid-template-columns: 220px 1fr; min-height: 100vh; }
a { color: inherit; text-decoration: none; }
button, input, select { font: inherit; color: inherit; }
button { cursor: pointer; }
:focus-visible { outline: 2px solid var(--ruta); outline-offset: 2px; }

/* Barra lateral */
#lateral { background: var(--fondo); border-right: 1px solid var(--borde); position: sticky; top: 0; height: 100vh; display: flex; flex-direction: column; padding: 1.25rem 0 1rem; }
.marca { display: flex; align-items: center; gap: .7rem; padding: 0 1.25rem 1.25rem; border-bottom: 1px solid var(--borde); margin-bottom: .75rem; }
.marca img { display: block; height: 32px; width: auto; opacity: .9; }
.marca strong { display: block; font-size: 1rem; letter-spacing: -.02em; line-height: 1.1; color: var(--tinta); }
.marca strong i { font-style: normal; color: var(--ruta); }
.marca strong em { font-style: normal; color: var(--naranja); }
.marca small { display: block; margin-top: .15rem; font-size: .68rem; color: var(--suave); }
#menu { display: flex; flex-direction: column; gap: .1rem; padding: 0 .75rem; }
#menu a { display: flex; justify-content: space-between; align-items: center; padding: .6rem .75rem; border-radius: 8px; color: var(--suave); font-weight: 500; font-size: .9rem; transition: background .15s, color .15s; border-left: 3px solid transparent; }
#menu a:hover { background: color-mix(in srgb, var(--tinta) 6%, transparent); color: var(--tinta); }
#menu a.activo { background: color-mix(in srgb, var(--ruta) 15%, transparent); color: var(--ruta); font-weight: 600; border-left-color: var(--ruta); }
#menu b { font-size: .7rem; font-weight: 700; color: var(--ruta); background: color-mix(in srgb, var(--ruta) 15%, transparent); padding: 1px .45rem; border-radius: 99px; }
#menu b:empty { display: none; }
.pie-lat { margin-top: auto; padding: 1rem 1.25rem 0; border-top: 1px solid var(--borde); }
.autor { font-size: .7rem; color: var(--suave); text-align: center; }

/* Contenido */
main { min-width: 0; display: flex; flex-direction: column; }
.barra { display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 1rem 1.5rem; border-bottom: 1px solid var(--borde); flex-wrap: wrap; background: var(--fondo); position: sticky; top: 0; z-index: 10; }
h1 { font-size: 1.35rem; letter-spacing: -.02em; }
h2 { font-size: .95rem; letter-spacing: -.01em; }
.suave { color: var(--suave); font-size: .88rem; }
kbd { font: 600 .68rem ui-monospace, Consolas, monospace; border: 1px solid var(--borde); border-radius: 4px; padding: 0 .3rem; color: var(--suave); background: var(--panel); }

#vista { padding: 1.5rem; }

.prim, .sec { border-radius: 8px; padding: .5rem 1rem; font-weight: 600; font-size: .9rem; transition: transform .12s, filter .15s; }
.prim { background: linear-gradient(135deg, var(--ruta), var(--ruta-h)); color: #fff; border: none; }
.prim:hover { filter: brightness(1.12); }
.sec { background: transparent; color: var(--tinta); border: 1px solid var(--borde); }
.sec:hover { background: color-mix(in srgb, var(--tinta) 6%, transparent); }
.prim:active, .sec:active { transform: scale(.97); }
.peq { padding: .2rem .6rem; font-size: .78rem; }

/* Portada */
#portada { display: none; position: relative; overflow: hidden; grid-template-columns: auto 1fr; gap: 1.5rem; align-items: center; padding: 1.5rem; background: var(--panel); border: 1px solid var(--borde); border-radius: var(--r); margin-bottom: 1.25rem; animation: sube .5s both; }
#portada::before { content: ""; position: absolute; inset: 0 0 auto 0; height: 3px; background: linear-gradient(90deg, var(--ruta), var(--naranja)); }
body:has(#menu a[data-v="inicio"].activo) #portada { display: grid; }
#portada img { display: block; height: 72px; width: auto; }
.portada-txt h2 { font-size: 1.25rem; margin-bottom: .3rem; }
.portada-txt p { color: var(--suave); margin-bottom: 1rem; max-width: 52ch; }
.portada-acc { display: flex; flex-wrap: wrap; gap: .6rem; }

/* KPIs */
.kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: .9rem; margin-bottom: 1.25rem; }
.kpi { background: var(--panel); border: 1px solid var(--borde); border-radius: var(--r); padding: 1rem 1.1rem; display: flex; flex-direction: column; gap: .2rem; transition: border-color .2s, transform .15s; cursor: pointer; }
.kpi:hover { border-color: var(--ruta); transform: translateY(-2px); }
.kpi span { font-size: .75rem; color: var(--suave); text-transform: uppercase; letter-spacing: .05em; font-weight: 600; }
.kpi b { font-size: 2rem; letter-spacing: -.03em; line-height: 1.1; font-variant-numeric: tabular-nums; color: var(--tinta); }
.kpi small { font-size: .8rem; color: var(--suave); }
.kpi-alerta { border-color: var(--aviso) !important; }
.kpi-alerta b { color: var(--aviso); }
.kpi-alerta:hover { border-color: var(--aviso); }

.dos { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 1.25rem; }
.panel { background: var(--panel); border: 1px solid var(--borde); border-radius: var(--r); padding: 1.1rem 1.2rem; }
.panel h2 { margin-bottom: .9rem; color: var(--suave); font-size: .85rem; text-transform: uppercase; letter-spacing: .06em; font-weight: 600; }

/* Alertas panel */
.alerta-item { display: flex; align-items: center; gap: .6rem; padding: .6rem 0; border-bottom: 1px solid var(--borde); }
.alerta-item:last-child { border: none; }
.alerta-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--aviso); flex-shrink: 0; }
.alerta-txt { flex: 1; font-size: .85rem; color: var(--suave); }
.alerta-txt strong { color: var(--tinta); }
.alerta-dias { font-size: .72rem; font-weight: 700; color: var(--aviso); background: color-mix(in srgb, var(--aviso) 12%, transparent); border: 1px solid color-mix(in srgb, var(--aviso) 35%, transparent); border-radius: 4px; padding: 1px 6px; }

/* Top repartidores panel */
.rep-item { display: flex; align-items: center; gap: .75rem; padding: .65rem 0; border-bottom: 1px solid var(--borde); }
.rep-item:last-child { border: none; }
.rep-avatar { width: 34px; height: 34px; border-radius: 50%; background: linear-gradient(135deg, var(--ruta), var(--ruta-h)); display: flex; align-items: center; justify-content: center; font-size: .78rem; font-weight: 700; color: #fff; flex-shrink: 0; }
.rep-info { flex: 1; min-width: 0; }
.rep-info strong { display: block; font-size: .9rem; color: var(--tinta); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rep-info span { font-size: .75rem; color: var(--suave); }
.rep-count { font-size: 1.5rem; font-weight: 800; color: var(--ruta); font-variant-numeric: tabular-nums; }

/* Resumen extra */
.fila-b { display: grid; grid-template-columns: 90px 1fr 2rem; align-items: center; gap: .7rem; margin-bottom: .7rem; }
.fila-b b { text-align: right; font-variant-numeric: tabular-nums; }
.pista { height: 7px; border-radius: 99px; background: color-mix(in srgb, var(--tinta) 8%, transparent); overflow: hidden; }
.relleno { height: 100%; width: calc(var(--w, 0) * 100%); border-radius: 99px; background: var(--ruta); transition: width .9s cubic-bezier(.2, .8, .2, 1); }
.lista { list-style: none; }
.lista li { display: grid; grid-template-columns: 1fr auto 5.5rem; gap: .7rem; align-items: center; padding: .5rem 0; border-top: 1px solid var(--borde); }
.lista li:first-child { border-top: 0; }
.lista b { text-align: right; font-variant-numeric: tabular-nums; }
.atajos { margin-top: 1.25rem; color: var(--suave); font-size: .82rem; display: flex; flex-wrap: wrap; gap: .4rem 1rem; }

/* Estados pill (repartidores y otros) */
.pill { --c: var(--suave); border: 0; border-radius: 99px; padding: .2rem .75rem; font-size: .75rem; font-weight: 600; color: var(--c); background: color-mix(in srgb, var(--c) 15%, transparent); white-space: nowrap; }
button.pill { transition: transform .12s, background .15s; }
button.pill:hover { background: color-mix(in srgb, var(--c) 28%, transparent); transform: scale(1.05); }
.pendiente { --c: var(--aviso); }
.en-ruta { --c: var(--ruta); }
.entregado { --c: var(--ok); }
.devuelto { --c: var(--peligro); }
.activo { --c: var(--ok); }
.inactivo { --c: var(--suave); }

/* Barra de progreso envíos */
.prog-wrap { display: flex; align-items: flex-start; gap: 0; cursor: pointer; }
.prog-step { display: flex; flex-direction: column; align-items: center; gap: 3px; }
.prog-dot { width: 11px; height: 11px; border-radius: 50%; border: 2px solid var(--borde); background: var(--fondo); transition: all .2s; flex-shrink: 0; }
.prog-dot.done { background: var(--ruta); border-color: var(--ruta); }
.prog-dot.current { background: var(--aviso); border-color: var(--aviso); box-shadow: 0 0 0 3px color-mix(in srgb, var(--aviso) 25%, transparent); }
.prog-label { font-size: .62rem; color: var(--suave); white-space: nowrap; line-height: 1; }
.prog-label.done { color: var(--ruta); }
.prog-label.current { color: var(--aviso); font-weight: 600; }
.prog-line { width: 22px; height: 2px; background: var(--borde); margin-bottom: 14px; flex-shrink: 0; }
.prog-line.done { background: var(--ruta); }
.prog-wrap.devuelto .prog-dot { border-color: var(--suave); background: var(--fondo); }
.prog-wrap.devuelto .prog-line { background: var(--borde); }
.prog-tag { font-size: .72rem; font-weight: 600; color: var(--peligro); background: color-mix(in srgb, var(--peligro) 12%, transparent); border: 1px solid color-mix(in srgb, var(--peligro) 30%, transparent); border-radius: 6px; padding: .2rem .6rem; }

/* Zona badge / editor inline */
.zona-badge { background: color-mix(in srgb, var(--ruta) 18%, transparent); color: var(--ruta); font-size: .75rem; font-weight: 600; padding: .2rem .65rem; border-radius: 99px; border: 1px solid color-mix(in srgb, var(--ruta) 35%, transparent); display: inline-block; cursor: pointer; transition: background .15s; }
.zona-badge:hover { background: color-mix(in srgb, var(--ruta) 28%, transparent); }
.zona-vacia { color: var(--ruta); font-size: .78rem; cursor: pointer; border: 1px dashed color-mix(in srgb, var(--ruta) 40%, transparent); border-radius: 99px; padding: .2rem .65rem; background: transparent; display: inline-block; transition: background .15s; }
.zona-vacia:hover { background: color-mix(in srgb, var(--ruta) 10%, transparent); }
.zona-edit-wrap { display: flex; align-items: center; gap: .4rem; }
.zona-input { width: 120px; padding: .25rem .5rem; border: 1px solid var(--ruta); border-radius: 6px; background: var(--fondo); color: var(--tinta); font-size: .82rem; }
.zona-cancel { border: none; background: none; color: var(--suave); font-size: .85rem; padding: .15rem .3rem; border-radius: 4px; }
.zona-cancel:hover { color: var(--peligro); background: color-mix(in srgb, var(--peligro) 10%, transparent); }

/* Tablas */
.herramientas { display: flex; gap: .75rem; align-items: center; margin-bottom: 1rem; flex-wrap: wrap; }
.herramientas .suave { margin-right: auto; }
input, select { padding: .45rem .65rem; border: 1px solid var(--borde); border-radius: 8px; background: var(--panel); color: var(--tinta); width: 100%; }
input:focus, select:focus { border-color: var(--ruta); outline: none; box-shadow: 0 0 0 3px color-mix(in srgb, var(--ruta) 18%, transparent); }
#q { flex: 1 1 240px; max-width: 400px; }
.tabla-wrap { overflow: auto; max-height: 68vh; background: var(--panel); border: 1px solid var(--borde); border-radius: var(--r); }
table { width: 100%; border-collapse: collapse; }
th { position: sticky; top: 0; z-index: 1; background: var(--panel); box-shadow: inset 0 -1px 0 var(--borde); text-align: left; font-size: .7rem; text-transform: uppercase; letter-spacing: .07em; padding: .7rem .9rem; white-space: nowrap; color: var(--suave); font-weight: 600; user-select: none; }
th[data-k] { cursor: pointer; }
th[data-k]:hover { color: var(--tinta); }
th[data-o="asc"]::after { content: " ↑"; }
th[data-o="desc"]::after { content: " ↓"; }
td { padding: .6rem .9rem; border-top: 1px solid var(--borde); font-size: .88rem; font-variant-numeric: tabular-nums; }
tbody tr { transition: background .1s; }
tbody tr:hover { background: color-mix(in srgb, var(--ruta) 5%, transparent); }
.acc { text-align: right; white-space: nowrap; }
.ic { border: 0; background: none; padding: .2rem .5rem; border-radius: 6px; font-size: .78rem; font-weight: 600; color: var(--ruta); }
.ic:hover { background: color-mix(in srgb, var(--ruta) 12%, transparent); }
.ic.mal { color: var(--peligro); }
.ic.mal:hover { background: color-mix(in srgb, var(--peligro) 12%, transparent); }
.vacio { text-align: center; color: var(--suave); padding: 2rem; }
.entra tr { animation: sube .4s both; animation-delay: calc(var(--i) * 30ms); }
@keyframes sube { from { opacity: 0; transform: translateY(8px); } }

/* Búsquedas */
.grid-bus { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 460px), 1fr)); gap: 1rem; }
.cab { display: flex; justify-content: space-between; align-items: center; margin-bottom: .9rem; }
.cab h2 { margin: 0; }
.filtros { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: .6rem; margin-bottom: .8rem; }
label { display: flex; flex-direction: column; gap: .25rem; font-size: .75rem; color: var(--suave); }
.panel .tabla-wrap { max-height: 240px; }
.resumen { margin-top: .5rem; }
.carga .tabla-wrap { opacity: .55; transition: opacity .2s; }

/* Formulario */
dialog { margin: auto; border: 1px solid var(--borde); border-radius: 14px; background: var(--panel); color: var(--tinta); width: min(560px, 94vw); box-shadow: 0 24px 70px rgba(0, 0, 0, .5); padding: 0; }
dialog[open] { animation: pop .22s cubic-bezier(.2, .9, .3, 1.2); }
dialog::backdrop { background: rgba(0, 0, 0, .6); backdrop-filter: blur(4px); }
@keyframes pop { from { opacity: 0; transform: translateY(14px) scale(.97); } }
#form { padding: 1.4rem; }
#form h2 { margin-bottom: 1rem; font-size: 1.1rem; }
.campos { display: grid; grid-template-columns: 1fr 1fr; gap: .8rem; }
.error { color: var(--peligro); font-size: .82rem; min-height: 1.2rem; margin-top: .6rem; }
.pie { display: flex; justify-content: flex-end; gap: .6rem; margin-top: .6rem; }

/* Toasts */
#toasts { position: fixed; right: 1rem; bottom: 1rem; display: flex; flex-direction: column; gap: .5rem; z-index: 50; }
.toast { display: flex; gap: 1rem; align-items: center; background: #1e293b; color: var(--tinta); border: 1px solid var(--borde); padding: .7rem 1rem; border-radius: 10px; box-shadow: 0 10px 30px rgba(0, 0, 0, .4); animation: entra-t .25s; }
.toast button { background: none; border: 0; color: var(--naranja); font-weight: 700; }
.toast.sale { opacity: 0; transform: translateX(20px); transition: .25s; }
@keyframes entra-t { from { opacity: 0; transform: translateX(20px); } }

/* Skeleton / carga */
.esq { height: 110px; border-radius: var(--r); margin-bottom: 1rem; background: linear-gradient(90deg, var(--panel) 25%, color-mix(in srgb, var(--panel), var(--tinta) 6%) 50%, var(--panel) 75%); background-size: 200% 100%; animation: brillo 1.2s linear infinite; }
@keyframes brillo { to { background-position: -200% 0; } }
.centro { text-align: center; padding: 2.5rem; }
.centro .prim { margin-top: 1rem; }

@media (max-width: 900px) {
  body { grid-template-columns: 1fr; }
  #lateral { position: static; height: auto; flex-direction: row; flex-wrap: wrap; align-items: center; padding: .75rem 1rem; gap: .75rem; border-right: 0; border-bottom: 1px solid var(--borde); }
  .marca small { display: none; }
  #menu { flex-direction: row; order: 3; width: 100%; overflow-x: auto; padding: 0; }
  #menu a { white-space: nowrap; gap: .4rem; border-left: none; border-bottom: 3px solid transparent; border-radius: 0; padding: .5rem .75rem; }
  #menu a.activo { border-bottom-color: var(--ruta); background: transparent; }
  .pie-lat { margin: 0 0 0 auto; }
  .autor { display: none; }
  .dos, .campos { grid-template-columns: 1fr; }
  #portada { grid-template-columns: 1fr; }
  #portada img { height: 56px; }
}
@media (prefers-reduced-motion: reduce) {
  *, ::before, ::after { animation-duration: .01ms !important; transition-duration: .01ms !important; }
}
```

- [ ] **Step 2: Verificar visualmente — arrancar servidor y abrir el navegador**

```bash
node server.js
```
Abrir `http://localhost:3000`. Verificar:
- Fondo oscuro `#0f172a`, sidebar con borde sutil
- Botones morados, nav con borde izquierdo activo
- Tipografía limpia, sin elementos blancos

---

## Task 2: Actualizar vistaInicio() — dashboard mejorado

**Files:**
- Modify: `public/app.js` — función `vistaInicio()` (líneas 185–210)

- [ ] **Step 1: Reemplazar vistaInicio() completa**

Localizar `function vistaInicio() {` y reemplazar toda la función con:

```javascript
function vistaInicio() {
  const { clientes: c, repartidores: r, envios: v } = cache;
  const disp = r.filter((x) => /^activo$/i.test(x.estado)).length;
  const ingresos = v.reduce((s, x) => s + (Number(x.costo) || 0), 0);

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
```

- [ ] **Step 2: Verificar en navegador — sección Resumen**

Recargar `http://localhost:3000`. Verificar:
- 4 KPIs: Clientes, Repartidores, Envíos, Atención requerida
- Si hay envíos pendientes con más de 3 días → KPI ámbar, lista en panel izquierdo
- Panel derecho muestra top repartidores con avatar de iniciales y conteo morado

---

## Task 3: Barra de progreso en tabla de envíos

**Files:**
- Modify: `public/app.js` — función `celda()` (línea ~131) y agregar `barraProgreso()`

- [ ] **Step 1: Agregar función barraProgreso() antes de celda()**

Localizar `function celda(c, x) {` e insertar antes:

```javascript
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
```

- [ ] **Step 2: Actualizar celda() para usar barraProgreso y zona inline**

Reemplazar la función `celda()` completa:

```javascript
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
```

- [ ] **Step 3: Verificar en navegador — tabla de Envíos**

Ir a sección Envíos. Verificar:
- Columna "Estado" muestra barra de 3 pasos con círculos
- Punto actual en ámbar con glow
- Pasos completados en morado
- Clic en la barra avanza el estado (ciclo pendiente → en ruta → entregado)
- Estado "devuelto" muestra tag `↩ Devuelto`

---

## Task 4: Editor inline de zona en repartidores

**Files:**
- Modify: `public/app.js` — manejador de eventos `click` (bloque `const a = b.dataset.a`)

- [ ] **Step 1: Agregar caso zona-edit en el manejador de click**

Localizar el bloque:
```javascript
  else if (a === "sw") {
```

Insertar **antes** de esa línea:

```javascript
  else if (a === "zona-edit") {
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
  }
```

- [ ] **Step 2: Verificar en navegador — tabla de Repartidores**

Ir a sección Repartidores. Verificar:
- Repartidores con zona muestran badge morado con nombre de zona
- Repartidores sin zona muestran `+ Asignar zona` con borde dashed
- Clic abre un input inline, Enter guarda, Esc cancela, ✕ cancela
- Tras guardar, el badge se actualiza sin recargar la página

---

## Task 5: Eliminar el toggle de tema

**Files:**
- Modify: `public/index.html`
- Modify: `public/app.js`

- [ ] **Step 1: Limpiar index.html — quitar script de tema y botón**

En `public/index.html`, eliminar el `<script>` inline del `<head>`:
```html
  <script>
    try { document.documentElement.dataset.tema = localStorage.getItem("tema") || (matchMedia("(prefers-color-scheme: dark)").matches ? "oscuro" : "claro"); } catch (e) {}
  </script>
```

Y eliminar el elemento del sidebar:
```html
      <button id="tema" type="button"></button>
```

- [ ] **Step 2: Limpiar app.js — quitar lógica del toggle de tema**

Localizar y eliminar estas líneas al final de `app.js`:

```javascript
const rotuloTema = () => { $("#tema").textContent = document.documentElement.dataset.tema === "oscuro" ? "Cambiar a tema claro" : "Cambiar a tema oscuro"; };
$("#tema").addEventListener("click", () => {
  const t = document.documentElement.dataset.tema === "oscuro" ? "claro" : "oscuro";
  document.documentElement.dataset.tema = t;
  try { localStorage.setItem("tema", t); } catch (e) {}
  rotuloTema();
});
rotuloTema();
```

- [ ] **Step 3: Verificar en navegador — sin botón de tema**

Recargar. Verificar que el sidebar no muestra el botón de tema. El diseño debe ser siempre oscuro.

---

## Task 6: Commit final

- [ ] **Step 1: Commit**

```bash
git add public/style.css public/app.js public/index.html docs/
git commit -m "feat: redesign Dark Tech Púrpura, zona inline, barra progreso envíos, dashboard mejorado"
```
