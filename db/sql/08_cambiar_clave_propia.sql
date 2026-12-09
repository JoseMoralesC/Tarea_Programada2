-- Ejecutar en la base de datos del proyecto después de instalar dbo.VerificarClave
-- y crear los roles de la API. No concede acceso directo a dbo.Usuario.
CREATE OR ALTER PROCEDURE dbo.CambiarClavePropia
    @IdUsuario INT,
    @ClaveActual NVARCHAR(256),
    @NuevoHash VARCHAR(255),
    @Cambiada BIT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET @Cambiada = 0;

    -- La comparación y actualización son una sola operación: un cambio
    -- concurrente de clave impide reutilizar la contraseña anterior.
    UPDATE dbo.Usuario
    SET Contrasena = @NuevoHash
    WHERE IdUsuario = @IdUsuario AND Activo = 1
      AND dbo.VerificarClave(@ClaveActual, Contrasena) = 1;
    IF @@ROWCOUNT = 1 SET @Cambiada = 1;
END;
GO

GRANT EXECUTE ON OBJECT::dbo.CambiarClavePropia TO rol_api_cliente;
GRANT EXECUTE ON OBJECT::dbo.CambiarClavePropia TO rol_api_empleado;
GO
