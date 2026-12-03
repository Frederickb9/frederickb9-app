# RapidExpress — Rediseño UI/UX v2

**Fecha:** 2026-12-03
**Autor:** Frederick Adrian Benavidez Flores

---

## 1. Objetivo

Rediseñar la interfaz de RapidExpress para que sea visualmente distintiva, fácil de operar y más informativa. Se mantiene la arquitectura existente (vanilla JS SPA + Express + MongoDB); solo se modifican `public/style.css` y `public/app.js`.

---

## 2. Dirección visual: Dark Tech Púrpura

| Token | Valor |
|---|---|
| Fondo principal | `#0f172a` |
| Fondo superficie | `#1e293b` |
| Borde sutil | `#334155` |
| Acento primario | `#8b5cf6` |
| Acento hover | `#7c3aed` |
| Acento alerta | `#f59e0b` |
| Texto principal | `#f1f5f9` |
| Texto secundario | `#94a3b8` |
| Texto muted | `#64748b` |
| Verde éxito | `#4ade80` |

Tipografía: `system-ui, -apple-system, sans-serif` (sin cambio de fuente).

Gradiente sidebar → fondo `#0f172a`, borde derecho `1px solid #1e293b`.
Botón primario → `linear-gradient(135deg, #8b5cf6, #7c3aed)`.

---

## 3. Mejoras de UX

### A — Zona asignable en tabla de repartidores

- Si `zona` tiene valor: mostrar badge `<span class="zona-badge">Usulután</span>` (fondo `#312e81`, texto `#a78bfa`).
- Si `zona` está vacío: mostrar `<span class="zona-vacia">+ Asignar zona</span>` (borde dashed `#4c1d95`).
- Clic en cualquiera de los dos abre un **popover inline** con un `<input type="text">` pre-poblado. Al presionar Enter o hacer blur guarda con `PUT /api/repartidores/:id { zona }`.
- No abre el modal completo — es edición rápida de un solo campo.

### B — Barra de progreso en tabla de envíos

Reemplaza el pill de estado en la columna "Estado" de la tabla de envíos por una barra de 3 pasos:

```
● ——— ○ ——— ○
Pendiente  En ruta  Entregado
```

- Paso completado: punto `#8b5cf6`, línea `#8b5cf6`.
- Paso actual: punto `#f59e0b` con glow `0 0 0 3px #f59e0b33`.
- Paso pendiente: punto `#0f172a` con borde `#334155`, línea `#334155`.
- Estado "devuelto": los tres pasos en gris con icono `↩` al inicio.
- Clic en la barra sigue funcionando como ciclo de estado (igual que el pill actual).

### C — Dashboard más informativo

El resumen (`vistaInicio`) agrega dos nuevos paneles en la fila inferior:

**Panel izquierdo — Envíos con +3 días en pendiente:**
- Calcula `hoy - fecha_envio > 3 días` sobre `cache.envios` donde `estado === "pendiente"`.
- Lista hasta 5 registros: `codigo_rastreo | nombre_cliente | N días`.
- Si no hay ninguno, muestra mensaje "Sin alertas activas ✓".
- El KPI de "Atención requerida" en la fila de KPIs muestra el conteo y se resalta en ámbar si `> 0`.

**Panel derecho — Top 3 repartidores:**
- Filtra `cache.envios` por `estado === "entregado"`.
- Agrupa por `repartidor_id`, suma entregas, toma top 3 (sin filtro de fecha — `fecha_entrega` es opcional).
- Muestra: avatar con iniciales, nombre, vehículo+zona, conteo de entregas.
- Si no hay datos, muestra "Sin entregas registradas este mes".

---

## 4. Archivos a modificar

| Archivo | Cambio |
|---|---|
| `public/style.css` | Reescritura completa con tema Dark Tech Púrpura |
| `public/app.js` | `vistaInicio()`, `celda()` para progreso, lógica zona inline, nuevo KPI alerta |

**No se modifica ningún archivo de backend.**

---

## 5. Comportamiento de estado "devuelto"

El estado "devuelto" no encaja en el flujo lineal de 3 pasos. Se representa con los 3 círculos en gris y un tag `↩ Devuelto` en rojo/muted a la izquierda de la barra.

---

## 6. Compatibilidad

- El tema oscuro/claro existente (`data-tema="oscuro"`) se elimina — el diseño es siempre Dark Tech Púrpura.
- El botón "Cambiar tema" del `#tema` se elimina del sidebar.
- Todos los atajos de teclado existentes se mantienen.
