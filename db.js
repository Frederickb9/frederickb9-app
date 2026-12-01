const { MongoClient } = require("mongodb");

const client = new MongoClient(process.env.MONGODB_URI);
let db;

async function conectar() {
    await client.connect();
    db = client.db(process.env.DB_NAME);
    console.log("Conectado a MongoDB Atlas");
}

const col = (nombre) => db.collection(nombre);

module.exports = { conectar, col };