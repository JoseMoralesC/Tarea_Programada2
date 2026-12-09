# Sistema de gestión de repuestos automotrices

Proyecto académico del curso **TI-156 Bases de Datos Avanzadas**. El sistema modela la operación de una empresa que abastece repuestos a aseguradoras: organiza el catálogo, controla existencias y relaciona las compras a proveedores con los casos, cotizaciones, ventas y envíos de los clientes.

El enfoque del proyecto es integrar una base de datos relacional con una aplicación web y servicios GraphQL. Las reglas de negocio se apoyan en procedimientos almacenados, restricciones y triggers de SQL Server. Los datos también alimentan reportes y gráficos para analizar el desempeño del negocio.

## ¿Qué permite hacer?

- **Personal y administración:** consultar y mantener catálogos, repuestos, bodegas, inventario, compras, incidencias, movimientos, casos, cotizaciones, ventas y envíos. Las opciones disponibles dependen del rol de la sesión.
- **Clientes:** registrar casos seleccionando un repuesto y el tipo de atención, corregir casos abiertos sin respuesta ni cotización, consultar su historial y las respuestas del personal, aprobar o rechazar cotizaciones pendientes y actualizar su nombre, contacto y dirección habitual. También pueden cambiar la dirección de envíos pendientes y confirmar la recepción de sus envíos en camino. El personal procesa las ventas por separado; responder una cotización no genera una venta ni reserva existencias.
- **Cuentas:** registrar clientes, activar las cuentas desde administración y cambiar la contraseña propia. El registro crea una cuenta inactiva que un administrador debe activar.
- **Análisis:** consultar información de ventas, repuestos, proveedores y envíos mediante procedimientos SQL y un libro de Excel con gráficos.

## Arquitectura y tecnologías

```text
Navegador: HTML, CSS y JavaScript
             │
             ▼  solicitudes GraphQL
API: Node.js + Apollo Server
             │
             ▼  procedimientos almacenados
SQL Server: tablas, restricciones, triggers y funciones
             │
             └── Excel: consultas SQL, tablas dinámicas y gráficos
```

La aplicación web se comunica con la base **a través de la API**, sin conexión SQL directa desde el navegador. Para los reportes, Excel utiliza una conexión a SQL Server y consulta los procedimientos correspondientes.

La API administra sesiones y aplica permisos según el perfil. Administrador y empleado comparten la conexión SQL de personal, aunque la API limita sus operaciones; el cliente usa una conexión distinta y consulta su propia información. El acceso genérico de lectura al catálogo es opcional. Las sesiones se mantienen en memoria y se invalidan al reiniciar el servidor.

## Requisitos

- Node.js 22 o posterior y npm.
- Una instancia accesible de SQL Server con la base `RepuestosAutomotrices`, sus procedimientos, roles y cuentas de la aplicación configurados.
- SQL Server Management Studio (SSMS) para administrar la base y ejecutar los scripts SQL.
- Microsoft Excel de escritorio para consultar y actualizar el libro de reportes; se necesita acceso a SQL Server para actualizar sus datos.

La [guía de instalación SQL](docs/INSTALACION_SQL.md) describe la preparación de una instancia nueva, incluidos los requisitos del ensamblado CLR utilizado para verificar contraseñas. **Algunos comandos automatizados de esa guía hacen referencia a archivos que ya no están en este repositorio**; revisa los pasos y scripts disponibles antes de ejecutarlos.

## Configuración y ejecución

1. Instala las dependencias desde la raíz del proyecto:

   ```powershell
   npm ci
   ```
2. Crea un archivo local `.env` en la raíz y completa los datos de tu entorno. El archivo `.env.example` ya no está incluido; esta es una referencia de las variables utilizadas por la API:

   ```dotenv
   PORT=4000
   DB_SERVER=servidor_sql
   DB_PORT=1433
   DB_DATABASE=RepuestosAutomotrices
   DB_ENCRYPT=true
   DB_TRUST_SERVER_CERTIFICATE=false

   DB_CLIENT_USER=usuario_sql_cliente
   DB_CLIENT_PASSWORD=clave_sql_cliente
   DB_EMPLOYEE_USER=usuario_sql_empleado
   DB_EMPLOYEE_PASSWORD=clave_sql_empleado

   DB_GENERIC_ENABLED=false
   DB_LOGIN_ROLE=cliente
   ```

   Sustituye los valores por los de tu instancia y ajusta las opciones de cifrado y certificado a su configuración. Las cuentas SQL de cliente y personal deben ser diferentes; no son las mismas credenciales con las que una persona inicia sesión en la web. Si habilitas el acceso genérico, también debes definir `DB_GENERIC_USER` y `DB_GENERIC_PASSWORD`. Usa `DB_LOGIN_ROLE=generico` solo cuando ese acceso esté habilitado. Mantén las contraseñas fuera del repositorio y entre comillas en `.env` si contienen `#`.
3. Verifica que la base tenga instalados los objetos necesarios para las funciones que utilizarás. Además de los objetos base, `db/sql` contiene los scripts de cambio de contraseña, registro de clientes, [casos y respuestas de cotizaciones](db/sql/12_registrar_caso_cliente.sql), [autogestión del cliente](db/sql/13_autogestion_cliente.sql), [selección de repuesto y atención](db/sql/14_solicitud_repuesto_caso.sql), [atención de casos](db/sql/15_atencion_casos.sql), [reglas del flujo comercial](db/sql/16_reglas_flujo.sql), [dirección habitual de entrega](db/sql/17_direccion_entrega_cliente.sql), [confirmación de recepción](db/sql/18_confirmar_recepcion_cliente.sql) y reportes. Ejecuta los scripts 12 a 18 en ese orden. Revisa las instrucciones y el estado de la base antes de ejecutar scripts; si reaplicas uno anterior, vuelve a aplicar los posteriores.
4. Inicia la API:

   ```powershell
   npm start
   ```

   GraphQL queda disponible por defecto en [http://localhost:4000/](http://localhost:4000/). Para desarrollo con reinicio automático se puede usar `npm run dev`.
5. En otra terminal, inicia el sitio:

   ```powershell
   npm run web
   ```

   Abre [http://localhost:5500/](http://localhost:5500/). La dirección de la API, los datos públicos de la empresa y la opción para mostrar el registro se configuran en [`web/js/config.js`](web/js/config.js).

## Reportes y gráficos

Los procedimientos definitivos están en [`db/sql/11_reportes.sql`](db/sql/11_reportes.sql):

| Reporte                    | Pregunta que ayuda a responder                                        |
| -------------------------- | --------------------------------------------------------------------- |
| Ventas por período        | ¿Cuánto se vende, cuánto cuesta lo vendido y cuál es la utilidad? |
| Repuestos vendidos         | ¿Qué repuestos se venden más y cuáles generan mayor utilidad?     |
| Desempeño de proveedores  | ¿Cuáles cumplen sus plazos y registran menos incidencias?           |
| Tiempos y costos de envío | ¿Cuánto tardan las entregas y cuánto cuesta realizarlas?           |

El libro [`graficos/Reportes 2026.xlsm`](<graficos/Reportes%202026.xlsm>) reúne el dashboard, los paneles y las consultas de los reportes. En Excel se puede usar **Datos → Actualizar todo** para consultar nuevamente la información; la conexión y los permisos deben estar disponibles en el equipo. El dashboard permite elegir año y mes y presenta una selección de repuestos y proveedores. Los datos de demostración deben identificarse como ficticios al presentar los resultados. Revisa la configuración de autenticación del libro antes de compartirlo, ya que sus conexiones pueden contener credenciales guardadas.

## Estructura del repositorio

| Ruta                      | Contenido                                                                       |
| ------------------------- | ------------------------------------------------------------------------------- |
| [`web/`](web/)           | Interfaz web para visitantes, personal y clientes.                              |
| [`src/`](src/)           | Servidor GraphQL, autenticación, conexión a SQL Server y módulos de negocio. |
| [`db/`](db/)             | Exportación de la base y scripts de permisos, funcionalidades y reportes.      |
| [`graficos/`](graficos/) | Libro de Excel con consultas y visualizaciones.                                 |
| [`test/`](test/)         | Pruebas automatizadas de la API.                                                |
| [`scripts/`](scripts/)   | Servidor local de la web y scripts SQL auxiliares.                              |
| [`docs/`](docs/)         | Enunciados, documentación técnica y evidencias.                               |

Para detalles adicionales consulta la [guía de la API](docs/API.md) y el [inventario de tablas y relaciones](docs/info_bd/INVENTARIO.md).

## Pruebas

```powershell
npm test
```

Las pruebas automatizadas utilizan respuestas SQL simuladas para comprobar comportamientos de la API; no sustituyen la revisión de los flujos web y la integración con una base real.
