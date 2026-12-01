const { Router } = require("express");
const { col } = require("./db");

const r = Router();

// Texto escapado, sin distinguir mayúsculas
const rx = (v) => ({
    $regex: String(v).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    $options: "i"
});

const rango = (min, max) => {
    const q = {};
    if (min !== undefined && min !== "" && !isNaN(min)) q.$gte = Number(min);
    if (max !== undefined && max !== "" && !isNaN(max)) q.$lte = Number(max);
    return Object.keys(q).length ? q : undefined;
};

const DISPONIBLE = [true, "Disponible", "disponible"];

// 1. Envíos pendientes o en ruta, por departamento y costo
r.get("/envios", async (req, res) => {
    const { estado, departamento, costoMin, costoMax } = req.query;
    const filtro = {
        estado: estado ? rx(estado) : { $regex: "^(pendiente|en ruta)$", $options: "i" }
    };
    if (departamento) filtro.departamento = rx(departamento);
    const costo = rango(costoMin, costoMax);
    if (costo) filtro.costo = costo;

    res.json(await col("envios").find(filtro).sort({ costo: -1 }).limit(200).toArray());
});

// 2. Repartidores disponibles por zona
r.get("/repartidores-disponibles", async (req, res) => {
    const { disponible, zona } = req.query;
    const filtro = {
        disponible: disponible === "false" ? { $nin: DISPONIBLE } : { $in: DISPONIBLE }
    };
    if (zona) filtro.zona = rx(zona);

    res.json(await col("repartidores").find(filtro).sort({ nombre: 1 }).limit(200).toArray());
});

// 3. Pagos que requieren revisión, por estado, monto y método de pago
r.get("/pagos-revision", async (req, res) => {
    const { estado, montoMin, montoMax, metodoPago } = req.query;
    const filtro = {
        estado: estado ? rx(estado) : { $regex: "pendiente|revis|rechaz", $options: "i" }
    };
    const monto = rango(montoMin, montoMax);
    if (monto) filtro.monto = monto;
    if (metodoPago) filtro.metodoPago = rx(metodoPago);

    res.json(await col("pagos").find(filtro).sort({ monto: -1 }).limit(200).toArray());
});

// 4. Clientes con mayor cantidad de envíos y costos acumulados
r.get("/clientes-top", async (req, res) => {
    const min = Number(req.query.minEnvios) || 1;
    res.json(await col("envios").aggregate([
        { $match: { clienteId: { $exists: true } } },
        { $group: { _id: "$clienteId", totalEnvios: { $sum: 1 }, costoAcumulado: { $sum: "$costo" } } },
        { $match: { totalEnvios: { $gte: min } } },
        { $lookup: { from: "clientes", localField: "_id", foreignField: "_id", as: "c" } },
        { $unwind: { path: "$c", preserveNullAndEmptyArrays: true } },
        { $project: {
            _id: 0,
            nombre: { $ifNull: ["$c.nombre", "(cliente no encontrado)"] },
            departamento: "$c.departamento",
            totalEnvios: 1,
            costoAcumulado: 1
        } },
        { $sort: { totalEnvios: -1, costoAcumulado: -1 } },
        { $limit: 50 }
    ]).toArray());
});

// 5. Repartidores con alto volumen de entregas
r.get("/repartidores-top", async (req, res) => {
    const min = Number(req.query.minEntregados) || 1;
    res.json(await col("envios").aggregate([
        { $match: { estado: { $regex: "^entregado$", $options: "i" }, repartidorId: { $exists: true } } },
        { $group: { _id: "$repartidorId", entregados: { $sum: 1 } } },
        { $match: { entregados: { $gte: min } } },
        { $lookup: { from: "repartidores", localField: "_id", foreignField: "_id", as: "r" } },
        { $unwind: { path: "$r", preserveNullAndEmptyArrays: true } },
        { $project: {
            _id: 0,
            nombre: { $ifNull: ["$r.nombre", "(repartidor no encontrado)"] },
            zona: "$r.zona",
            entregados: 1
        } },
        { $sort: { entregados: -1 } },
        { $limit: 50 }
    ]).toArray());
});

module.exports = r;