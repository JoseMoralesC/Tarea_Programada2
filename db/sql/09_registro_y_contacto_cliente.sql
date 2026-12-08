-- Ejecutar en la base del proyecto después de crear los roles y objetos base.
-- El servidor usa la conexión de login para el registro y aporta el hash.
CREATE OR ALTER PROCEDURE dbo.RegistrarCliente
    @Correo VARCHAR(100), @Hash VARCHAR(255), @Nombre NVARCHAR(100),
    @CedulaJuridica VARCHAR(20), @Telefono VARCHAR(15) = NULL,
    @CorreoContacto VARCHAR(100) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @IdRol INT = (SELECT IdRol FROM dbo.Rol WHERE Nombre = 'Cliente');
    IF @IdRol IS NULL THROW 51102, 'No existe el rol Cliente.', 1;
    BEGIN TRY
        BEGIN TRANSACTION;
        INSERT INTO dbo.Usuario(IdRol, Correo, Contrasena, Activo)
        VALUES (@IdRol, @Correo, @Hash, 0);
        DECLARE @IdUsuario INT = CONVERT(INT, SCOPE_IDENTITY());
        INSERT INTO dbo.Aseguradora(IdUsuario, CedulaJuridica, Nombre, Telefono, Correo)
        VALUES (@IdUsuario, @CedulaJuridica, @Nombre, @Telefono, @CorreoContacto);
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

CREATE OR ALTER PROCEDURE dbo.ModificarContactoPropio
    @IdUsuario INT, @CambiarTelefono BIT, @CambiarCorreo BIT,
    @Telefono VARCHAR(15) = NULL, @Correo VARCHAR(100) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF ISNULL(@CambiarTelefono, 0) = 0 AND ISNULL(@CambiarCorreo, 0) = 0
        THROW 51102, 'Debe indicar cambios.', 1;
    UPDATE a SET
        Telefono = CASE WHEN @CambiarTelefono = 1 THEN @Telefono ELSE a.Telefono END,
        Correo = CASE WHEN @CambiarCorreo = 1 THEN @Correo ELSE a.Correo END
    FROM dbo.Aseguradora a
    JOIN dbo.Usuario u ON u.IdUsuario = a.IdUsuario
    JOIN dbo.Rol r ON r.IdRol = u.IdRol
    WHERE a.IdUsuario = @IdUsuario AND u.Activo = 1 AND r.Nombre = 'Cliente';
    IF @@ROWCOUNT <> 1 THROW 51101, 'Perfil no disponible.', 1;
END;
GO

-- La API aplica la identidad de sesión; no distribuir credenciales SQL del rol.
GRANT EXECUTE ON OBJECT::dbo.RegistrarCliente TO rol_api_cliente;
GRANT EXECUTE ON OBJECT::dbo.ModificarContactoPropio TO rol_api_cliente;
GO
