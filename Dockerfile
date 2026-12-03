FROM node:24-alpine

WORKDIR /app

# Solo dependencias de producción (nodemon es de desarrollo)
COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

ENV NODE_ENV=production PORT=3000
EXPOSE 3000

# Usuario sin privilegios incluido en la imagen oficial de Node
USER node

CMD ["node", "server.js"]
