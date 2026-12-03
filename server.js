require("node:dns").setServers(["8.8.8.8", "1.1.1.1"]);
require("dotenv").config();
const express = require("express");
const { conectar } = require("./db");
const crud = require("./crud");
const busquedas = require("./busquedas");
const { ESTADOS_ENVIO, ESTADOS_REPARTIDOR, enLista, departamentoValido } = require("./public/catalogos");

if (!process.env.MONGODB_URI || !process.env.DB_NAME) {
    console.error("Faltan MONGODB_URI o DB_NAME en el .env");
    process.exit(1);
}

const app = express();
app.use(express.json());
app.use(express.static("public"));

// Tipos de campo: ver crud.js. Opciones: requeridos, refs (referencias que deben existir)
// y usadoEn (impide eliminar documentos que otros todavía referencian).
app.use("/api/clientes", crud("clientes", {
    nombre: "text", telefono: "text", correo: "text", direccion: { obj: { departamento: departamentoValido } }
}, "cli", {
    requeridos: ["nombre"],
    usadoEn: [["envios", "cliente_id", "envío"], ["pagos", "cliente_id", "pago"]]
}));

app.use("/api/repartidores", crud("repartidores", {
    nombre: "text", telefono: "text", vehiculo: "text", estado: enLista(ESTADOS_REPARTIDOR), zona: departamentoValido
}, "rep", {
    requeridos: ["nombre"],
    usadoEn: [["envios", "repartidor_id", "envío"], ["rutas", "repartidor_id", "ruta"]]
}));

app.use("/api/envios", crud("envios", {
    codigo_rastreo: "text", cliente_id: "text", repartidor_id: "text", ruta_id: "text",
    destino: { obj: { departamento: departamentoValido } }, estado: enLista(ESTADOS_ENVIO), costo: "number", peso_kg: "number",
    fecha_envio: "date", fecha_entrega: "date"
}, "env", {
    requeridos: ["cliente_id"],
    refs: { cliente_id: "clientes", repartidor_id: "repartidores", ruta_id: "rutas" },
    usadoEn: [["pagos", "envio_id", "pago"]]
}));

app.use("/api/rutas", crud("rutas", {
    nombre: "text", departamento_cubierto: departamentoValido, repartidor_id: "text",
    municipios: "lista", kilometraje_aprox: "number", tiempo_estimado_min: "number", descripcion: "text"
}, "rut", {
    requeridos: ["nombre", "departamento_cubierto"],
    refs: { repartidor_id: "repartidores" },
    usadoEn: [["envios", "ruta_id", "envío"]]
}));

app.use("/api/busquedas", busquedas);

app.use("/api", (req, res) => res.status(404).json({ error: "Ruta no encontrada" }));

app.use((err, req, res, next) => {
    if (err.status && err.status < 500) return res.status(err.status).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: "Error interno del servidor" });
});

const PORT = process.env.PORT || 3000;

conectar()
    .then(() => app.listen(PORT, "0.0.0.0", (err) => {
        // Express 5 entrega aquí los errores de listen (p. ej. EADDRINUSE); antes se ignoraban
        if (err) {
            console.error(err.code === "EADDRINUSE"
                ? `El puerto ${PORT} ya está en uso por otro proceso. Ciérrelo e intente de nuevo.`
                : `No se pudo iniciar el servidor: ${err.message}`);
            process.exit(1);
        }
        console.log(`Servidor ejecutándose en puerto ${PORT}`);
    }))
    .catch((e) => {
        console.error("No se pudo conectar a MongoDB:", e.message);
        process.exit(1);
    });