
USE [RepuestosAutomotrices];
GO
IF COL_LENGTH('dbo.Aseguradora', 'DireccionEntrega') IS NULL
    ALTER TABLE dbo.Aseguradora ADD DireccionEntrega nvarchar(200) NULL;
GO
CREATE OR ALTER PROCEDURE dbo.ConsultarAseguradoras @IdAseguradora int = NULL, @IdUsuario int = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT IdAseguradora, IdUsuario, CedulaJuridica, Nombre, Telefono, Correo, DireccionEntrega
    FROM dbo.Aseguradora
    WHERE (@IdAseguradora IS NULL OR IdAseguradora=@IdAseguradora)
      AND (@IdUsuario IS NULL OR IdUsuario=@IdUsuario) ORDER BY IdAseguradora;
END;
GO
CREATE OR ALTER PROCEDURE dbo.ModificarContactoPropio
    @IdUsuario int, @CambiarTelefono bit, @CambiarCorreo bit,
    @Telefono varchar(15) = NULL, @Correo varchar(100) = NULL, @Nombre nvarchar(100) = NULL,
    @CambiarDireccion bit = 0, @DireccionEntrega nvarchar(200) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF ISNULL(@CambiarTelefono,0)=0 AND ISNULL(@CambiarCorreo,0)=0 AND @Nombre IS NULL AND ISNULL(@CambiarDireccion,0)=0
        THROW 51102, 'Debe indicar cambios.', 1;
    IF @Nombre IS NOT NULL AND NULLIF(LTRIM(RTRIM(@Nombre)), '') IS NULL THROW 51102, 'Nombre requerido.', 1;
    IF @DireccionEntrega IS NOT NULL AND NULLIF(LTRIM(RTRIM(@DireccionEntrega)), '') IS NULL THROW 51102, 'Direccion invalida.', 1;
    UPDATE a SET Nombre=COALESCE(LTRIM(RTRIM(@Nombre)),a.Nombre),
        Telefono=CASE WHEN @CambiarTelefono=1 THEN @Telefono ELSE a.Telefono END,
        Correo=CASE WHEN @CambiarCorreo=1 THEN @Correo ELSE a.Correo END,
        DireccionEntrega=CASE WHEN @CambiarDireccion=1 THEN LTRIM(RTRIM(@DireccionEntrega)) ELSE a.DireccionEntrega END
    FROM dbo.Aseguradora a JOIN dbo.Usuario u ON u.IdUsuario=a.IdUsuario JOIN dbo.Rol r ON r.IdRol=u.IdRol
    WHERE a.IdUsuario=@IdUsuario AND u.Activo=1 AND r.Nombre='Cliente';
    IF @@ROWCOUNT <> 1 THROW 51101, 'Perfil no disponible.', 1;
END;
GO
