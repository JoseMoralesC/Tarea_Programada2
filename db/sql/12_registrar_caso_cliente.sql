
USE [RepuestosAutomotrices];
GO

CREATE OR ALTER PROCEDURE dbo.RegistrarMiCaso
    @IdUsuario int,
    @IdModelo int,
    @Placa varchar(10)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @IdAseguradora int;
    SELECT @IdAseguradora = a.IdAseguradora
    FROM dbo.Aseguradora a
    JOIN dbo.Usuario u ON u.IdUsuario = a.IdUsuario
    JOIN dbo.Rol r ON r.IdRol = u.IdRol
    WHERE u.IdUsuario = @IdUsuario AND u.Activo = 1 AND r.Nombre = 'Cliente';
    IF @IdAseguradora IS NULL THROW 51101, 'Perfil de cliente no disponible.', 1;
    IF @IdModelo IS NULL OR NOT EXISTS (SELECT 1 FROM dbo.Modelo WHERE IdModelo = @IdModelo)
        THROW 51102, 'Modelo no disponible.', 1;
    IF NULLIF(LTRIM(RTRIM(@Placa)), '') IS NULL THROW 51102, 'Placa requerida.', 1;
    INSERT dbo.Caso (IdAseguradora, IdModelo, Placa, Estado, FechaApertura)
    VALUES (@IdAseguradora, @IdModelo, LTRIM(RTRIM(@Placa)), 'Abierto', GETUTCDATE());
    SELECT CONVERT(int, SCOPE_IDENTITY()) AS IdCaso;
END;
GO
GRANT EXECUTE ON OBJECT::dbo.RegistrarMiCaso TO rol_api_cliente;
GO

-- Responder una cotización propia no crea una venta ni reserva existencias.
CREATE OR ALTER PROCEDURE dbo.ResponderMiCotizacion
    @IdUsuario int,
    @IdCotizacion int,
    @Respuesta varchar(15)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @Respuesta IS NULL OR @Respuesta NOT IN ('Aprobada', 'Rechazada')
        THROW 51102, 'Respuesta no válida.', 1;
    BEGIN TRY
        BEGIN TRANSACTION;
        DECLARE @Estado varchar(15);
        SELECT @Estado = co.Estado
        FROM dbo.Cotizacion co WITH (UPDLOCK, HOLDLOCK)
        JOIN dbo.Caso ca ON ca.IdCaso = co.IdCaso
        JOIN dbo.Aseguradora a ON a.IdAseguradora = ca.IdAseguradora
        JOIN dbo.Usuario u ON u.IdUsuario = a.IdUsuario
        JOIN dbo.Rol r ON r.IdRol = u.IdRol
        WHERE co.IdCotizacion = @IdCotizacion AND u.IdUsuario = @IdUsuario
          AND u.Activo = 1 AND r.Nombre = 'Cliente';
        IF @Estado IS NULL THROW 51101, 'Cotización no disponible.', 1;
        IF @Estado <> 'Pendiente' THROW 51103, 'La cotización ya fue respondida.', 1;
        IF NOT EXISTS (SELECT 1 FROM dbo.DetalleCotizacion WITH (UPDLOCK, HOLDLOCK) WHERE IdCotizacion = @IdCotizacion)
            THROW 51103, 'La cotización no tiene detalles.', 1;
        UPDATE dbo.DetalleCotizacion
        SET Estado = CASE @Respuesta WHEN 'Aprobada' THEN 'Aprobado' ELSE 'Rechazado' END
        WHERE IdCotizacion = @IdCotizacion;
        UPDATE dbo.Cotizacion SET Estado = @Respuesta WHERE IdCotizacion = @IdCotizacion;
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO
GRANT EXECUTE ON OBJECT::dbo.ResponderMiCotizacion TO rol_api_cliente;
GO
