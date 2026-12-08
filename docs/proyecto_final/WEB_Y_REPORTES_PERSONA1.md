# Proyecto final - Persona 1

Tareas 3, 7 y 9: sitio web y reportes 1 y 2. La web solo usa la API GraphQL; no se conecta directo a SQL Server.

## Cómo ejecutarlo

```powershell
npm start      # API en http://localhost:4000/
npm run web    # Sitio en http://localhost:5500/
```

La dirección de la API y los datos de la empresa se cambian en `web/js/config.js`.

## Archivos

| Archivo | Función |
| --- | --- |
| `web/index.html`, `web/js/inicio.js` | Página general de la empresa |
| `web/login.html`, `web/js/login.js` | Inicio de sesión y envío según el rol |
| `web/panel.html`, `web/js/panel.js` | Página principal del personal y detalle de compras |
| `web/cliente.html` | Base del perfil cliente (tarea 6) |
| `web/js/api.js` | Conexión con GraphQL y manejo de la sesión |
| `web/js/tablas.js` | Definición de las 12 pantallas de mantenimiento |
| `web/js/mantenimiento.js` | Pantalla de mantenimiento reutilizable |
| `scripts/servir-web.mjs` | Servidor del sitio (`npm run web`) |
| `db/sql/08_reportes_1_2.sql` | Vistas y procedimientos de los reportes 1 y 2 |

## Reportes

Primero se ejecuta `db/sql/08_reportes_1_2.sql` en SSMS.

- Reporte 1, ventas por período: `vw_Reporte1_VentasPeriodo` y `ReporteVentasPorPeriodo`.
- Reporte 2, repuestos vendidos: `vw_Reporte2_RepuestosVendidos` y `ReporteRepuestosVendidos`.

En Power BI se conectan las dos vistas y se arman los gráficos con segmentaciones por fecha.

## Pendiente

- Tarea 5: registro, activación y cambio de clave. Depende de los servicios de la tarea 4.
