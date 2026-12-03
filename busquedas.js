const { Router } = require("express");
const { col } = require("./db");
const { departamentoValido, enLista, ESTADOS_PAGO, METODOS_PAGO } = require("./public/catalogos");
const estadoPago = enLista(ESTADOS_PAGO), metodoPago = enLista(METODOS_PAGO);

const r = Router();

// Texto escapado, sin distinguir mayúsculas
const rx = (v) => ({
    $regex: String(v).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    $options: "i"
});

// $lookup por _id que tolera referencias guardadas como texto contra _id ObjectId (y viceversa)
const unir = (from, as, campo = "$_id") => ({
    $lookup: {
        from, as, let: { ref: campo },
        pipeline: [{ $match: { $expr: { $eq: [{ $toString: "$_id" }, { $toString: "$$ref" }] } } }, { $limit: 1 }]
    }
});

const rango = (min, max) => {
    const q = {};
    if (min !== undefined && min !== "" && !isNaN(min)) q.$gte = Number(min);
    if (max !== undefined && max !== "" && !isNaN(max)) q.$lte = Number(max);
    return Object.keys(q).length ? q : undefined;
};

// 1. Envíos pendientes o en ruta, por departamento y costo
r.get("/envios", async (req, res) => {
    const { estado, departamento, costoMin, costoMax } = req.query;
    const filtro = {
        estado: estado ? rx(estado) : { $regex: "^(pendiente|en ruta)$", $options: "i" }
    };
    if (departamento) {
        const d = departamentoValido(departamento);
        if (!d) return res.status(400).json({ error: `Departamento no válido: "${departamento}"` });
        filtro["destino.departamento"] = d;
    }
    const costo = rango(costoMin, costoMax);
    if (costo) filtro.costo = costo;

    res.json(await col("envios").find(filtro).sort({ costo: -1 }).limit(200).toArray());
});

// 2. Repartidores disponibles por zona
r.get("/repartidores-disponibles", async (req, res) => {
    const { disponible, zona } = req.query;
    const filtro = {
        estado: disponible === "false" ? { $regex: "^inactivo$", $options: "i" } : { $regex: "^activo$", $options: "i" }
    };
    if (zona) {
        const d = departamentoValido(zona);
        if (!d) return res.status(400).json({ error: `Zona no válida: "${zona}"` });
        filtro.zona = d;
    }

    res.json(await col("repartidores").find(filtro).sort({ nombre: 1 }).limit(200).toArray());
});

// 3. Pagos que requieren revisión, por estado, monto y método de pago
//    Sin filtro de estado se consideran "en revisión" los pendientes y fallidos.
r.get("/pagos-revision", async (req, res) => {
    const { estado, metodo, montoMin, montoMax } = req.query;
    const filtro = {};
    if (estado) {
        const e = estadoPago(estado);
        if (!e) return res.status(400).json({ error: `Estado de pago no válido: "${estado}"` });
        filtro.estado = e;
    } else filtro.estado = { $in: ["pendiente", "fallido"] };
    if (metodo) {
        const m = metodoPago(metodo);
        if (!m) return res.status(400).json({ error: `Método de pago no válido: "${metodo}"` });
        filtro.metodo_pago = m;
    }
    const monto = rango(montoMin, montoMax);
    if (monto) filtro.monto = monto;

    res.json(await col("pagos").aggregate([
        { $match: filtro },
        unir("envios", "e", "$envio_id"),
        unir("clientes", "c", "$cliente_id"),
        { $project: {
            _id: 0,
            envio: { $ifNull: [{ $first: "$e.codigo_rastreo" }, "$envio_id"] },
            cliente: { $ifNull: [{ $first: "$c.nombre" }, "$cliente_id"] },
            monto: 1, metodo_pago: 1, estado: 1, fecha_pago: 1
        } },
        // Primero los fallidos, luego los de mayor monto
        { $sort: { estado: 1, monto: -1 } },
        { $limit: 200 }
    ]).toArray());
});

// 4. Clientes con mayor cantidad de envíos y costos acumulados
r.get("/clientes-top", async (req, res) => {
    const min = Number(req.query.minEnvios) || 1;
    res.json(await col("envios").aggregate([
        { $match: { cliente_id: { $exists: true } } },
        { $group: { _id: "$cliente_id", totalEnvios: { $sum: 1 }, costoAcumulado: { $sum: "$costo" } } },
        { $match: { totalEnvios: { $gte: min } } },
        unir("clientes", "c"),
        { $unwind: { path: "$c", preserveNullAndEmptyArrays: true } },
        { $project: {
            _id: 0,
            nombre: { $ifNull: ["$c.nombre", "(cliente no encontrado)"] },
            departamento: { $ifNull: ["$c.direccion.departamento", ""] },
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
        { $match: { estado: { $regex: "^entregado$", $options: "i" }, repartidor_id: { $exists: true } } },
        { $group: { _id: "$repartidor_id", entregados: { $sum: 1 } } },
        { $match: { entregados: { $gte: min } } },
        unir("repartidores", "r"),
        { $unwind: { path: "$r", preserveNullAndEmptyArrays: true } },
        { $project: {
            _id: 0,
            nombre: { $ifNull: ["$r.nombre", "(repartidor no encontrado)"] },
            vehiculo: "$r.vehiculo",
            zona: "$r.zona",
            entregados: 1
        } },
        { $sort: { entregados: -1 } },
        { $limit: 50 }
    ]).toArray());
});

module.exports = r;