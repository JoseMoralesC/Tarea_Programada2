-- Propuestas provisionales: confirmar medidas, filtros y visualización con el docente.
-- Una fila por compra o cotización permite filtrar fechas en Excel/Power BI
-- sin duplicar totales por unir las líneas de detalle.
CREATE OR ALTER VIEW dbo.vw_Reporte3_ComprasProveedor AS
    SELECT c.IdCompra, c.Fecha, c.FechaRecepcion, p.IdProveedor,
           p.Nombre AS Proveedor, c.IdBodega, c.Total
    FROM dbo.Compra AS c
    JOIN dbo.Proveedor AS p ON p.IdProveedor = c.IdProveedor;
GO

CREATE OR ALTER VIEW dbo.vw_Reporte4_CotizacionesEstado AS
    SELECT c.IdCotizacion, c.Fecha, c.Estado, c.IdCaso,
           ca.IdAseguradora, a.Nombre AS Aseguradora, c.Total
    FROM dbo.Cotizacion AS c
    JOIN dbo.Caso AS ca ON ca.IdCaso = c.IdCaso
    JOIN dbo.Aseguradora AS a ON a.IdAseguradora = ca.IdAseguradora;
GO

CREATE OR ALTER PROCEDURE dbo.Reporte3_ComprasProveedor
    @Desde DATE = NULL, @Hasta DATE = NULL, @IdProveedor INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @Desde > @Hasta THROW 51102, 'El inicio no puede ser posterior al fin.', 1;
    SELECT IdProveedor, Proveedor, COUNT_BIG(*) AS CantidadCompras,
           SUM(CONVERT(DECIMAL(19,2), Total)) AS TotalCompras
    FROM dbo.vw_Reporte3_ComprasProveedor
    WHERE (@Desde IS NULL OR Fecha >= @Desde)
      AND (@Hasta IS NULL OR Fecha <= @Hasta)
      AND (@IdProveedor IS NULL OR IdProveedor = @IdProveedor)
    GROUP BY IdProveedor, Proveedor
    ORDER BY TotalCompras DESC, Proveedor;
END;
GO

CREATE OR ALTER PROCEDURE dbo.Reporte4_CotizacionesEstado
    @Desde DATE = NULL, @Hasta DATE = NULL, @Estado VARCHAR(15) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @Desde > @Hasta THROW 51102, 'El inicio no puede ser posterior al fin.', 1;
    SELECT Estado, COUNT_BIG(*) AS CantidadCotizaciones,
           SUM(CONVERT(DECIMAL(19,2), Total)) AS TotalCotizado
    FROM dbo.vw_Reporte4_CotizacionesEstado
    WHERE (@Desde IS NULL OR CONVERT(DATE, Fecha) >= @Desde)
      AND (@Hasta IS NULL OR CONVERT(DATE, Fecha) <= @Hasta)
      AND (@Estado IS NULL OR Estado = @Estado)
    GROUP BY Estado
    ORDER BY Estado;
END;
GO
