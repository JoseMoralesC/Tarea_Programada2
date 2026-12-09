-- Ejecutar después de 12, 13 y 14 en RepuestosAutomotrices.
USE [RepuestosAutomotrices];
GO
IF COL_LENGTH('dbo.Caso', 'Respuesta') IS NULL
    ALTER TABLE dbo.Caso ADD Respuesta nvarchar(1000) NULL;
IF COL_LENGTH('dbo.Caso', 'FechaRespuesta') IS NULL
    ALTER TABLE dbo.Caso ADD FechaRespuesta datetime NULL;
GO
CREATE OR ALTER PROCEDURE dbo.ConsultarCasos
    @IdCaso int = NULL, @IdAseguradora int = NULL, @IdUsuario int = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT t.IdCaso, t.IdAseguradora, t.IdModelo, t.Placa, t.Estado, t.FechaApertura,
           t.Descripcion, t.IdRepuestoSolicitado, t.TipoAtencion, t.Respuesta, t.FechaRespuesta
    FROM dbo.Caso t JOIN dbo.Aseguradora a ON a.IdAseguradora=t.IdAseguradora
    WHERE (@IdCaso IS NULL OR t.IdCaso=@IdCaso)
      AND (@IdAseguradora IS NULL OR t.IdAseguradora=@IdAseguradora)
      AND (@IdUsuario IS NULL OR a.IdUsuario=@IdUsuario)
    ORDER BY t.IdCaso;
END;
GO
CREATE OR ALTER PROCEDURE dbo.AtenderCaso
    @IdUsuario int, @IdCaso int, @Respuesta nvarchar(1000),
    @Cantidad int = NULL, @Precio decimal(10,2) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @IdEmpleado int, @Tipo varchar(20), @IdRepuesto int, @Estado varchar(20),
            @RespuestaExistente nvarchar(1000), @IdCotizacion int;
    SELECT @IdEmpleado=e.IdEmpleado FROM dbo.Empleado e
    JOIN dbo.Usuario u ON u.IdUsuario=e.IdUsuario JOIN dbo.Rol r ON r.IdRol=u.IdRol
    WHERE u.IdUsuario=@IdUsuario AND u.Activo=1 AND r.Nombre IN ('Empleado','Administrador');
    IF @IdEmpleado IS NULL THROW 51101, 'Perfil de empleado no disponible.', 1;
    IF NULLIF(LTRIM(RTRIM(@Respuesta)), N'') IS NULL THROW 51102, 'Respuesta requerida.', 1;
    BEGIN TRY
        BEGIN TRANSACTION;
        SELECT @Tipo=TipoAtencion, @IdRepuesto=IdRepuestoSolicitado, @Estado=Estado,
               @RespuestaExistente=Respuesta
        FROM dbo.Caso WITH (UPDLOCK, HOLDLOCK) WHERE IdCaso=@IdCaso;
        IF @Estado IS NULL THROW 51101, 'Caso no disponible.', 1;
        IF @Estado NOT IN ('Abierto','En proceso') OR @RespuestaExistente IS NOT NULL
            THROW 51103, 'El caso ya fue atendido o no está disponible.', 1;
        IF @Tipo='Cotizacion'
        BEGIN
            IF @Cantidad IS NULL OR @Cantidad < 1 OR @Precio IS NULL OR @Precio < 0
                THROW 51102, 'Indique cantidad y precio válidos.', 1;
            IF NOT EXISTS (SELECT 1 FROM dbo.Repuesto WHERE IdRepuesto=@IdRepuesto AND Activo=1)
                THROW 51103, 'El repuesto solicitado ya no está disponible.', 1;
            IF EXISTS (SELECT 1 FROM dbo.Cotizacion WITH (UPDLOCK,HOLDLOCK) WHERE IdCaso=@IdCaso)
                THROW 51103, 'El caso ya tiene una cotización.', 1;
            INSERT dbo.Cotizacion (IdCaso,IdEmpleado,Fecha,Estado,Total)
            VALUES (@IdCaso,@IdEmpleado,GETUTCDATE(),'Pendiente',0);
            SET @IdCotizacion=CONVERT(int,SCOPE_IDENTITY());
            INSERT dbo.DetalleCotizacion (IdCotizacion,IdRepuesto,Cantidad,Precio,Estado)
            VALUES (@IdCotizacion,@IdRepuesto,@Cantidad,@Precio,'Pendiente');
            UPDATE dbo.Cotizacion SET Total=CONVERT(decimal(12,2), @Cantidad * @Precio)
            WHERE IdCotizacion=@IdCotizacion;
        END;
        UPDATE dbo.Caso SET Respuesta=LTRIM(RTRIM(@Respuesta)), FechaRespuesta=GETUTCDATE(), Estado='En proceso'
        WHERE IdCaso=@IdCaso;
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO
-- Una respuesta ya enviada también impide editar la solicitud desde el portal.
CREATE OR ALTER PROCEDURE dbo.ModificarMiCaso
    @IdUsuario int, @IdCaso int, @IdModelo int, @Placa varchar(10), @IdRepuesto int, @TipoAtencion varchar(20)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @NombreRepuesto nvarchar(120);
    IF @IdModelo IS NULL OR NOT EXISTS (SELECT 1 FROM dbo.Modelo WHERE IdModelo=@IdModelo)
        THROW 51102, 'Modelo no disponible.', 1;
    IF NULLIF(LTRIM(RTRIM(@Placa)), '') IS NULL THROW 51102, 'Placa requerida.', 1;
    SELECT @NombreRepuesto=Nombre FROM dbo.Repuesto WHERE IdRepuesto=@IdRepuesto AND Activo=1;
    IF @NombreRepuesto IS NULL THROW 51102, 'Repuesto no disponible.', 1;
    IF @TipoAtencion IS NULL OR @TipoAtencion NOT IN ('Cotizacion','Disponibilidad','Asesoria')
        THROW 51102, 'Tipo de atención no válido.', 1;
    BEGIN TRY
        BEGIN TRANSACTION;
        UPDATE c SET IdModelo=@IdModelo, Placa=LTRIM(RTRIM(@Placa)),
            Descripcion=CONCAT(@TipoAtencion, N': ', @NombreRepuesto),
            IdRepuestoSolicitado=@IdRepuesto, TipoAtencion=@TipoAtencion
        FROM dbo.Caso c WITH (UPDLOCK,HOLDLOCK)
        JOIN dbo.Aseguradora a ON a.IdAseguradora=c.IdAseguradora
        JOIN dbo.Usuario u ON u.IdUsuario=a.IdUsuario JOIN dbo.Rol r ON r.IdRol=u.IdRol
        WHERE c.IdCaso=@IdCaso AND u.IdUsuario=@IdUsuario AND u.Activo=1 AND r.Nombre='Cliente'
          AND c.Estado='Abierto' AND c.Respuesta IS NULL
          AND NOT EXISTS (SELECT 1 FROM dbo.Cotizacion co WITH (UPDLOCK,HOLDLOCK) WHERE co.IdCaso=c.IdCaso);
        IF @@ROWCOUNT <> 1 THROW 51103, 'Caso no disponible para edición.', 1;
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO
GRANT EXECUTE ON OBJECT::dbo.AtenderCaso TO rol_api_empleado;
GO
