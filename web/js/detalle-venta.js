import {gql} from './api.js';
import {escapar, formatoMoneda} from './comun.js';

// La cantidad aprobada puede estar dividida entre varias líneas y bodegas.
export function lineasPendientes(cotizadas, vendidas) {
    const lineas = new Map();
    const clave = linea => `${linea.IdRepuesto}|${Number(linea.Precio).toFixed(2)}`;
    for (const linea of cotizadas.filter(item => item.Estado === 'APROBADO')) {
        const id = clave(linea);
        const actual = lineas.get(id) ?? {IdRepuesto: linea.IdRepuesto, Precio: linea.Precio, cantidad: 0};
        actual.cantidad += linea.Cantidad;
        lineas.set(id, actual);
    }
    for (const linea of vendidas) {
        const actual = lineas.get(clave(linea));
        if (actual) actual.cantidad -= linea.Cantidad;
    }
    return [...lineas.values()].filter(linea => linea.cantidad > 0);
}

export function bodegaSugerida(inventario, idRepuesto, cantidad) {
    const disponibles = inventario.filter(item => item.IdRepuesto === idRepuesto && item.Cantidad > 0);
    const suficientes = disponibles.filter(item => item.Cantidad >= cantidad);
    return suficientes.length === 1 ? suficientes[0] : disponibles.length === 1 ? disponibles[0] : null;
}

export function iniciarDetalleVenta(formulario) {
    if (formulario.dataset.accion !== 'agregar') return;
    formulario.elements.IdRepuesto.disabled = true;
    formulario.elements.Precio.readOnly = true;
    const bloque = document.createElement('div');
    bloque.className = 'campo';
    bloque.innerHTML = `<label for="linea-cotizada">Línea aprobada</label>
        <select id="linea-cotizada"><option value="">Primero seleccione una venta</option></select>
        <span class="ayuda" data-estado-linea aria-live="polite"></span>`;
    formulario.elements.IdVenta.closest('.campo').after(bloque);
    formulario._detalleVenta = {bloque, secuencia: 0, lineas: [], inventario: []};
}

function limpiar(formulario, mensaje) {
    const estado = formulario._detalleVenta;
    estado.lineas = [];
    estado.inventario = [];
    estado.bloque.querySelector('select').innerHTML = '<option value="">Sin líneas disponibles</option>';
    estado.bloque.querySelector('[data-estado-linea]').textContent = mensaje;
    for (const nombre of ['IdRepuesto', 'IdBodega', 'Cantidad', 'Precio', 'Costo']) formulario.elements[nombre].value = '';
}

function mostrarLinea(formulario, relaciones) {
    const estado = formulario._detalleVenta;
    const indice = estado.bloque.querySelector('select').value;
    const linea = indice === '' ? null : estado.lineas[Number(indice)];
    const repuesto = linea && relaciones.repuestos?.get(linea.IdRepuesto);
    const controlRepuesto = formulario.elements.IdRepuesto;
    const controlBodega = formulario.elements.IdBodega;
    if (!linea || !repuesto) {
        for (const nombre of ['IdRepuesto', 'IdBodega', 'Cantidad', 'Precio', 'Costo']) formulario.elements[nombre].value = '';
        return;
    }
    controlRepuesto.innerHTML = `<option value="${linea.IdRepuesto}">${escapar(`${repuesto.Codigo} · ${repuesto.Nombre}`)}</option>`;
    formulario.elements.Precio.value = linea.Precio;
    formulario.elements.Costo.value = repuesto.Costo;
    const existencias = estado.inventario.filter(item => item.IdRepuesto === linea.IdRepuesto && item.Cantidad > 0 && relaciones.bodegas?.has(item.IdBodega));
    controlBodega.innerHTML = '<option value="">— Seleccione una bodega —</option>' + existencias.map(item =>
        `<option value="${item.IdBodega}">${escapar(relaciones.bodegas.get(item.IdBodega).Nombre)} · ${item.Cantidad} disponibles</option>`).join('');
    const sugerida = bodegaSugerida(existencias, linea.IdRepuesto, linea.cantidad);
    controlBodega.value = sugerida ? String(sugerida.IdBodega) : '';
    formulario.elements.Cantidad.value = sugerida ? Math.min(linea.cantidad, sugerida.Cantidad) : linea.cantidad;
    controlBodega.onchange = () => {
        const elegida = existencias.find(item => item.IdBodega === Number(controlBodega.value));
        formulario.elements.Cantidad.value = elegida ? Math.min(linea.cantidad, elegida.Cantidad) : linea.cantidad;
    };
    estado.bloque.querySelector('[data-estado-linea]').textContent =
        `Pendientes de la cotización: ${linea.cantidad}. ${existencias.length ? 'Revise la bodega y la cantidad.' : 'No hay existencias disponibles.'} El costo es el actual del catálogo; revíselo.`;
}

export async function elegirVentaDetalle(venta, formulario, relaciones) {
    if (formulario.dataset.accion !== 'agregar') return;
    const estado = formulario._detalleVenta;
    const secuencia = ++estado.secuencia;
    limpiar(formulario, venta ? 'Consultando cotización y existencias…' : 'Seleccione una venta.');
    if (!venta) return;
    try {
        const datos = await gql(`query DatosVenta($venta: Int!, $cotizacion: Int!) {
            detallesCotizacion(idCotizacion: $cotizacion) { IdRepuesto Cantidad Precio Estado }
            detallesVenta(idVenta: $venta) { IdRepuesto Cantidad Precio }
            inventario { IdRepuesto IdBodega Cantidad }
        }`, {venta: venta.IdVenta, cotizacion: venta.IdCotizacion});
        if (formulario._detalleVenta !== estado || estado.secuencia !== secuencia || !formulario.isConnected) return;
        estado.lineas = lineasPendientes(datos.detallesCotizacion, datos.detallesVenta);
        estado.inventario = datos.inventario;
        const selector = estado.bloque.querySelector('select');
        selector.innerHTML = '<option value="">— Seleccione una línea —</option>' + estado.lineas.map((linea, i) => {
            const repuesto = relaciones.repuestos?.get(linea.IdRepuesto);
            const nombre = repuesto ? `${repuesto.Codigo} · ${repuesto.Nombre}` : `Repuesto #${linea.IdRepuesto} (no disponible)`;
            return `<option value="${i}" ${repuesto ? '' : 'disabled'}>${escapar(`${nombre} · ${linea.cantidad} pendientes · ${formatoMoneda(linea.Precio)}`)}</option>`;
        }).join('');
        selector.onchange = () => mostrarLinea(formulario, relaciones);
        if (estado.lineas.length === 1 && relaciones.repuestos?.has(estado.lineas[0].IdRepuesto)) {
            selector.value = '0';
            mostrarLinea(formulario, relaciones);
        } else {
            estado.bloque.querySelector('[data-estado-linea]').textContent = estado.lineas.length
                ? 'Seleccione la línea aprobada que desea registrar.' : 'Esta venta no tiene líneas aprobadas pendientes.';
        }
    } catch (error) {
        if (formulario._detalleVenta === estado && estado.secuencia === secuencia && formulario.isConnected) limpiar(formulario, `No se pudieron cargar los datos: ${error.message}`);
    }
}
