import {GraphQLError} from 'graphql';

export function entradaInvalida(mensaje) {
    return new GraphQLError(mensaje, {extensions: {code: 'BAD_USER_INPUT'}});
}

export function validarId(valor, campo) {
    if (!Number.isInteger(valor) || valor < 1 || valor > 2147483647) {
        throw entradaInvalida(`${campo} debe ser un entero positivo`);
    }
    return valor;
}

export function validarTexto(valor, campo, limite, nullable = false) {
    if (nullable && valor === null) return null;
    if (typeof valor !== 'string' || !valor.trim() || valor.length > limite) {
        throw entradaInvalida(`${campo} debe contener entre 1 y ${limite} caracteres`);
    }
    return valor;
}

export function validarCambios(args, campos) {
    if (!campos.some(campo => args[campo] !== undefined)) {
        throw entradaInvalida('Debes indicar al menos un campo para modificar');
    }
}

export async function ejecutarSP(request, procedimiento) {
    try {
        return await request.execute(procedimiento);
    } catch (error) {
        const numeros = [error, ...(error.precedingErrors ?? [])]
            .map(detalle => detalle.number ?? detalle.originalError?.info?.number);
        const conflictos = {
            51210: 'La cotización solo puede ser aprobada o rechazada por el cliente.',
            51211: 'La cotización ya fue respondida y no puede modificarse.',
            51212: 'No se puede borrar una solicitud del cliente; conserve su historial.',
            51213: 'El repuesto no tiene compatibilidad registrada con el modelo.',
            51214: 'La venta requiere una cotización aprobada con detalles.',
            51215: 'La cotización ya tiene una venta.',
            51216: 'No se puede cambiar la cotización de una venta que tiene detalles.',
            51217: 'El repuesto y su precio deben coincidir con la cotización aprobada.',
            51218: 'La cantidad supera lo aprobado en la cotización.',
            51219: 'Un envío entregado requiere una fecha igual o posterior a la venta; los demás no deben tener fecha de entrega.',
            51220: 'La venta debe tener al menos un detalle antes de registrar un envío.',
            51221: 'Los detalles de una venta despachada no se pueden modificar.',
            51222: 'No se puede cambiar el caso asociado a una cotización.',
            51223: 'El envío no está disponible para confirmar. Actualice la página y revise su estado.',
            51224: 'La fecha de la venta es posterior a la hora actual. Solicite al personal que revise la fecha de la venta antes de confirmar la recepción.',
        };
        const conflicto = numeros.find(numero => conflictos[numero]);
        if (conflicto) throw new GraphQLError(conflictos[conflicto], {extensions: {code: 'CONFLICT', mensajeSeguro: true}});
        if (numeros.some(numero => [51101, 50044].includes(numero))
            || (numeros.includes(50000) && /Mantenimiento(?:Categoria|Marca|Modelo|Repuesto|Bodega|Proveedor|Inventario|Compra|DetalleCompra|Incidencia|Movimiento)$/.test(procedimiento)
                && /no encontro/.test(error.message))) {
            throw new GraphQLError('El registro no existe', {extensions: {code: 'NOT_FOUND'}});
        }
        if (numeros.some(numero => [51100, 51102, 50045, 8152, 2628, 8115].includes(numero))) {
            throw entradaInvalida('Los datos no cumplen el contrato de la operación');
        }
        if (numeros.some(numero => [547, 2601, 2627, 50042, 50043, 51103, 1205].includes(numero))
            || (/Mantenimiento(?:DetalleCompra|Movimiento)$/.test(procedimiento)
                && numeros.some(numero => [50000, 3609].includes(numero)))
            || (['dbo.MantenimientoDetalleVenta', 'dbo.MantenimientoEmpleado', 'dbo.MantenimientoAseguradora'].includes(procedimiento)
                && numeros.some(numero => [50000, 3609].includes(numero)))) {
            throw new GraphQLError('La operación entra en conflicto con datos existentes o relacionados', {
                extensions: {code: 'CONFLICT'},
            });
        }
        throw error;
    }
}
