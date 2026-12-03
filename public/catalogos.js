/* Catálogos compartidos: el servidor los carga con require() y el navegador con <script>.
   Es un archivo estático, así que el navegador siempre recibe la versión actual del disco. */
(function (raiz) {
  "use strict";

  const DEPARTAMENTOS = [
    "Ahuachapán", "Cabañas", "Chalatenango", "Cuscatlán", "La Libertad", "La Paz", "La Unión",
    "Morazán", "San Miguel", "San Salvador", "San Vicente", "Santa Ana", "Sonsonate", "Usulután"
  ];
  const ESTADOS_ENVIO = ["pendiente", "en ruta", "entregado", "devuelto"];
  const ESTADOS_REPARTIDOR = ["activo", "inactivo"];
  const ESTADOS_PAGO = ["aprobado", "pendiente", "fallido"];
  const METODOS_PAGO = ["efectivo", "tarjeta", "transferencia"];
  // Velocidad promedio (km/h) por tipo de vehículo, para estimar tiempos de ruta
  const VELOCIDADES = { moto: 40, motocicleta: 40, carro: 35, auto: 35, camioneta: 35, automovil: 35, pickup: 35, camion: 30, furgon: 30, panel: 32, bicicleta: 15 };
  const VELOCIDAD_DEFECTO = 35;

  // Compara sin tildes, mayúsculas ni espacios extra: "la  union" -> "la union"
  const clave = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim().toLowerCase();

  // Crea un validador: devuelve el valor canónico de la lista, o undefined si no existe
  const enLista = (lista) => {
    const m = new Map(lista.map((x) => [clave(x), x]));
    return (v) => m.get(clave(v));
  };

  const api = {
    DEPARTAMENTOS, ESTADOS_ENVIO, ESTADOS_REPARTIDOR, ESTADOS_PAGO, METODOS_PAGO,
    VELOCIDADES, VELOCIDAD_DEFECTO, clave, enLista,
    departamentoValido: enLista(DEPARTAMENTOS)
  };

  if (typeof module === "object" && module.exports) module.exports = api;
  else raiz.Catalogos = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
