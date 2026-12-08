# Avance de persona 2

## Cambio de clave propia

Se preparó `db/sql/08_cambiar_clave_propia.sql` y la mutación GraphQL
`cambiarMiClave`. La persona debe iniciar sesión y proporcionar su clave actual;
el servidor obtiene el identificador de la sesión y guarda la nueva clave con
el mismo formato de hash usado por el mantenimiento de usuarios. Al completarse
el cambio se cierran todas las sesiones de esa cuenta y debe iniciarse sesión
de nuevo. No se habilitó el mantenimiento general de usuarios para clientes.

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

## Pendientes para acordar e integrar

- Confirmar con el docente el registro, activación, datos editables y actividades
  del cliente, antes de implementar esos flujos.
- Coordinar con persona 1 la integración con su estructura web y sus cambios.
- Confirmar los reportes 3 y 4, sus medidas y filtros antes de preparar sus
  objetos SQL y gráficos. Los reportes y actividades manuales siguen pendientes.
- Desarrollar las pantallas asignadas de cliente y mantenimiento cuando esté
  disponible la estructura compartida y se definan los permisos aplicables.
