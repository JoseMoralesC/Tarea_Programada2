# Avance de persona 2

## Cambio de clave propia

Se preparó `db/sql/08_cambiar_clave_propia.sql` y la mutación GraphQL
`cambiarMiClave`. La persona debe iniciar sesión y proporcionar su clave actual;
el servidor obtiene el identificador de la sesión y guarda la nueva clave con
el mismo formato de hash usado por el mantenimiento de usuarios. Al completarse
el cambio se cierran todas las sesiones de esa cuenta y debe iniciarse sesión
de nuevo. No se habilitó el mantenimiento general de usuarios para clientes.
La página general muestra el enlace de cambio de clave cuando hay sesión;
`web/cambiar-clave.html` consume la mutación y solicita confirmación de la
nueva clave. Una clave actual incorrecta no borra la sesión del navegador.

Para instalarlo, ejecutar el script en SSMS sobre la base correspondiente,
después de instalar la función CLR `dbo.VerificarClave` y los roles de la API.
Reiniciar el servidor con el código actualizado. El script no se ha ejecutado
en la base de datos. Las conexiones SQL de la API son compartidas por perfil:
el control de identidad de la sesión lo aplica el servidor GraphQL; no se deben
entregar esas credenciales SQL a usuarios finales.

Ejemplo, enviando el token de sesión en `Authorization: Bearer <token>` y las
claves como variables, no como texto fijo en la aplicación:

```graphql
mutation CambiarMiClave($actual: String!, $nueva: String!) {
  cambiarMiClave(claveActual: $actual, claveNueva: $nueva)
}
```

Comprobar con una cuenta de prueba: clave actual incorrecta, cambio correcto,
revocación de sesiones, rechazo de la clave anterior e inicio con la nueva.
Verificar también acceso sin sesión y los perfiles cliente y empleado.

## Registro, activación y contacto: solución provisional

El cliente registra cuenta y perfil de aseguradora en una transacción; la cuenta
queda inactiva. El administrador revisa el registro y activa el usuario desde
el mantenimiento de Usuarios. No se envía correo ni se verifica identidad de
forma automática. Un cliente autenticado puede actualizar o vaciar el teléfono y
el correo de contacto de su aseguradora. El correo de inicio de sesión, la
cédula y el nombre permanecen bajo administración. La actividad del cliente
se limita por ahora a consultar el historial.

1. Ejecutar `db/sql/09_registro_y_contacto_cliente.sql` después de instalar los
   objetos y roles base. El registro usa el pool SQL de cliente, aun cuando el
   login use el pool genérico. No entregar esas credenciales SQL a usuarios.
2. Reiniciar la API y cambiar `REGISTRO_HABILITADO` a `true` en
   `web/js/config.js` para mostrar los enlaces de registro.
3. Con cuentas de prueba, comprobar registro, acceso denegado antes de activar,
   activación por administrador e inicio de sesión después de activar. Comprobar
   registros duplicados y que el contacto solo cambie el perfil de la sesión.
4. Confirmar estas decisiones provisionales con el docente antes de la entrega.

## Reportes provisionales

Se prepararon los objetos SQL y las instrucciones de gráficos en
`docs/proyecto_final/REPORTES_PERSONA2.md`. Todavía hay que instalar y validar
los objetos, construir los gráficos en Power BI y confirmar las propuestas con
el docente. También falta recuperar el archivo de reportes 1 y 2 de persona 1.

## Revisión de la integración recibida

- La estructura web, el inicio de sesión, el panel del personal y la base del
  portal de cliente están presentes; la web utiliza el cliente GraphQL compartido.
- El documento `docs/proyecto_final/WEB_Y_REPORTES_PERSONA1.md` menciona
  `db/sql/08_reportes_1_2.sql`, pero ese archivo no está en el repositorio
  integrado. Solicitarlo a persona 1 antes de intentar instalar esos reportes.
- Esta revisión fue estática. Faltan las pruebas en navegador con la API y SQL
  Server, incluidos el aislamiento entre clientes y el cambio de clave con
  sesiones válidas e inválidas. El procedimiento nuevo requiere instalación.

## Pantallas preparadas

El panel del personal incorpora los mantenimientos de rol, usuario, empleado,
aseguradora, caso, cotización y sus líneas, venta y sus líneas, y envío.
La auditoría se muestra solo para consulta administrativa. El menú y los
botones respetan los permisos existentes en los servicios; la API sigue siendo
la autoridad para comprobarlos. Las líneas muestran su subtotal y los totales
son los registrados por la base de datos.

El portal del cliente permite consultar sus datos y el historial de casos,
cotizaciones, ventas y envíos; las cotizaciones y ventas muestran sus líneas.
El modelo se muestra con su marca cuando está disponible en el catálogo; los
repuestos se identifican por número, pues la consulta existente no ofrece sus
nombres al cliente. El contacto propio se puede editar; el cliente no crea casos
ni realiza compras desde el portal en esta versión provisional.

Comprobar en navegador con datos de prueba: inicio con administrador, empleado
y dos clientes; permisos de cada pantalla; creación, edición y borrado de
registros permitidos; filtros, fechas, importes y detalles; que un cliente no
vea registros del otro; y manejo de errores y sesión vencida. Verificar en SQL
los efectos reales de cada operación y los totales calculados por la base.
