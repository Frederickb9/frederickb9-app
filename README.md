# Dockerización
Nombre completo: Frederick Adrian Benavidez Flores
Usuario en la MV: frederickb9
Puerto: 9025

## Ejecutar con Docker Compose
Requiere un archivo `.env` en la raíz con `MONGODB_URI` y `DB_NAME` (MongoDB Atlas).

```bash
docker compose up -d --build   # construir e iniciar
docker compose logs -f api     # ver registros
docker compose down            # detener
```

La aplicación queda disponible en `http://localhost:9025`.
