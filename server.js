require("node:dns").setServers(["8.8.8.8", "1.1.1.1"]);
require("dotenv").config();
const express = require("express");
const { conectar } = require("./db");
const crud = require("./crud");
const busquedas = require("./busquedas");

if (!process.env.MONGODB_URI || !process.env.DB_NAME) {
    console.error("Faltan MONGODB_URI o DB_NAME en el .env");
    process.exit(1);
}

const app = express();
app.use(express.json());
app.use(express.static("public"));

// Tipos: text, number, boolean, id (ObjectId), date
app.use("/api/clientes", crud("clientes", {
    nombre: "text", telefono: "text", correo: "text", direccion: "obj"
}));

app.use("/api/repartidores", crud("repartidores", {
    nombre: "text", telefono: "text", vehiculo: "text", estado: "text", zona: "text"
}));

app.use("/api/envios", crud("envios", {
    codigo_rastreo: "text", cliente_id: "id", repartidor_id: "id", ruta_id: "id",
    destino: "obj", estado: "text", costo: "number", peso_kg: "number",
    fecha_envio: "date", fecha_entrega: "date"
}));

app.use("/api/rutas", crud("rutas", {
    nombre: "text", descripcion: "text"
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
    .then(() => app.listen(PORT, "0.0.0.0", () => console.log(`Servidor ejecutándose en puerto ${PORT}`)))
    .catch((e) => {
        console.error("No se pudo conectar a MongoDB:", e.message);
        process.exit(1);
    });