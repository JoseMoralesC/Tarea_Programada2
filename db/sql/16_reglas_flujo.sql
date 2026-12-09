
USE [RepuestosAutomotrices];
GO
-- La respuesta del cliente se realiza por ResponderMiCotizacion, no por mantenimiento.
CREATE OR ALTER PROCEDURE dbo.MantenimientoCotizacion
    @function int, @IdCotizacion int = NULL, @IdCaso int = NULL, @IdEmpleado int = NULL,
    @Fecha datetime = NULL, @Estado varchar(15) = NULL, @Total decimal(12,2) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @function IS NULL OR @function NOT IN (1,2,3) THROW 51100, 'Operacion invalida.', 1;
    IF @function IN (2,3) AND (@IdCotizacion IS NULL OR @IdCotizacion<=0) THROW 51102, 'ID invalido.', 1;
    IF @IdCaso IS NOT NULL AND @IdCaso<=0 THROW 51102, 'Caso invalido.', 1;
    IF @IdEmpleado IS NOT NULL AND @IdEmpleado<=0 THROW 51102, 'Empleado invalido.', 1;
    IF @Total IS NOT NULL THROW 51102, 'Total calculado por detalles.', 1;
    IF @function=1 AND (@IdCaso IS NULL OR @IdEmpleado IS NULL OR @Estado IS NULL) THROW 51102, 'Faltan datos.', 1;
    IF @Estado IS NOT NULL AND @Estado<>'Pendiente' THROW 51210, 'Solo el cliente responde la cotizacion.', 1;
    IF @function=2 AND @IdCaso IS NULL AND @IdEmpleado IS NULL AND @Fecha IS NULL AND @Estado IS NULL THROW 51102, 'Debe indicar cambios.', 1;
    DECLARE @NuevoId int, @EstadoActual varchar(15), @CasoActual int;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF @function IN (2,3)
        BEGIN
            SELECT @EstadoActual=Estado, @CasoActual=IdCaso FROM dbo.Cotizacion WITH (UPDLOCK,HOLDLOCK) WHERE IdCotizacion=@IdCotizacion;
            IF @EstadoActual IS NULL THROW 51101, 'Cotizacion inexistente.', 1;
            IF @EstadoActual<>'Pendiente' THROW 51211, 'La cotizacion respondida no se puede modificar.', 1;
            IF @IdCaso IS NOT NULL AND @IdCaso<>@CasoActual THROW 51222, 'No se puede cambiar el caso de una cotizacion.', 1;
        END;
        IF @function=1
        BEGIN
            INSERT dbo.Cotizacion(IdCaso,IdEmpleado,Fecha,Estado,Total)
            VALUES(@IdCaso,@IdEmpleado,ISNULL(@Fecha,GETUTCDATE()),'Pendiente',0);
            SET @NuevoId=CONVERT(int,SCOPE_IDENTITY());
        END
        ELSE IF @function=2
            UPDATE dbo.Cotizacion SET IdCaso=ISNULL(@IdCaso,IdCaso), IdEmpleado=ISNULL(@IdEmpleado,IdEmpleado),
                Fecha=ISNULL(@Fecha,Fecha) WHERE IdCotizacion=@IdCotizacion;
        ELSE DELETE dbo.Cotizacion WHERE IdCotizacion=@IdCotizacion;
        COMMIT TRANSACTION;
        IF @function=1 SELECT @NuevoId AS IdCotizacion;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO
CREATE OR ALTER TRIGGER dbo.TR_Caso_ProtegerSolicitud ON dbo.Caso AFTER INSERT, UPDATE, DELETE AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM deleted d LEFT JOIN inserted i ON i.IdCaso=d.IdCaso
        WHERE i.IdCaso IS NULL AND (d.TipoAtencion IS NOT NULL OR d.Respuesta IS NOT NULL))
        THROW 51212, 'No se puede borrar una solicitud de cliente.', 1;
    IF EXISTS (SELECT 1 FROM inserted i LEFT JOIN deleted d ON d.IdCaso=i.IdCaso
        WHERE i.IdRepuestoSolicitado IS NOT NULL
          AND (d.IdCaso IS NULL OR i.IdModelo<>d.IdModelo OR i.IdRepuestoSolicitado<>ISNULL(d.IdRepuestoSolicitado,-1))
          AND NOT EXISTS (SELECT 1 FROM dbo.RepuestoModelo rm WHERE rm.IdModelo=i.IdModelo AND rm.IdRepuesto=i.IdRepuestoSolicitado))
        THROW 51213, 'El repuesto no tiene compatibilidad registrada con el modelo.', 1;
END;
GO
CREATE OR ALTER TRIGGER dbo.TR_Cotizacion_ProtegerRespuesta ON dbo.Cotizacion AFTER UPDATE, DELETE AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM deleted d LEFT JOIN inserted i ON i.IdCotizacion=d.IdCotizacion
        WHERE d.Estado<>'Pendiente' AND (i.IdCotizacion IS NULL OR i.Estado<>d.Estado OR i.IdCaso<>d.IdCaso
          OR i.IdEmpleado<>d.IdEmpleado OR i.Fecha<>d.Fecha OR i.Total<>d.Total))
        THROW 51211, 'La cotizacion respondida no se puede modificar.', 1;
END;
GO
CREATE OR ALTER TRIGGER dbo.TR_DetalleCotizacion_ProtegerRespuesta ON dbo.DetalleCotizacion AFTER INSERT, UPDATE, DELETE AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM (SELECT IdCotizacion FROM inserted UNION SELECT IdCotizacion FROM deleted) x
        JOIN dbo.Cotizacion c WITH (UPDLOCK,HOLDLOCK) ON c.IdCotizacion=x.IdCotizacion WHERE c.Estado<>'Pendiente')
        THROW 51211, 'La cotizacion respondida no se puede modificar.', 1;
    IF EXISTS (SELECT 1 FROM inserted i LEFT JOIN deleted d ON d.IdDetalle=i.IdDetalle
        JOIN dbo.Cotizacion c ON c.IdCotizacion=i.IdCotizacion JOIN dbo.Caso ca ON ca.IdCaso=c.IdCaso
        WHERE (d.IdDetalle IS NULL OR i.IdCotizacion<>d.IdCotizacion OR i.IdRepuesto<>d.IdRepuesto)
          AND NOT EXISTS (SELECT 1 FROM dbo.RepuestoModelo rm WHERE rm.IdModelo=ca.IdModelo AND rm.IdRepuesto=i.IdRepuesto))
        THROW 51213, 'El repuesto no tiene compatibilidad registrada con el modelo.', 1;
END;
GO
CREATE OR ALTER TRIGGER dbo.TR_Venta_ValidarCotizacion ON dbo.Venta AFTER INSERT, UPDATE AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE(IdCotizacion) RETURN;
    DECLARE @Bloqueo int;
    SELECT @Bloqueo=c.IdCotizacion FROM dbo.Cotizacion c WITH (UPDLOCK,HOLDLOCK)
    JOIN inserted i ON i.IdCotizacion=c.IdCotizacion ORDER BY c.IdCotizacion;
    IF EXISTS (SELECT 1 FROM inserted i JOIN dbo.Cotizacion c ON c.IdCotizacion=i.IdCotizacion
        WHERE c.Estado<>'Aprobada' OR NOT EXISTS (SELECT 1 FROM dbo.DetalleCotizacion dc WHERE dc.IdCotizacion=c.IdCotizacion))
        THROW 51214, 'La venta requiere una cotizacion aprobada con detalles.', 1;
    IF EXISTS (SELECT 1 FROM inserted i JOIN dbo.Venta v WITH (UPDLOCK,HOLDLOCK)
        ON v.IdCotizacion=i.IdCotizacion AND v.IdVenta<>i.IdVenta)
        THROW 51215, 'La cotizacion ya tiene una venta.', 1;
    IF EXISTS (SELECT 1 FROM inserted i JOIN deleted d ON d.IdVenta=i.IdVenta
        WHERE i.IdCotizacion<>d.IdCotizacion AND EXISTS (SELECT 1 FROM dbo.DetalleVenta dv WHERE dv.IdVenta=i.IdVenta))
        THROW 51216, 'No se puede cambiar la cotizacion de una venta con detalles.', 1;
END;
GO
CREATE OR ALTER TRIGGER dbo.TR_DetalleVenta_ValidarCotizacion ON dbo.DetalleVenta AFTER INSERT, UPDATE, DELETE AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Bloqueo int;
    SELECT @Bloqueo=v.IdVenta FROM dbo.Venta v WITH (UPDLOCK,HOLDLOCK)
        JOIN (SELECT IdVenta FROM inserted UNION SELECT IdVenta FROM deleted) i ON i.IdVenta=v.IdVenta ORDER BY v.IdVenta;
    IF EXISTS (SELECT 1 FROM dbo.Envio e JOIN (SELECT IdVenta FROM inserted UNION SELECT IdVenta FROM deleted) i
        ON i.IdVenta=e.IdVenta WHERE e.Estado IN ('En camino','Entregado'))
        THROW 51221, 'No se pueden cambiar los detalles de una venta ya despachada.', 1;
    IF EXISTS (SELECT 1 FROM dbo.Envio e JOIN (SELECT IdVenta FROM inserted UNION SELECT IdVenta FROM deleted) i
        ON i.IdVenta=e.IdVenta WHERE NOT EXISTS (SELECT 1 FROM dbo.DetalleVenta dv WHERE dv.IdVenta=e.IdVenta))
        THROW 51220, 'La venta necesita detalles mientras tenga un envio.', 1;
    IF EXISTS (SELECT 1 FROM inserted i JOIN dbo.Venta v ON v.IdVenta=i.IdVenta
        WHERE NOT EXISTS (SELECT 1 FROM dbo.DetalleCotizacion dc WHERE dc.IdCotizacion=v.IdCotizacion
                          AND dc.IdRepuesto=i.IdRepuesto AND dc.Precio=i.Precio AND dc.Estado='Aprobado'))
        THROW 51217, 'El repuesto y precio deben corresponder a la cotizacion aprobada.', 1;
    IF EXISTS (SELECT 1 FROM dbo.DetalleVenta dv JOIN dbo.Venta v ON v.IdVenta=dv.IdVenta
        JOIN (SELECT DISTINCT IdVenta FROM inserted) i ON i.IdVenta=dv.IdVenta
        GROUP BY dv.IdVenta,v.IdCotizacion,dv.IdRepuesto,dv.Precio
        HAVING SUM(CONVERT(bigint,dv.Cantidad)) > ISNULL((SELECT SUM(CONVERT(bigint,dc.Cantidad))
            FROM dbo.DetalleCotizacion dc WHERE dc.IdCotizacion=v.IdCotizacion AND dc.IdRepuesto=dv.IdRepuesto
            AND dc.Precio=dv.Precio AND dc.Estado='Aprobado'),0))
        THROW 51218, 'La cantidad supera lo aprobado en la cotizacion.', 1;
END;
GO
CREATE OR ALTER TRIGGER dbo.TR_Envio_ValidarEntrega ON dbo.Envio AFTER INSERT, UPDATE AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted i JOIN dbo.Venta v ON v.IdVenta=i.IdVenta
        WHERE (i.Estado='Entregado' AND (i.FechaEntrega IS NULL OR i.FechaEntrega<v.Fecha))
           OR (i.Estado<>'Entregado' AND i.FechaEntrega IS NOT NULL))
        THROW 51219, 'La fecha de entrega no corresponde al estado o es anterior a la venta.', 1;
    IF EXISTS (SELECT 1 FROM inserted i WHERE NOT EXISTS (SELECT 1 FROM dbo.DetalleVenta dv WHERE dv.IdVenta=i.IdVenta))
        THROW 51220, 'La venta necesita detalles para crear un envio.', 1;
END;
GO

-- Las l?neas nuevas o editadas por el personal permanecen pendientes.
CREATE OR ALTER PROCEDURE [dbo].[MantenimientoDetalleCotizacion]
    @function int, @IdDetalle int = NULL, @IdCotizacion int = NULL, @IdRepuesto int = NULL, @Cantidad int = NULL, @Precio decimal(10,2) = NULL, @Estado varchar(15) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @function IS NULL OR @function NOT IN (1,2,3) THROW 51100, 'Operacion invalida.', 1;
    IF @function IN (2,3) AND (@IdDetalle IS NULL OR @IdDetalle <= 0) THROW 51102, 'ID invalido.', 1;
    IF @IdCotizacion IS NOT NULL AND @IdCotizacion <= 0 THROW 51102, 'IdCotizacion debe ser positivo.', 1;
    IF @IdRepuesto IS NOT NULL AND @IdRepuesto <= 0 THROW 51102, 'IdRepuesto debe ser positivo.', 1;
    IF @Cantidad IS NOT NULL AND @Cantidad <= 0 THROW 51102, 'Cantidad debe ser positivo.', 1;
    IF @Precio IS NOT NULL AND @Precio < 0 THROW 51102, 'Precio no puede ser negativo.', 1;
    IF @Estado IS NOT NULL AND NULLIF(LTRIM(RTRIM(@Estado)), '') IS NULL THROW 51102, 'Estado no puede estar vacio.', 1;
    IF @Estado IS NOT NULL AND @Estado NOT IN ('Pendiente','Aprobado','Rechazado') THROW 51102, 'Estado invalido.', 1;
    IF @Estado IS NOT NULL AND @Estado <> 'Pendiente' THROW 51210, 'Solo el cliente responde la cotizacion.', 1;
    IF @function=1 AND (@IdCotizacion IS NULL OR @IdRepuesto IS NULL OR @Cantidad IS NULL OR @Precio IS NULL OR @Estado IS NULL) THROW 51102, 'Faltan datos requeridos.', 1;
    IF @function=2 AND @IdCotizacion IS NULL AND @IdRepuesto IS NULL AND @Cantidad IS NULL AND @Precio IS NULL AND @Estado IS NULL THROW 51102, 'Debe indicar cambios.', 1;
    DECLARE @NuevoId int;
    BEGIN TRY
        BEGIN TRANSACTION;
        DECLARE @PadreAnterior int, @PadreNuevo int, @Bloqueo int;
        IF @function IN (2,3)
        BEGIN
            SELECT @PadreAnterior=IdCotizacion FROM dbo.DetalleCotizacion WITH (UPDLOCK,HOLDLOCK) WHERE IdDetalle=@IdDetalle;
            IF @PadreAnterior IS NULL THROW 51101, 'Registro inexistente.', 1;
        END;
        SET @PadreNuevo=CASE WHEN @function=3 THEN NULL ELSE ISNULL(@IdCotizacion,@PadreAnterior) END;
        SELECT @Bloqueo=IdCotizacion FROM dbo.Cotizacion WITH (UPDLOCK,HOLDLOCK)
        WHERE IdCotizacion IN (@PadreAnterior,@PadreNuevo) ORDER BY IdCotizacion;
        IF @function=1
        BEGIN
            INSERT INTO dbo.DetalleCotizacion(IdCotizacion, IdRepuesto, Cantidad, Precio, Estado) VALUES (@IdCotizacion, @IdRepuesto, @Cantidad, @Precio, @Estado);
            SET @NuevoId=CAST(SCOPE_IDENTITY() AS int);
        END;
        ELSE IF @function=2
        BEGIN
            UPDATE dbo.DetalleCotizacion SET IdCotizacion=ISNULL(@IdCotizacion,IdCotizacion), IdRepuesto=ISNULL(@IdRepuesto,IdRepuesto), Cantidad=ISNULL(@Cantidad,Cantidad), Precio=ISNULL(@Precio,Precio), Estado=ISNULL(@Estado,Estado) WHERE IdDetalle=@IdDetalle;
            IF @@ROWCOUNT=0 THROW 51101, 'Registro inexistente.', 1;
        END;
        ELSE
        BEGIN
            DELETE FROM dbo.DetalleCotizacion WHERE IdDetalle=@IdDetalle;
            IF @@ROWCOUNT=0 THROW 51101, 'Registro inexistente.', 1;
        END;
        COMMIT TRANSACTION;
        IF @function=1 SELECT @NuevoId AS IdDetalle;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO
