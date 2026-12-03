const { Router } = require("express");
const { ObjectId } = require("mongodb");
const { col } = require("./db");

const bad = (mensaje, status = 400) => Object.assign(new Error(mensaje), { status });

// "obj" o { obj: { subcampo: validador } }
const esObj = (t) => t === "obj" || (t !== null && typeof t === "object" && "obj" in t);

// Un id puede estar guardado como texto o como ObjectId: se buscan ambas formas
const formasId = (id) => /^[0-9a-f]{24}$/i.test(id) ? [id, new ObjectId(id)] : [id];
const filtroId = (id) => ({ _id: { $in: formasId(String(id)) } });

/*
 * Tipos de campo: "text", "number", "boolean", "date", "lista" (arreglo de textos),
 * "obj", { obj: { subcampo: validador } }, o una función validadora
 * que devuelve el valor normalizado o undefined si no es válido.
 */
function limpiar(body, campos) {
    const datos = {};
    for (const [k, tipo] of Object.entries(campos)) {
        let v = body[k];
        if (v === undefined || v === null) continue;
        if (v === "") { datos[k] = ""; continue; }

        if (tipo === "number") {
            v = Number(v);
            if (Number.isNaN(v)) throw bad(`${k} debe ser numérico`);
            if (v < 0) throw bad(`${k} no puede ser negativo`);
        } else if (tipo === "boolean") {
            v = v === true || v === "true";
        } else if (tipo === "date") {
            v = new Date(v);
            if (Number.isNaN(v.getTime())) throw bad(`${k} no es una fecha válida`);
        } else if (tipo === "lista") {
            // Acepta arreglo o texto separado por comas; quita vacíos y duplicados
            const l = (Array.isArray(v) ? v : String(v).split(","))
                .map((x) => String(x ?? "").trim()).filter(Boolean);
            const vistos = new Set(); // conserva la primera escritura de cada valor
            v = l.filter((x) => !vistos.has(x.toLowerCase()) && vistos.add(x.toLowerCase()));
            if (!v.length) { datos[k] = ""; continue; }
        } else if (typeof tipo === "function") {
            const ok = tipo(v);
            if (ok === undefined) throw bad(`${k} no es un valor válido: "${v}"`);
            v = ok;
        } else if (esObj(tipo)) {
            if (typeof v !== "object" || Array.isArray(v)) throw bad(`${k} debe ser un objeto`);
            // Conserva "" en subcampos para que el PUT pueda borrarlos
            v = Object.fromEntries(
                Object.entries(v)
                    .filter(([, x]) => x !== null && x !== undefined)
                    .map(([a, x]) => [a, typeof x === "string" ? x.trim() : x])
            );
            for (const [a, valida] of Object.entries(tipo.obj || {})) {
                if (v[a] === undefined || v[a] === "") continue;
                const ok = valida(v[a]);
                if (ok === undefined) throw bad(`${k}.${a} no es un valor válido: "${v[a]}"`);
                v[a] = ok;
            }
            if (!Object.keys(v).length) continue;
        } else {
            v = String(v).trim();
        }
        datos[k] = v;
    }
    if (!Object.keys(datos).length) throw bad("No hay datos válidos");
    return datos;
}

/**
 * Crea un CRUD completo para una colección.
 * @param {string} nombre      colección de MongoDB
 * @param {object} campos      campo -> tipo (ver limpiar)
 * @param {string} prefijo     prefijo de los _id generados (p. ej. "rut")
 * @param {object} [op]
 * @param {string[]} [op.requeridos]  campos obligatorios al crear (y que no se pueden vaciar)
 * @param {object}   [op.refs]        campo -> colección a la que debe apuntar (se verifica que exista)
 * @param {Array}    [op.usadoEn]     [colección, campo, etiqueta en singular]: impide eliminar si hay documentos que lo referencian
 */
module.exports = (nombre, campos, prefijo = "", op = {}) => {
    const { requeridos = [], refs = {}, usadoEn = [] } = op;
    const r = Router();

    async function validarRefs(datos) {
        for (const [k, destino] of Object.entries(refs)) {
            if (!datos[k]) continue;
            if (!(await col(destino).countDocuments(filtroId(datos[k]), { limit: 1 })))
                throw bad(`${k}: no existe en ${destino} ("${datos[k]}")`);
        }
    }

    r.get("/", async (req, res) => {
        res.json(await col(nombre).find().sort({ _id: -1 }).limit(500).toArray());
    });

    r.get("/:id", async (req, res) => {
        const doc = await col(nombre).findOne(filtroId(req.params.id));
        if (!doc) throw bad("No encontrado", 404);
        res.json(doc);
    });

    r.post("/", async (req, res) => {
        // En altas no se guardan campos vacíos
        const datos = {};
        for (const [k, v] of Object.entries(limpiar(req.body, campos))) {
            if (v === "") continue;
            if (esObj(campos[k])) {
                const o = Object.fromEntries(Object.entries(v).filter(([, x]) => x !== ""));
                if (Object.keys(o).length) datos[k] = o;
            } else datos[k] = v;
        }
        const faltan = requeridos.filter((k) => datos[k] === undefined);
        if (faltan.length) throw bad(`Campos obligatorios: ${faltan.join(", ")}`);
        await validarRefs(datos);
        const doc = { _id: prefijo + Date.now().toString(36), ...datos };
        await col(nombre).insertOne(doc);
        res.status(201).json(doc);
    });

    r.put("/:id", async (req, res) => {
        const datos = limpiar(req.body, campos);
        const vaciados = requeridos.filter((k) => datos[k] === "");
        if (vaciados.length) throw bad(`No se puede dejar vacío: ${vaciados.join(", ")}`);
        await validarRefs(datos);
        // Campos vacíos se eliminan del documento en lugar de guardarse como ""
        const set = {}, unset = {};
        for (const [k, v] of Object.entries(datos)) {
            if (v === "") unset[k] = "";
            else if (esObj(campos[k])) for (const [a, x] of Object.entries(v)) (x === "" ? unset : set)[`${k}.${a}`] = x;
            else set[k] = v;
        }
        const upd = {};
        if (Object.keys(set).length) upd.$set = set;
        if (Object.keys(unset).length) upd.$unset = unset;
        const res1 = await col(nombre).updateOne(filtroId(req.params.id), upd);
        if (!res1.matchedCount) throw bad("No encontrado", 404);
        res.json({ mensaje: "Actualizado" });
    });

    r.delete("/:id", async (req, res) => {
        // Integridad referencial: no dejar documentos apuntando a algo que ya no existe
        const doc = await col(nombre).findOne(filtroId(req.params.id), { projection: { _id: 1 } });
        if (!doc) throw bad("No encontrado", 404);
        const ids = formasId(String(doc._id));
        const uso = [];
        for (const [coleccion, campo, etiqueta] of usadoEn) {
            const n = await col(coleccion).countDocuments({ [campo]: { $in: ids } });
            if (n) uso.push(`${n} ${etiqueta}${n === 1 ? "" : "s"}`);
        }
        if (uso.length) throw bad(`No se puede eliminar: tiene ${uso.join(" y ")} asociado${uso.length === 1 && /^1 /.test(uso[0]) ? "" : "s"}`, 409);
        await col(nombre).deleteOne({ _id: doc._id });
        res.json({ mensaje: "Eliminado" });
    });

    return r;
};
