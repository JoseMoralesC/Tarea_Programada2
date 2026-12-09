-- Permite al cliente confirmar únicamente sus envíos que estén en camino.
USE [RepuestosAutomotrices];
GO
CREATE OR ALTER PROCEDURE dbo.ConfirmarMiRecepcion
    @IdUsuario int, @IdEnvio int
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @IdUsuario IS NULL OR @IdUsuario <= 0 OR @IdEnvio IS NULL OR @IdEnvio <= 0
        THROW 51102, 'Identificador no válido.', 1;
    -- Si la venta tiene una fecha futura, no se inventa una fecha de entrega.
    IF EXISTS (SELECT 1 FROM dbo.Envio e JOIN dbo.Venta v ON v.IdVenta=e.IdVenta
        JOIN dbo.Cotizacion co ON co.IdCotizacion=v.IdCotizacion
        JOIN dbo.Caso ca ON ca.IdCaso=co.IdCaso
        JOIN dbo.Aseguradora a ON a.IdAseguradora=ca.IdAseguradora
        JOIN dbo.Usuario u ON u.IdUsuario=a.IdUsuario JOIN dbo.Rol r ON r.IdRol=u.IdRol
        WHERE e.IdEnvio=@IdEnvio AND e.Estado='En camino' AND u.IdUsuario=@IdUsuario
          AND u.Activo=1 AND r.Nombre='Cliente' AND v.Fecha>GETUTCDATE())
        THROW 51224, 'La fecha de la venta está en el futuro.', 1;
    UPDATE e SET Estado='Entregado', FechaEntrega=GETUTCDATE()
    FROM dbo.Envio e JOIN dbo.Venta v ON v.IdVenta=e.IdVenta
    JOIN dbo.Cotizacion co ON co.IdCotizacion=v.IdCotizacion
    JOIN dbo.Caso ca ON ca.IdCaso=co.IdCaso
    JOIN dbo.Aseguradora a ON a.IdAseguradora=ca.IdAseguradora
    JOIN dbo.Usuario u ON u.IdUsuario=a.IdUsuario JOIN dbo.Rol r ON r.IdRol=u.IdRol
    WHERE e.IdEnvio=@IdEnvio AND e.Estado='En camino' AND u.IdUsuario=@IdUsuario
      AND u.Activo=1 AND r.Nombre='Cliente';
    IF @@ROWCOUNT <> 1 THROW 51223, 'Envío no disponible para confirmar.', 1;
END;
GO
GRANT EXECUTE ON OBJECT::dbo.ConfirmarMiRecepcion TO rol_api_cliente;
GO
