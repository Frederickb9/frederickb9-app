const { Router } = require("express");
const { ObjectId } = require("mongodb");
const { col } = require("./db");

const bad = (mensaje, status = 400) => Object.assign(new Error(mensaje), {status});

const oid = (valor) => {
    if (!valor) throw bad("Id Invalido");
    if (/^[a-fA-F0-9]{24}$/.test(String(valor))) return new ObjectId(valor);
    return String(valor);
};

function limpiar(body, campos) {
    const datos = {};
    for (const [k, tipo] of Object.entries(campos)) {
        let v = body[k];
        if (v === undefined || v === null || v === "") continue;

        if (tipo === "number") {
            v = Number(v);
            if (Number.isNaN(v)) throw bad(`${k} debe ser numerico`);
        } else if (tipo === "id") {
            v = oid(v);
        } else if (tipo === "boolean") {
            v = v === true || v === "true";
        } else if (tipo === "date") {
            v = new Date(v);
            if (Number.isNaN(v.getTime())) throw bad(`${k} no es una fecha valida`);
        } else if (tipo === "obj") {
            if (typeof v !== "object" || Array.isArray(v) || v === null) throw bad(`${k} debe ser un objeto`);
            v = Object.fromEntries(Object.entries(v).map(([sk, sv]) => [sk, String(sv ?? "").trim()]));
        } else {
            v = String(v).trim();
        }
        datos[k] = v;
    }
    if (!Object.keys(datos).length) throw bad("No hay datos validos");
    return datos;
}

module.exports = (nombre, campos) => {
    const r = Router();

    r.get("/", async (req, res) => {
        res.json(await col(nombre).find().sort({_id: -1 }).limit(500).toArray());
    });

    r.get("/:id", async (req, res) => {
        const doc = await col(nombre).findOne({ _id: oid(req.params.id) });
        if (!doc) throw bad("No encontrado", 404);
        res.json(doc);
    });

    r.post("/", async (req, res) => {
        const datos = limpiar(req.body, campos);
        const r1 = await col(nombre).insertOne(datos);
        res.status(201).json({ _id: r1.insertedId, ...datos });
    });

    r.put("/:id", async (req, res) => {
        const datos = limpiar(req.body, campos);
        const r1 = await col(nombre).updateOne({ _id: oid(req.params.id) }, { $set: datos });
        if (!r1.matchedCount) throw bad("No encontrado", 404);
        res.json({ mensaje: "Actualizado" });
    });

    r.delete("/:id", async (req, res) => {
        const r1 = await col(nombre).deleteOne({ _id: oid(req.params.id) });
        if (!r1.deletedCount) throw bad("No encontrado", 404);
        res.json({ mensaje: "Eliminado" });
    });

    return r;
};