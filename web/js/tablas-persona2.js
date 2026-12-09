// Pantallas de persona 2. Los permisos efectivos también se comprueban en la API.
import {iniciarDetalleVenta, elegirVentaDetalle} from './detalle-venta.js';
const admin = ['ADMINISTRADOR'];
const rel = (col, etiqueta, relacion, extra = {}) => ({col, etiqueta, tipo: 'relacion', rel: relacion, requerido: true, ...extra});
const texto = (col, etiqueta, max, extra = {}) => ({col, etiqueta, tipo: 'texto', max, requerido: true, ...extra});
const fecha = (col, etiqueta, extra = {}) => ({col, etiqueta, tipo: 'fechaHora', opcional: true, ...extra});
const dinero = (col, etiqueta, extra = {}) => ({col, etiqueta, tipo: 'dinero', dineroTexto: true, requerido: true, ...extra});
const cantidad = {col: 'Cantidad', etiqueta: 'Cantidad', tipo: 'entero', min: 1, requerido: true};
const estado = (opciones) => ({col: 'Estado', etiqueta: 'Estado', tipo: 'opcion', opciones, requerido: true});
const empleado = rel('IdEmpleado', 'Empleado', 'empleados', {requerido: false, opcional: true, soloRoles: admin, ayuda: 'Vacío: empleado de la sesión.'});

function datosClienteEnvio(venta, formulario, relaciones) {
    const info = formulario.querySelector('[data-cliente-envio]');
    const cotizacion = relaciones.cotizaciones?.get(venta?.IdCotizacion);
    const caso = relaciones.casos?.get(cotizacion?.IdCaso);
    const cliente = relaciones.aseguradoras?.get(caso?.IdAseguradora);
    if (!info) return;
    info.textContent = !venta ? 'Seleccione una venta para ver los datos del cliente.' : !cliente
        ? 'No se pudieron obtener los datos del cliente. Revise la dirección antes de guardar.'
        : `Cliente: ${cliente.Nombre}${cliente.Telefono ? ` · Teléfono: ${cliente.Telefono}` : ''}${cliente.Correo ? ` · Correo: ${cliente.Correo}` : ''}${cliente.DireccionEntrega ? '' : ' · No tiene una dirección habitual registrada.'}`;
    if (formulario.dataset.accion !== 'agregar') return;
    const direccion = formulario.elements.Direccion;
    const sugeridaAnterior = formulario.dataset.direccionSugerida ?? '';
    const idVenta = venta?.IdVenta == null ? '' : String(venta.IdVenta);
    const cambioVenta = formulario.dataset.ventaSeleccionada && formulario.dataset.ventaSeleccionada !== idVenta;
    if (!direccion.value || direccion.value === sugeridaAnterior) direccion.value = cliente?.DireccionEntrega ?? '';
    else if (cambioVenta) info.textContent += ' Se conservó la dirección escrita: confirme que corresponda a este cliente.';
    formulario.dataset.direccionSugerida = cliente?.DireccionEntrega ?? '';
    formulario.dataset.ventaSeleccionada = idVenta;
}

export const TABLAS_PERSONA2 = [
    {clave: 'roles', grupo: 'Administración', titulo: 'Roles', singular: 'rol', descripcion: 'Perfiles de acceso.', consulta: 'roles', ids: ['IdRol'], nombre: 'Rol', roles: admin,
        campos: [texto('Nombre', 'Nombre', 30)]},
    {clave: 'usuarios', grupo: 'Administración', titulo: 'Usuarios', singular: 'usuario', descripcion: 'Cuentas y perfiles de acceso.', consulta: 'usuarios', ids: ['IdUsuario'], nombre: 'Usuario', input: true, roles: admin,
        campos: [rel('IdRol', 'Rol', 'roles'), texto('Correo', 'Correo', 100, {html: 'email'}),
            {col: 'Activo', etiqueta: 'Activo', tipo: 'booleano', defecto: true},
            texto('Clave', 'Contraseña', 256, {html: 'password', soloEscritura: true, requeridoSoloAlta: true, ayuda: 'En edición, dejar vacío conserva la contraseña.'})]},
    {clave: 'empleados', grupo: 'Administración', titulo: 'Empleados', singular: 'empleado', descripcion: 'Perfiles del personal.', consulta: 'empleados', ids: ['IdEmpleado'], nombre: 'Empleado', input: true, roles: admin,
        campos: [rel('IdUsuario', 'Usuario', 'usuarios'), texto('Cedula', 'Cédula', 20), texto('Nombre', 'Nombre', 100), texto('Puesto', 'Puesto', 50)]},
    {clave: 'aseguradoras', grupo: 'Administración', titulo: 'Aseguradoras', singular: 'aseguradora', descripcion: 'Perfiles de clientes.', consulta: 'aseguradoras', ids: ['IdAseguradora'], nombre: 'Aseguradora', input: true, rolesEscritura: admin,
        campos: [rel('IdUsuario', 'Usuario', 'usuarios'), texto('CedulaJuridica', 'Cédula jurídica', 20), texto('Nombre', 'Nombre', 100), texto('Telefono', 'Teléfono', 15, {requerido: false, nullable: true}), texto('Correo', 'Correo', 100, {requerido: false, nullable: true, html: 'email'})]},
    {clave: 'casos', grupo: 'Atención', titulo: 'Casos', singular: 'caso', descripcion: 'Casos de aseguradoras y vehículos.', consulta: 'casos', ids: ['IdCaso'], nombre: 'Caso', input: true, detalle: true, relacionesExtra: ['repuestos'], puedeBorrar: fila => !fila.TipoAtencion && !fila.Respuesta,
        campos: [rel('IdAseguradora', 'Aseguradora', 'aseguradoras', {soloAlta: true}), rel('IdModelo', 'Modelo', 'modelos', {soloAlta: true}), texto('Placa', 'Placa', 10, {soloAlta: true}), texto('Descripcion', 'Solicitud del cliente', 500, {soloLectura: true, requerido: false}), rel('IdRepuestoSolicitado', 'Repuesto solicitado', 'repuestos', {soloLectura: true, requerido: false}), {col:'TipoAtencion', etiqueta:'Tipo de atención', tipo:'opcion', opciones:['COTIZACION','DISPONIBILIDAD','ASESORIA'], soloLectura:true}, texto('Respuesta', 'Respuesta', 1000, {soloLectura:true, requerido:false}), estado(['ABIERTO', 'EN_PROCESO', 'CERRADO', 'RECHAZADO']), fecha('FechaApertura', 'Apertura', {soloAlta:true})]},
    {clave: 'cotizaciones', grupo: 'Atención', titulo: 'Cotizaciones', singular: 'cotización', descripcion: 'El cliente aprueba o rechaza las cotizaciones; las respondidas se conservan.', consulta: 'cotizaciones', ids: ['IdCotizacion'], nombre: 'Cotizacion', input: true, puedeEditar: fila => fila.Estado === 'PENDIENTE', puedeBorrar: fila => fila.Estado === 'PENDIENTE',
        campos: [rel('IdCaso', 'Caso', 'casos', {soloAlta:true}), empleado, fecha('Fecha', 'Fecha'), {...estado(['PENDIENTE']), defecto:'PENDIENTE', soloAlta:true}, dinero('Total', 'Total', {soloLectura: true})]},
    {clave: 'detallesCotizacion', grupo: 'Atención', titulo: 'Detalle de cotizaciones', singular: 'línea de cotización', descripcion: 'Solo se pueden modificar líneas de cotizaciones pendientes.', consulta: 'detallesCotizacion', ids: ['IdDetalle'], nombre: 'DetalleCotizacion', input: true, puedeEditar: (fila,r) => r.cotizaciones?.get(fila.IdCotizacion)?.Estado === 'PENDIENTE', puedeBorrar: (fila,r) => r.cotizaciones?.get(fila.IdCotizacion)?.Estado === 'PENDIENTE',
        campos: [rel('IdCotizacion', 'Cotización', 'cotizaciones', {filtroRelacion: f => f.Estado === 'PENDIENTE'}), rel('IdRepuesto', 'Repuesto', 'repuestos'), cantidad, dinero('Precio', 'Precio unitario'), {...estado(['PENDIENTE']), defecto:'PENDIENTE', soloAlta:true}],
        calculados: [{etiqueta: 'Subtotal', tipo: 'dinero', valor: fila => fila.Cantidad * Number(fila.Precio)}]},
    {clave: 'ventas', grupo: 'Ventas', titulo: 'Ventas', singular: 'venta', descripcion: 'Ventas asociadas a cotizaciones.', consulta: 'ventas', ids: ['IdVenta'], nombre: 'Venta', input: true,
        campos: [rel('IdCotizacion', 'Cotización', 'cotizaciones', {filtroRelacion: f => f.Estado === 'APROBADA', ayuda:'Seleccione una cotización aprobada que aún no tenga venta.'}), empleado, fecha('Fecha', 'Fecha'), dinero('Total', 'Total', {soloLectura: true})]},
    {clave: 'detallesVenta', grupo: 'Ventas', titulo: 'Detalle de ventas', singular: 'línea de venta', descripcion: 'Seleccione una venta para cargar sus líneas aprobadas y existencias.', consulta: 'detallesVenta', ids: ['IdDetalle'], nombre: 'DetalleVenta', input: true, alAbrir: iniciarDetalleVenta,
        campos: [rel('IdVenta', 'Venta', 'ventas', {alElegir: elegirVentaDetalle}), rel('IdRepuesto', 'Repuesto', 'repuestos'), rel('IdBodega', 'Bodega', 'bodegas'), cantidad, dinero('Precio', 'Precio unitario', {ayuda:'En una línea nueva se utiliza el precio aprobado por el cliente.'}), dinero('Costo', 'Costo unitario', {ayuda:'Se sugiere el costo actual del catálogo; confirme el importe.'})],
        calculados: [{etiqueta: 'Subtotal', tipo: 'dinero', valor: fila => fila.Cantidad * Number(fila.Precio)}]},
    {clave: 'envios', grupo: 'Ventas', titulo: 'Envíos', singular: 'envío', descripcion: 'La fecha de entrega es obligatoria solo cuando el envío está entregado.', consulta: 'envios', ids: ['IdEnvio'], nombre: 'Envio', input: true, relacionesExtra: ['cotizaciones','casos','aseguradoras'],
        alAbrir: (formulario, relaciones) => {
            const info = document.createElement('p');
            info.dataset.clienteEnvio = '';
            info.setAttribute('aria-live', 'polite');
            formulario.elements.IdVenta.closest('.campo').after(info);
            datosClienteEnvio(relaciones.ventas?.get(Number(formulario.elements.IdVenta.value)), formulario, relaciones);
        },
        validar: valores => valores.Estado === 'ENTREGADO' && !valores.FechaEntrega ? 'Indique la fecha de entrega.' : valores.Estado !== 'ENTREGADO' && valores.FechaEntrega ? 'Quite la fecha: el envío todavía no está entregado.' : null,
        campos: [rel('IdVenta', 'Venta', 'ventas', {alElegir: datosClienteEnvio}), texto('Direccion', 'Dirección', 200, {ayuda:'Se sugiere la dirección habitual del cliente. Confírmela o ajústela para este envío.'}), dinero('Costo', 'Costo de envío', {defecto: () => String(2500 + Math.floor(Math.random() * 8) * 750), ayuda:'Monto simulado y editable; no es una tarifa real.'}), {...estado(['PENDIENTE', 'EN_CAMINO', 'ENTREGADO']), defecto:'PENDIENTE'}, fecha('FechaEntrega', 'Entrega', {nullable: true})]},
    {clave: 'auditorias', grupo: 'Administración', titulo: 'Auditoría', singular: 'registro de auditoría', descripcion: 'Actividad registrada por el sistema.', consulta: 'auditorias', ids: ['IdAuditoria'], nombre: 'Auditoria', roles: admin, soloLectura: true,
        campos: [texto('Tabla', 'Tabla', 50), {col: 'Accion', etiqueta: 'Acción', tipo: 'opcion', opciones: ['INSERTAR', 'MODIFICAR', 'BORRAR']}, texto('Usuario', 'Usuario', 100), fecha('Fecha', 'Fecha')]},
];
