-- Ejecutar en la base de datos del proyecto con permisos para modificar el procedimiento.
CREATE OR ALTER PROCEDURE dbo.MantenimientoCategoria
(@function int, @IdCategoria int = null, @Nombre nvarchar(60) = null)
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON;
    IF @function = 1
    BEGIN
        IF @IdCategoria IS NULL
        BEGIN
            INSERT INTO dbo.Categoria(Nombre) VALUES(@Nombre);
            SELECT CAST(SCOPE_IDENTITY() AS int) AS IdCategoria;
        END
        ELSE
        BEGIN
            IF @IdCategoria < 1 THROW 50045, 'El ID debe ser positivo.', 1;
            DECLARE @identityActivo bit = 0;
            BEGIN TRY
                SET IDENTITY_INSERT dbo.Categoria ON;
                SET @identityActivo = 1;
                INSERT INTO dbo.Categoria(IdCategoria, Nombre) VALUES(@IdCategoria, @Nombre);
                SET IDENTITY_INSERT dbo.Categoria OFF;
                SET @identityActivo = 0;
                SELECT @IdCategoria AS IdCategoria;
            END TRY
            BEGIN CATCH
                IF @identityActivo = 1 SET IDENTITY_INSERT dbo.Categoria OFF;
                THROW;
            END CATCH
        END
    END
    IF @function = 2
    BEGIN
        UPDATE dbo.Categoria SET Nombre = ISNULL(@Nombre, Nombre) WHERE IdCategoria = @IdCategoria;
        IF @@ROWCOUNT = 0
        BEGIN
            RAISERROR('Error, la modificacion no encontro el dato', 16, 1);
            RETURN -1;
        END
    END
    IF @function = 3
    BEGIN
        DELETE FROM dbo.Categoria WHERE IdCategoria = @IdCategoria;
        IF @@ERROR <> 0 OR @@ROWCOUNT = 0
        BEGIN
            RAISERROR('Error, el borrado no encontro dato o fallo', 16, 1);
            RETURN -1;
        END
    END
END
GO
