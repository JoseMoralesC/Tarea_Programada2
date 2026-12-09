// Definición de las pantallas de mantenimiento del personal
// Cada entrada describe una tabla y la API GraphQL que la atiende; mantenimiento.js

import {formatoFecha, formatoMoneda} from './comun.js';

/** Catálogos que se reutilizan para mostrar y elegir datos relacionados */
export const RELACIONES = {
    categorias: {consulta: 'categorias { IdCategoria Nombre }', id: 'IdCategoria', texto: fila => fila.Nombre},
    marcas: {consulta: 'marcas { IdMarca Nombre }', id: 'IdMarca', texto: fila => fila.Nombre},
    modelos: {
        consulta: 'modelos { IdModelo IdMarca Nombre AnioInicio AnioFin }',
        id: 'IdModelo',
        texto: fila => `${fila.Nombre} (${fila.AnioInicio}–${fila.AnioFin ?? 'actual'})`,
    },
    repuestos: {
        consulta: 'repuestos { IdRepuesto Codigo Nombre Costo PrecioVenta Activo }',
        id: 'IdRepuesto',
        texto: fila => `${fila.Codigo} · ${fila.Nombre}`,
    },
    bodegas: {consulta: 'bodegas { IdBodega Nombre }', id: 'IdBodega', texto: fila => fila.Nombre},
    proveedores: {consulta: 'proveedores { IdProveedor Nombre }', id: 'IdProveedor', texto: fila => fila.Nombre},
    compras: {
        consulta: 'compras { IdCompra Fecha IdProveedor }',
        id: 'IdCompra',
        texto: fila => `Compra #${fila.IdCompra} · ${formatoFecha(fila.Fecha)}`,
    },
    empleados: {consulta: 'empleados { IdEmpleado Nombre }', id: 'IdEmpleado', texto: fila => fila.Nombre},
    roles: {consulta: 'roles { IdRol Nombre }', id: 'IdRol', texto: fila => fila.Nombre},
    usuarios: {consulta: 'usuarios { IdUsuario Correo }', id: 'IdUsuario', texto: fila => fila.Correo},
    aseguradoras: {consulta: 'aseguradoras { IdAseguradora Nombre Telefono Correo DireccionEntrega }', id: 'IdAseguradora', texto: fila => fila.Nombre},
    casos: {consulta: 'casos { IdCaso IdAseguradora Placa }', id: 'IdCaso', texto: fila => `Caso #${fila.IdCaso} · ${fila.Placa}`},
    cotizaciones: {consulta: 'cotizaciones { IdCotizacion IdCaso Estado }', id: 'IdCotizacion', texto: fila => `Cotización #${fila.IdCotizacion} · caso #${fila.IdCaso} · ${fila.Estado}`},
    ventas: {consulta: 'ventas { IdVenta IdCotizacion }', id: 'IdVenta', texto: fila => `Venta #${fila.IdVenta} · cotización #${fila.IdCotizacion}`},
};

const hoy = () => new Date().toISOString().slice(0, 10);

export const TABLAS = [
    {
        clave: 'categoria', grupo: 'Catálogo',
        titulo: 'Categorías', singular: 'categoría',
        descripcion: 'Tipos de repuesto que se ofrecen.',
        consulta: 'categorias', ids: ['IdCategoria'], nombre: 'Categoria',
        campos: [
            {col: 'Nombre', etiqueta: 'Nombre', tipo: 'texto', max: 60, requerido: true},
        ],
    },
    {
        clave: 'marca', grupo: 'Catálogo',
        titulo: 'Marcas', singular: 'marca',
        descripcion: 'Marcas de vehículos atendidas.',
        consulta: 'marcas', ids: ['IdMarca'], nombre: 'Marca',
        campos: [
            {col: 'Nombre', etiqueta: 'Nombre', tipo: 'texto', max: 50, requerido: true},
        ],
    },
    {
        clave: 'modelo', grupo: 'Catálogo',
        titulo: 'Modelos', singular: 'modelo',
        descripcion: 'Modelos por marca y años de fabricación.',
        consulta: 'modelos', ids: ['IdModelo'], nombre: 'Modelo',
        campos: [
            {col: 'IdMarca', etiqueta: 'Marca', tipo: 'relacion', rel: 'marcas', requerido: true},
            {col: 'Nombre', etiqueta: 'Nombre', tipo: 'texto', max: 60, requerido: true},
            {col: 'AnioInicio', etiqueta: 'Año inicial', tipo: 'entero', min: 1900, max: 2100, requerido: true},
            {col: 'AnioFin', etiqueta: 'Año final', tipo: 'entero', min: 1900, max: 2100, nullable: true,
                ayuda: 'Déjelo vacío si el modelo sigue en producción.'},
        ],
    },
    {
        clave: 'repuesto', grupo: 'Catálogo',
        titulo: 'Repuestos', singular: 'repuesto',
        descripcion: 'Productos con su costo, precio de venta y margen.',
        consulta: 'repuestos', ids: ['IdRepuesto'], nombre: 'Repuesto',
        campos: [
            {col: 'Codigo', etiqueta: 'Código', tipo: 'texto', max: 30, requerido: true},
            {col: 'Nombre', etiqueta: 'Nombre', tipo: 'texto', max: 120, requerido: true},
            {col: 'IdCategoria', etiqueta: 'Categoría', tipo: 'relacion', rel: 'categorias', requerido: true},
            {col: 'Costo', etiqueta: 'Costo', tipo: 'dinero', requerido: true},
            {col: 'PrecioVenta', etiqueta: 'Precio de venta', tipo: 'dinero', requerido: true},
            {col: 'Activo', etiqueta: 'Activo', tipo: 'booleano', defecto: true},
        ],
        calculados: [
            {etiqueta: 'Margen', tipo: 'dinero', valor: fila => Number(fila.PrecioVenta) - Number(fila.Costo)},
            {etiqueta: 'Margen %', tipo: 'texto', valor: fila => (Number(fila.PrecioVenta) > 0
                ? `${(((fila.PrecioVenta - fila.Costo) / fila.PrecioVenta) * 100).toFixed(1)} %` : '—')},
        ],
    },
    {
        clave: 'repuestoModelo', grupo: 'Catálogo',
        titulo: 'Compatibilidades', singular: 'compatibilidad',
        descripcion: 'Qué repuesto sirve para qué modelo.',
        consulta: 'repuestosModelos', ids: ['IdRepuesto', 'IdModelo'], nombre: 'RepuestoModelo',
        // La PK compuesta se cambia con nuevoIdRepuesto/nuevoIdModelo.
        pkEditable: true,
        campos: [
            {col: 'IdRepuesto', etiqueta: 'Repuesto', tipo: 'relacion', rel: 'repuestos', requerido: true},
            {col: 'IdModelo', etiqueta: 'Modelo', tipo: 'relacion', rel: 'modelos', requerido: true},
        ],
    },
    {
        clave: 'bodega', grupo: 'Inventario',
        titulo: 'Bodegas', singular: 'bodega',
        descripcion: 'Bodegas donde se almacenan los repuestos.',
        consulta: 'bodegas', ids: ['IdBodega'], nombre: 'Bodega',
        campos: [
            {col: 'Nombre', etiqueta: 'Nombre', tipo: 'texto', max: 60, requerido: true},
            {col: 'Ubicacion', etiqueta: 'Ubicación', tipo: 'texto', max: 150, requerido: true},
        ],
    },
    {
        clave: 'inventario', grupo: 'Inventario',
        titulo: 'Inventario', singular: 'registro de inventario',
        descripcion: 'Existencias de cada repuesto por bodega.',
        consulta: 'inventario', ids: ['IdInventario'], nombre: 'Inventario',
        campos: [
            {col: 'IdBodega', etiqueta: 'Bodega', tipo: 'relacion', rel: 'bodegas', requerido: true},
            {col: 'IdRepuesto', etiqueta: 'Repuesto', tipo: 'relacion', rel: 'repuestos', requerido: true},
            {col: 'Cantidad', etiqueta: 'Cantidad', tipo: 'entero', min: 0, requerido: true},
        ],
        calculados: [
            {etiqueta: 'Valor al costo', tipo: 'dinero', valor: (fila, rel) => {
                const repuesto = rel.repuestos?.get(fila.IdRepuesto);
                return repuesto ? repuesto.Costo * fila.Cantidad : null;
            }},
            {etiqueta: 'Estado', tipo: 'insignia', valor: fila => (fila.Cantidad <= 5
                ? ['Existencia baja', 'no'] : ['Disponible', 'si'])},
        ],
    },
    {
        clave: 'movimiento', grupo: 'Inventario',
        titulo: 'Movimientos', singular: 'movimiento',
        descripcion: 'Entradas, salidas y traslados entre bodegas.',
        consulta: 'movimientos', ids: ['IdMovimiento'], nombre: 'Movimiento',
        campos: [
            {col: 'Tipo', etiqueta: 'Tipo', tipo: 'opcion', opciones: ['Entrada', 'Salida', 'Traslado'], requerido: true},
            {col: 'IdRepuesto', etiqueta: 'Repuesto', tipo: 'relacion', rel: 'repuestos', requerido: true},
            {col: 'IdBodegaOrigen', etiqueta: 'Bodega origen', tipo: 'relacion', rel: 'bodegas', nullable: true},
            {col: 'IdBodegaDestino', etiqueta: 'Bodega destino', tipo: 'relacion', rel: 'bodegas', nullable: true},
            {col: 'Cantidad', etiqueta: 'Cantidad', tipo: 'entero', min: 1, requerido: true},
            {col: 'Fecha', etiqueta: 'Fecha', tipo: 'fechaHora', opcional: true,
                ayuda: 'Si la deja vacía se usa la fecha actual.'},
            // Solo el administrador puede registrar a nombre de otro empleado.
            {col: 'IdEmpleado', etiqueta: 'Empleado', tipo: 'relacion', rel: 'empleados', opcional: true,
                soloRoles: ['ADMINISTRADOR'], ayuda: 'Vacío = el empleado que inició sesión.'},
        ],
        // La base exige: Entrada - solo destino; Salida - solo origen; Traslado - ambos y distintos.
        ajustar(formulario) {
            const tipo = formulario.elements.Tipo.value;
            const origen = formulario.elements.IdBodegaOrigen;
            const destino = formulario.elements.IdBodegaDestino;
            origen.disabled = tipo === 'Entrada';
            destino.disabled = tipo === 'Salida';
            if (origen.disabled) origen.value = '';
            if (destino.disabled) destino.value = '';
        },
        validar(valores) {
            if (valores.Tipo === 'Entrada' && !valores.IdBodegaDestino) return 'Una entrada requiere bodega destino.';
            if (valores.Tipo === 'Salida' && !valores.IdBodegaOrigen) return 'Una salida requiere bodega origen.';
            if (valores.Tipo === 'Traslado') {
                if (!valores.IdBodegaOrigen || !valores.IdBodegaDestino) return 'Un traslado requiere bodega origen y destino.';
                if (valores.IdBodegaOrigen === valores.IdBodegaDestino) return 'Origen y destino deben ser bodegas distintas.';
            }
            return null;
        },
    },
    {
        clave: 'proveedor', grupo: 'Compras',
        titulo: 'Proveedores', singular: 'proveedor',
        descripcion: 'Proveedores y sus días de entrega.',
        consulta: 'proveedores', ids: ['IdProveedor'], nombre: 'Proveedor',
        campos: [
            {col: 'Nombre', etiqueta: 'Nombre', tipo: 'texto', max: 100, requerido: true},
            {col: 'Telefono', etiqueta: 'Teléfono', tipo: 'texto', max: 15, nullable: true},
            {col: 'Correo', etiqueta: 'Correo', tipo: 'texto', max: 100, nullable: true, html: 'email'},
            {col: 'DiasEntrega', etiqueta: 'Días de entrega', tipo: 'entero', min: 0, requerido: true},
        ],
    },
    {
        clave: 'compra', grupo: 'Compras',
        titulo: 'Compras', singular: 'compra',
        descripcion: 'Compras a proveedores con el detalle de costos.',
        consulta: 'compras', ids: ['IdCompra'], nombre: 'Compra',
        campos: [
            {col: 'IdProveedor', etiqueta: 'Proveedor', tipo: 'relacion', rel: 'proveedores', requerido: true},
            {col: 'IdBodega', etiqueta: 'Bodega de recepción', tipo: 'relacion', rel: 'bodegas', requerido: true},
            {col: 'Fecha', etiqueta: 'Fecha', tipo: 'fecha', opcional: true, defecto: hoy},
            {col: 'FechaRecepcion', etiqueta: 'Fecha de recepción', tipo: 'fecha', nullable: true},
            {col: 'Total', etiqueta: 'Total', tipo: 'dinero', soloLectura: true},
        ],
        // Botón <Detalle> para ver y editar las líneas con sus costos 
        detalle: 'detalleCompra',
    },
    {
        clave: 'detalleCompra', grupo: 'Compras',
        titulo: 'Detalles de compra', singular: 'línea de compra',
        descripcion: 'Líneas de cada compra: repuesto, cantidad y costo.',
        consulta: 'detallesCompra', ids: ['IdDetalle'], nombre: 'DetalleCompra',
        campos: [
            {col: 'IdCompra', etiqueta: 'Compra', tipo: 'relacion', rel: 'compras', requerido: true},
            {col: 'IdRepuesto', etiqueta: 'Repuesto', tipo: 'relacion', rel: 'repuestos', requerido: true,
                // Reutiliza el costo registrado del repuesto como sugerencia.
                alElegir: (repuesto, formulario) => {
                    if (repuesto && !formulario.elements.Costo.value) formulario.elements.Costo.value = repuesto.Costo;
                }},
            {col: 'Cantidad', etiqueta: 'Cantidad', tipo: 'entero', min: 1, requerido: true},
            {col: 'Costo', etiqueta: 'Costo unitario', tipo: 'dinero', requerido: true},
        ],
        calculados: [
            {etiqueta: 'Subtotal', tipo: 'dinero', valor: fila => fila.Cantidad * fila.Costo},
        ],
    },
    {
        clave: 'incidencia', grupo: 'Compras',
        titulo: 'Incidencias', singular: 'incidencia',
        descripcion: 'Repuestos dañados, defectuosos, faltantes o rechazados.',
        consulta: 'incidencias', ids: ['IdIncidencia'], nombre: 'Incidencia',
        campos: [
            {col: 'Tipo', etiqueta: 'Tipo', tipo: 'opcion', opciones: ['Dañado', 'Defectuoso', 'Faltante', 'Rechazado'], requerido: true},
            {col: 'IdRepuesto', etiqueta: 'Repuesto', tipo: 'relacion', rel: 'repuestos', requerido: true},
            {col: 'IdProveedor', etiqueta: 'Proveedor', tipo: 'relacion', rel: 'proveedores', requerido: true},
            {col: 'IdCompra', etiqueta: 'Compra', tipo: 'relacion', rel: 'compras', nullable: true},
            {col: 'Cantidad', etiqueta: 'Cantidad', tipo: 'entero', min: 1, requerido: true},
            {col: 'Fecha', etiqueta: 'Fecha', tipo: 'fechaHora', opcional: true,
                ayuda: 'Si la deja vacía se usa la fecha actual.'},
        ],
    },
];

/** Formatea un valor para mostrarlo en la tabla */
export function mostrarValor(campo, valor, relaciones) {
    if (valor === null || valor === undefined || valor === '') return '—';
    switch (campo.tipo) {
        case 'dinero': return formatoMoneda(valor);
        case 'fecha': return formatoFecha(valor);
        case 'fechaHora': return formatoFecha(valor, true);
        case 'booleano': return valor ? 'Sí' : 'No';
        case 'relacion': {
            const definicion = RELACIONES[campo.rel];
            const fila = relaciones[campo.rel]?.get(valor);
            return fila ? definicion.texto(fila) : `#${valor}`;
        }
        default: return String(valor);
    }
}
