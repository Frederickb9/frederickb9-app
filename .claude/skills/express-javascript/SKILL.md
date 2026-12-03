---
name: express-javascript
description: Desarrolla, revisa y mejora aplicaciones backend con Express y JavaScript. Utiliza esta Skill para crear rutas, controladores, middleware, APIs REST, validaciones, manejo de errores e integraciones con MongoDB.
---

# Express y JavaScript

## Objetivo

Desarrollar aplicaciones backend profesionales, seguras, mantenibles y eficientes utilizando Node.js, Express y JavaScript.

## 1. Tecnologías y compatibilidad

- Utilizar JavaScript moderno.
- Trabajar con Node.js y Express.
- Respetar el sistema de módulos existente: CommonJS o ES Modules.
- Utilizar async/await para operaciones asíncronas.
- Mantener compatibilidad con las versiones de las dependencias instaladas.
- No introducir TypeScript, otros frameworks ni dependencias innecesarias.

Antes de implementar cambios, revisar package.json y package-lock.json.

## 2. Arquitectura del backend

- Mantener una estructura clara y organizada.
- Separar rutas, controladores, servicios y acceso a datos cuando aporte valor.
- Mantener las rutas simples y evitar colocar toda la lógica de negocio en server.js.
- Reutilizar funciones y módulos existentes.
- Evitar duplicación de código.
- Utilizar nombres descriptivos para variables, funciones y archivos.
- Mantener una responsabilidad clara por función.

Respetar la arquitectura existente antes de proponer una reorganización.

## 3. JavaScript

- Utilizar const por defecto y let cuando sea necesario reasignar.
- Evitar var.
- Utilizar funciones pequeñas y reutilizables.
- Evitar variables globales innecesarias.
- Manejar correctamente promesas y errores asíncronos.
- Evitar callbacks innecesarios cuando async/await sea apropiado.
- No utilizar código obsoleto cuando exista una alternativa compatible.
- Evitar comentarios redundantes.

## 4. Express y APIs REST

- Utilizar rutas y métodos HTTP apropiados.
- Mantener una estructura consistente para los endpoints.
- Utilizar middleware para funcionalidades compartidas.
- Separar validaciones de la lógica de negocio.
- Devolver códigos HTTP correctos.
- Utilizar respuestas JSON consistentes.
- No exponer información interna del servidor en las respuestas.
- Evitar lógica de negocio directamente en los middlewares de rutas.

## 5. MongoDB

- Revisar la implementación existente antes de modificar el acceso a datos.
- Respetar el driver de MongoDB o Mongoose que ya utilice el proyecto.
- Reutilizar la conexión existente.
- Utilizar consultas eficientes.
- Validar los datos antes de almacenarlos.
- Evitar consultas innecesarias.
- Utilizar índices cuando estén justificados.
- Manejar correctamente errores de conexión y operaciones.
- No cambiar el esquema de datos sin analizar las consecuencias.

## 6. Seguridad

- Validar y sanitizar los datos recibidos.
- Utilizar variables de entorno para credenciales y secretos.
- No incluir contraseñas, tokens o claves API en el código.
- Evitar inyecciones mediante consultas y operaciones de base de datos.
- Aplicar autenticación y autorización cuando corresponda.
- No confiar únicamente en las validaciones del frontend.
- No devolver contraseñas, hashes, tokens ni información sensible.
- No exponer stack traces ni detalles internos en producción.
- Revisar los riesgos de CORS y configuración de Express.

## 7. Manejo de errores

- Utilizar try/catch cuando corresponda.
- Centralizar el manejo de errores cuando la arquitectura lo permita.
- Evitar repetir bloques de manejo de errores.
- Diferenciar errores de validación, autenticación, autorización y servidor.
- Devolver mensajes claros y apropiados.
- Registrar errores en el servidor sin exponer información sensible al cliente.
- Evitar que errores asíncronos provoquen fallos inesperados.

## 8. Calidad del código

- Mantener el código legible y fácil de mantener.
- Evitar funciones excesivamente largas.
- No duplicar lógica.
- No modificar funcionalidades que no estén relacionadas con la tarea.
- No eliminar código existente sin justificarlo.
- Reutilizar las dependencias instaladas.
- No agregar abstracciones innecesarias.

## 9. Forma de trabajar

Antes de realizar cambios:

1. Analizar la estructura del proyecto.
2. Revisar los archivos relacionados con la tarea.
3. Identificar las dependencias y convenciones existentes.
4. Determinar qué archivos necesitan modificarse.
5. Proponer una solución que respete la arquitectura actual.

Durante la implementación:

1. Realizar cambios pequeños y organizados.
2. Reutilizar el código existente.
3. Mantener compatibilidad con el proyecto.
4. Evitar cambios no solicitados.

Al finalizar:

1. Revisar los cambios realizados.
2. Ejecutar las pruebas disponibles.
3. Comprobar errores de sintaxis y funcionamiento.
4. Explicar qué archivos fueron modificados.
5. Informar cualquier problema pendiente.

## 10. Reglas específicas del proyecto

Antes de modificar server.js, db.js, crud.js o busquedas.js:

- Revisar cómo están conectados entre sí.
- Identificar las funciones que ya existen.
- Reutilizar la conexión a MongoDB.
- Evitar duplicar operaciones CRUD.
- Mantener las funcionalidades actuales.
- No cambiar el sistema de módulos sin necesidad.

Si una modificación requiere cambiar la arquitectura, explicar primero el motivo y los beneficios.