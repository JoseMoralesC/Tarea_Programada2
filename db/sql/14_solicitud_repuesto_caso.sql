-- Ejecutar después de 12 y 13, en una copia o con respaldo previo.
-- Los casos anteriores conservan su descripción y no se les inventa una selección.
USE [RepuestosAutomotrices];
GO
IF COL_LENGTH('dbo.Caso', 'IdRepuestoSolicitado') IS NULL
    ALTER TABLE dbo.Caso ADD IdRepuestoSolicitado int NULL;
IF COL_LENGTH('dbo.Caso', 'TipoAtencion') IS NULL
    ALTER TABLE dbo.Caso ADD TipoAtencion varchar(20) NULL;
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE parent_object_id=OBJECT_ID('dbo.Caso') AND name='FK_Caso_RepuestoSolicitado')
    ALTER TABLE dbo.Caso WITH CHECK ADD CONSTRAINT FK_Caso_RepuestoSolicitado FOREIGN KEY (IdRepuestoSolicitado) REFERENCES dbo.Repuesto(IdRepuesto);
GO
CREATE OR ALTER PROCEDURE dbo.ConsultarRepuestosParaCaso
AS
BEGIN
    SET NOCOUNT ON;
    SELECT IdRepuesto, Codigo, Nombre FROM dbo.Repuesto WHERE Activo=1 ORDER BY Nombre, Codigo;
END;
GO
CREATE OR ALTER PROCEDURE dbo.ConsultarCasos
    @IdCaso int = NULL, @IdAseguradora int = NULL, @IdUsuario int = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT t.IdCaso, t.IdAseguradora, t.IdModelo, t.Placa, t.Estado, t.FechaApertura,
           t.Descripcion, t.IdRepuestoSolicitado, t.TipoAtencion
    FROM dbo.Caso t JOIN dbo.Aseguradora a ON a.IdAseguradora=t.IdAseguradora
    WHERE (@IdCaso IS NULL OR t.IdCaso=@IdCaso)
      AND (@IdAseguradora IS NULL OR t.IdAseguradora=@IdAseguradora)
      AND (@IdUsuario IS NULL OR a.IdUsuario=@IdUsuario)
    ORDER BY t.IdCaso;
END;
GO
CREATE OR ALTER PROCEDURE dbo.RegistrarMiCaso
    @IdUsuario int, @IdModelo int, @Placa varchar(10), @IdRepuesto int, @TipoAtencion varchar(20)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @IdAseguradora int, @NombreRepuesto nvarchar(120);
    SELECT @IdAseguradora=a.IdAseguradora FROM dbo.Aseguradora a
    JOIN dbo.Usuario u ON u.IdUsuario=a.IdUsuario JOIN dbo.Rol r ON r.IdRol=u.IdRol
    WHERE u.IdUsuario=@IdUsuario AND u.Activo=1 AND r.Nombre='Cliente';
    IF @IdAseguradora IS NULL THROW 51101, 'Perfil de cliente no disponible.', 1;
    IF @IdModelo IS NULL OR NOT EXISTS (SELECT 1 FROM dbo.Modelo WHERE IdModelo=@IdModelo)
        THROW 51102, 'Modelo no disponible.', 1;
    IF NULLIF(LTRIM(RTRIM(@Placa)), '') IS NULL THROW 51102, 'Placa requerida.', 1;
    SELECT @NombreRepuesto=Nombre FROM dbo.Repuesto WHERE IdRepuesto=@IdRepuesto AND Activo=1;
    IF @NombreRepuesto IS NULL THROW 51102, 'Repuesto no disponible.', 1;
    IF @TipoAtencion IS NULL OR @TipoAtencion NOT IN ('Cotizacion','Disponibilidad','Asesoria')
        THROW 51102, 'Tipo de atención no válido.', 1;
    INSERT dbo.Caso (IdAseguradora,IdModelo,Placa,Estado,FechaApertura,Descripcion,IdRepuestoSolicitado,TipoAtencion)
    VALUES (@IdAseguradora,@IdModelo,LTRIM(RTRIM(@Placa)),'Abierto',GETUTCDATE(),
            CONCAT(@TipoAtencion, N': ', @NombreRepuesto),@IdRepuesto,@TipoAtencion);
    SELECT CONVERT(int,SCOPE_IDENTITY()) AS IdCaso;
END;
GO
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
          AND c.Estado='Abierto'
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
GRANT EXECUTE ON OBJECT::dbo.ConsultarRepuestosParaCaso TO rol_api_cliente;
GO
