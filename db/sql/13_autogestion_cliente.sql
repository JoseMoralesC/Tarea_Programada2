
USE [RepuestosAutomotrices];
GO
IF COL_LENGTH('dbo.Caso', 'Descripcion') IS NULL
    ALTER TABLE dbo.Caso ADD Descripcion nvarchar(500) NULL;
GO
CREATE OR ALTER PROCEDURE dbo.ConsultarCasos
    @IdCaso int = NULL, @IdAseguradora int = NULL, @IdUsuario int = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT t.IdCaso, t.IdAseguradora, t.IdModelo, t.Placa, t.Estado, t.FechaApertura, t.Descripcion
    FROM dbo.Caso t JOIN dbo.Aseguradora a ON a.IdAseguradora=t.IdAseguradora
    WHERE (@IdCaso IS NULL OR t.IdCaso=@IdCaso)
      AND (@IdAseguradora IS NULL OR t.IdAseguradora=@IdAseguradora)
      AND (@IdUsuario IS NULL OR a.IdUsuario=@IdUsuario)
    ORDER BY t.IdCaso;
END;
GO
CREATE OR ALTER PROCEDURE dbo.RegistrarMiCaso
    @IdUsuario int, @IdModelo int, @Placa varchar(10), @Descripcion nvarchar(500) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @IdAseguradora int;
    SELECT @IdAseguradora = a.IdAseguradora
    FROM dbo.Aseguradora a JOIN dbo.Usuario u ON u.IdUsuario=a.IdUsuario
    JOIN dbo.Rol r ON r.IdRol=u.IdRol
    WHERE u.IdUsuario=@IdUsuario AND u.Activo=1 AND r.Nombre='Cliente';
    IF @IdAseguradora IS NULL THROW 51101, 'Perfil de cliente no disponible.', 1;
    IF @IdModelo IS NULL OR NOT EXISTS (SELECT 1 FROM dbo.Modelo WHERE IdModelo=@IdModelo)
        THROW 51102, 'Modelo no disponible.', 1;
    IF NULLIF(LTRIM(RTRIM(@Placa)), '') IS NULL THROW 51102, 'Placa requerida.', 1;
    IF @Descripcion IS NOT NULL AND NULLIF(LTRIM(RTRIM(@Descripcion)), '') IS NULL
        THROW 51102, 'Descripción vacía.', 1;
    INSERT dbo.Caso (IdAseguradora,IdModelo,Placa,Estado,FechaApertura,Descripcion)
    VALUES (@IdAseguradora,@IdModelo,LTRIM(RTRIM(@Placa)),'Abierto',GETUTCDATE(),LTRIM(RTRIM(@Descripcion)));
    SELECT CONVERT(int,SCOPE_IDENTITY()) AS IdCaso;
END;
GO
CREATE OR ALTER PROCEDURE dbo.ModificarMiCaso
    @IdUsuario int, @IdCaso int, @IdModelo int, @Placa varchar(10), @Descripcion nvarchar(500)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @IdModelo IS NULL OR NOT EXISTS (SELECT 1 FROM dbo.Modelo WHERE IdModelo=@IdModelo)
        THROW 51102, 'Modelo no disponible.', 1;
    IF NULLIF(LTRIM(RTRIM(@Placa)), '') IS NULL OR NULLIF(LTRIM(RTRIM(@Descripcion)), '') IS NULL
        THROW 51102, 'Placa y descripción son requeridas.', 1;
    BEGIN TRY
        BEGIN TRANSACTION;
        -- Evitar que cambie un caso con una cotización ya preparada.
        UPDATE c SET IdModelo=@IdModelo, Placa=LTRIM(RTRIM(@Placa)), Descripcion=LTRIM(RTRIM(@Descripcion))
        FROM dbo.Caso c WITH (UPDLOCK, HOLDLOCK)
        JOIN dbo.Aseguradora a ON a.IdAseguradora=c.IdAseguradora
        JOIN dbo.Usuario u ON u.IdUsuario=a.IdUsuario JOIN dbo.Rol r ON r.IdRol=u.IdRol
        WHERE c.IdCaso=@IdCaso AND u.IdUsuario=@IdUsuario AND u.Activo=1 AND r.Nombre='Cliente'
          AND c.Estado='Abierto'
          AND NOT EXISTS (SELECT 1 FROM dbo.Cotizacion co WITH (UPDLOCK, HOLDLOCK) WHERE co.IdCaso=c.IdCaso);
        IF @@ROWCOUNT <> 1 THROW 51103, 'Caso no disponible para edición.', 1;
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO
CREATE OR ALTER PROCEDURE dbo.ModificarMiDireccionEnvio
    @IdUsuario int, @IdEnvio int, @Direccion nvarchar(200)
AS
BEGIN
    SET NOCOUNT ON;
    IF NULLIF(LTRIM(RTRIM(@Direccion)), '') IS NULL THROW 51102, 'Dirección requerida.', 1;
    UPDATE e SET Direccion=LTRIM(RTRIM(@Direccion))
    FROM dbo.Envio e JOIN dbo.Venta v ON v.IdVenta=e.IdVenta
    JOIN dbo.Cotizacion co ON co.IdCotizacion=v.IdCotizacion
    JOIN dbo.Caso ca ON ca.IdCaso=co.IdCaso
    JOIN dbo.Aseguradora a ON a.IdAseguradora=ca.IdAseguradora
    JOIN dbo.Usuario u ON u.IdUsuario=a.IdUsuario JOIN dbo.Rol r ON r.IdRol=u.IdRol
    WHERE e.IdEnvio=@IdEnvio AND e.Estado='Pendiente' AND u.IdUsuario=@IdUsuario
      AND u.Activo=1 AND r.Nombre='Cliente';
    IF @@ROWCOUNT <> 1 THROW 51103, 'Envío no disponible para edición.', 1;
END;
GO
CREATE OR ALTER PROCEDURE dbo.ModificarContactoPropio
    @IdUsuario int, @CambiarTelefono bit, @CambiarCorreo bit,
    @Telefono varchar(15) = NULL, @Correo varchar(100) = NULL, @Nombre nvarchar(100) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF ISNULL(@CambiarTelefono,0)=0 AND ISNULL(@CambiarCorreo,0)=0 AND @Nombre IS NULL
        THROW 51102, 'Debe indicar cambios.', 1;
    IF @Nombre IS NOT NULL AND NULLIF(LTRIM(RTRIM(@Nombre)), '') IS NULL
        THROW 51102, 'Nombre requerido.', 1;
    UPDATE a SET Nombre=COALESCE(LTRIM(RTRIM(@Nombre)),a.Nombre),
        Telefono=CASE WHEN @CambiarTelefono=1 THEN @Telefono ELSE a.Telefono END,
        Correo=CASE WHEN @CambiarCorreo=1 THEN @Correo ELSE a.Correo END
    FROM dbo.Aseguradora a JOIN dbo.Usuario u ON u.IdUsuario=a.IdUsuario JOIN dbo.Rol r ON r.IdRol=u.IdRol
    WHERE a.IdUsuario=@IdUsuario AND u.Activo=1 AND r.Nombre='Cliente';
    IF @@ROWCOUNT <> 1 THROW 51101, 'Perfil no disponible.', 1;
END;
GO
GRANT EXECUTE ON OBJECT::dbo.ModificarMiCaso TO rol_api_cliente;
GRANT EXECUTE ON OBJECT::dbo.ModificarMiDireccionEnvio TO rol_api_cliente;
GO
