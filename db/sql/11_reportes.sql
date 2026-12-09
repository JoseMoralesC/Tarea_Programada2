USE RepuestosAutomotrices
GO

--REPORTE 1: VENTAS POR PERIODO Y MONTO
--CUANTO SE VENDE, CUANTO CUESTA LO VENDIDO Y CUANTO SE GANA EN CADA PERIODO
--DEVUELVE UNA FILA POR VENTA CON SU INGRESO, COSTO Y UTILIDAD
CREATE OR ALTER PROCEDURE dbo.Reporte1_VentasPeriodo
    @FechaInicio DATE = NULL,
    @FechaFin DATE = NULL,
    @IdAseguradora INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    SELECT V.IdVenta,
           CAST(V.Fecha AS DATE) AS Fecha,
           YEAR(V.Fecha) AS Anio,
           MONTH(V.Fecha) AS Mes,
           FORMAT(V.Fecha, 'yyyy-MM') AS AnioMes,
           A.Nombre AS Aseguradora,
           E.Nombre AS Empleado,
           SUM(DV.Cantidad) AS Unidades,
           SUM(DV.Cantidad * DV.Precio) AS Ingreso,
           SUM(DV.Cantidad * DV.Costo) AS CostoVenta,
           SUM(DV.Cantidad * (DV.Precio - DV.Costo)) AS Utilidad
    FROM Venta V
    INNER JOIN DetalleVenta DV ON DV.IdVenta = V.IdVenta
    INNER JOIN Cotizacion C ON C.IdCotizacion = V.IdCotizacion
    INNER JOIN Caso CA ON CA.IdCaso = C.IdCaso
    INNER JOIN Aseguradora A ON A.IdAseguradora = CA.IdAseguradora
    INNER JOIN Empleado E ON E.IdEmpleado = V.IdEmpleado
    WHERE (@FechaInicio IS NULL OR CAST(V.Fecha AS DATE) >= @FechaInicio)
      AND (@FechaFin IS NULL OR CAST(V.Fecha AS DATE) <= @FechaFin)
      AND (@IdAseguradora IS NULL OR A.IdAseguradora = @IdAseguradora)
    GROUP BY V.IdVenta, V.Fecha, A.Nombre, E.Nombre
    ORDER BY V.Fecha;
END
GO

--REPORTE 2: REPUESTOS VENDIDOS POR CANTIDAD Y PERIODO
--QUE REPUESTOS SE VENDEN MAS Y CUALES DEJAN MAS GANANCIA
--DEVUELVE UNA FILA POR LINEA VENDIDA CON EL REPUESTO, SU CATEGORIA Y SU UTILIDAD
CREATE OR ALTER PROCEDURE dbo.Reporte2_RepuestosVendidos
    @FechaInicio DATE = NULL,
    @FechaFin DATE = NULL,
    @IdCategoria INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    SELECT DV.IdDetalle,
           V.IdVenta,
           CAST(V.Fecha AS DATE) AS Fecha,
           YEAR(V.Fecha) AS Anio,
           MONTH(V.Fecha) AS Mes,
           FORMAT(V.Fecha, 'yyyy-MM') AS AnioMes,
           R.Codigo,
           R.Nombre AS Repuesto,
           CT.Nombre AS Categoria,
           B.Nombre AS Bodega,
           DV.Cantidad,
           DV.Precio,
           DV.Costo,
           DV.Cantidad * DV.Precio AS Ingreso,
           DV.Cantidad * (DV.Precio - DV.Costo) AS Utilidad
    FROM DetalleVenta DV
    INNER JOIN Venta V ON V.IdVenta = DV.IdVenta
    INNER JOIN Repuesto R ON R.IdRepuesto = DV.IdRepuesto
    INNER JOIN Categoria CT ON CT.IdCategoria = R.IdCategoria
    INNER JOIN Bodega B ON B.IdBodega = DV.IdBodega
    WHERE (@FechaInicio IS NULL OR CAST(V.Fecha AS DATE) >= @FechaInicio)
      AND (@FechaFin IS NULL OR CAST(V.Fecha AS DATE) <= @FechaFin)
      AND (@IdCategoria IS NULL OR CT.IdCategoria = @IdCategoria)
    ORDER BY V.Fecha;
END
GO

--REPORTE 3: DESEMPENO DE PROVEEDORES
--QUE PROVEEDORES CUMPLEN CON LOS DIAS DE ENTREGA PROMETIDOS Y TIENEN MENOS INCIDENCIAS
--DEVUELVE UNA FILA POR COMPRA CON LOS DIAS PROMETIDOS, LOS DIAS REALES Y LAS INCIDENCIAS
CREATE OR ALTER PROCEDURE dbo.Reporte3_DesempenoProveedores
    @FechaInicio DATE = NULL,
    @FechaFin DATE = NULL,
    @IdProveedor INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    
    WITH UNIDADES AS
    (
        SELECT IdCompra, SUM(Cantidad) AS UnidadesCompradas
        FROM DetalleCompra
        GROUP BY IdCompra
    ),
    
    INCIDENCIAS AS
    (
        SELECT IdCompra, COUNT(*) AS Incidencias, SUM(Cantidad) AS UnidadesConIncidencia
        FROM Incidencia
        WHERE IdCompra IS NOT NULL
        GROUP BY IdCompra
    )
    SELECT C.IdCompra,
           C.Fecha,
           YEAR(C.Fecha) AS Anio,
           MONTH(C.Fecha) AS Mes,
           FORMAT(C.Fecha, 'yyyy-MM') AS AnioMes,
           C.FechaRecepcion,
           P.Nombre AS Proveedor,
           P.DiasEntrega AS DiasPrometidos,
           DATEDIFF(DAY, C.Fecha, C.FechaRecepcion) AS DiasReales,
           CASE WHEN C.FechaRecepcion IS NULL THEN 'Pendiente'
                WHEN DATEDIFF(DAY, C.Fecha, C.FechaRecepcion) <= P.DiasEntrega THEN 'A tiempo'
                ELSE 'Atrasada'
           END AS Cumplimiento,
           ISNULL(U.UnidadesCompradas, 0) AS UnidadesCompradas,
           ISNULL(I.Incidencias, 0) AS Incidencias,
           ISNULL(I.UnidadesConIncidencia, 0) AS UnidadesConIncidencia,
           C.Total
    FROM Compra C
    INNER JOIN Proveedor P ON P.IdProveedor = C.IdProveedor
    LEFT JOIN UNIDADES U ON U.IdCompra = C.IdCompra
    LEFT JOIN INCIDENCIAS I ON I.IdCompra = C.IdCompra
    WHERE (@FechaInicio IS NULL OR C.Fecha >= @FechaInicio)
      AND (@FechaFin IS NULL OR C.Fecha <= @FechaFin)
      AND (@IdProveedor IS NULL OR P.IdProveedor = @IdProveedor)
    ORDER BY C.Fecha;
END
GO

--REPORTE 4: TIEMPOS Y COSTOS DE ENVIO
--CUANTO TARDAN LOS PEDIDOS EN SER ENTREGADOS Y CUANTO CUESTA ENTREGARLOS
--DEVUELVE UNA FILA POR ENVIO CON LOS DIAS DESDE LA VENTA HASTA LA ENTREGA Y SU COSTO
CREATE OR ALTER PROCEDURE dbo.Reporte4_EnviosTiempoCosto
    @FechaInicio DATE = NULL,
    @FechaFin DATE = NULL,
    @Estado VARCHAR(15) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    SELECT E.IdEnvio,
           V.IdVenta,
           CAST(V.Fecha AS DATE) AS FechaVenta,
           YEAR(V.Fecha) AS Anio,
           MONTH(V.Fecha) AS Mes,
           FORMAT(V.Fecha, 'yyyy-MM') AS AnioMes,
           CAST(E.FechaEntrega AS DATE) AS FechaEntrega,
           E.Estado,
           A.Nombre AS Aseguradora,
           DATEDIFF(DAY, V.Fecha, E.FechaEntrega) AS DiasEntrega,
           E.Costo AS CostoEnvio,
           V.Total AS TotalVenta,
           CAST(E.Costo * 100.0 / NULLIF(V.Total, 0) AS DECIMAL(5, 2)) AS CostoSobreVenta
    FROM Envio E
    INNER JOIN Venta V ON V.IdVenta = E.IdVenta
    INNER JOIN Cotizacion C ON C.IdCotizacion = V.IdCotizacion
    INNER JOIN Caso CA ON CA.IdCaso = C.IdCaso
    INNER JOIN Aseguradora A ON A.IdAseguradora = CA.IdAseguradora
    WHERE (@FechaInicio IS NULL OR CAST(V.Fecha AS DATE) >= @FechaInicio)
      AND (@FechaFin IS NULL OR CAST(V.Fecha AS DATE) <= @FechaFin)
      AND (@Estado IS NULL OR E.Estado = @Estado)
    ORDER BY V.Fecha;
END
GO

