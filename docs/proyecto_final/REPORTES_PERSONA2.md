# Reportes 3 y 4: propuestas provisionales

Están sujetos a las observaciones del docente. El script
`db/sql/10_reportes_3_4_provisionales.sql` crea una vista y un procedimiento
para cada reporte. No cambia ni carga datos. Una fila representa una compra o
una cotización, evitando multiplicar totales por sus líneas.

| Reporte | Vista para Excel o Power BI | Medidas | Filtros sugeridos |
| --- | --- | --- | --- |
| Compras por proveedor | `dbo.vw_Reporte3_ComprasProveedor` | Conteo de IdCompra y suma de Total | Fecha, Proveedor |
| Cotizaciones por estado | `dbo.vw_Reporte4_CotizacionesEstado` | Conteo de IdCotizacion y suma de Total | Fecha, Estado |

El estado es el **estado actual** de la cotización; no representa cambios de
estado a lo largo del tiempo. Los totales son los valores registrados en cada
cabecera. El rango de fechas de los procedimientos incluye ambos extremos.

## Construir los gráficos en Power BI

1. Después de ejecutar el script en SSMS, conectarse a SQL Server desde Power BI
   Desktop y seleccionar ambas vistas con una cuenta autorizada para reportes.
2. Para compras, insertar un gráfico de barras con `Proveedor` en el eje y
   suma de `Total` como valor; añadir segmentadores de `Fecha` y `Proveedor`.
3. Para cotizaciones, insertar un gráfico de columnas con `Estado` en el eje y
   conteo de `IdCotizacion` como valor; añadir segmentadores de `Fecha` y
   `Estado`. Se puede añadir otra visualización con la suma de `Total`.
4. Actualizar los datos, contrastar resultados con los procedimientos y guardar
   el archivo de Power BI en la carpeta de entrega.

Ejemplos para SSMS, ajustando fechas a los datos existentes:

```sql
EXEC dbo.Reporte3_ComprasProveedor @Desde = '2026-01-01', @Hasta = '2026-12-31';
EXEC dbo.Reporte4_CotizacionesEstado @Desde = '2026-01-01', @Hasta = '2026-12-31';
```

Las vistas y procedimientos no han sido instalados ni probados en SQL Server;
los gráficos todavía deben construirse y validarse con datos reales.
