// Pantallas de persona 2. Los permisos efectivos también se comprueban en la API.
const admin = ['ADMINISTRADOR'];
const rel = (col, etiqueta, relacion, extra = {}) => ({col, etiqueta, tipo: 'relacion', rel: relacion, requerido: true, ...extra});
const texto = (col, etiqueta, max, extra = {}) => ({col, etiqueta, tipo: 'texto', max, requerido: true, ...extra});
const fecha = (col, etiqueta, extra = {}) => ({col, etiqueta, tipo: 'fechaHora', opcional: true, ...extra});
const dinero = (col, etiqueta, extra = {}) => ({col, etiqueta, tipo: 'dinero', dineroTexto: true, requerido: true, ...extra});
const cantidad = {col: 'Cantidad', etiqueta: 'Cantidad', tipo: 'entero', min: 1, requerido: true};
const estado = (opciones) => ({col: 'Estado', etiqueta: 'Estado', tipo: 'opcion', opciones, requerido: true});
const empleado = rel('IdEmpleado', 'Empleado', 'empleados', {requerido: false, opcional: true, soloRoles: admin, ayuda: 'Vacío: empleado de la sesión.'});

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
    {clave: 'casos', grupo: 'Atención', titulo: 'Casos', singular: 'caso', descripcion: 'Casos de aseguradoras y vehículos.', consulta: 'casos', ids: ['IdCaso'], nombre: 'Caso', input: true,
        campos: [rel('IdAseguradora', 'Aseguradora', 'aseguradoras'), rel('IdModelo', 'Modelo', 'modelos'), texto('Placa', 'Placa', 10), estado(['ABIERTO', 'EN_PROCESO', 'CERRADO', 'RECHAZADO']), fecha('FechaApertura', 'Apertura')]},
    {clave: 'cotizaciones', grupo: 'Atención', titulo: 'Cotizaciones', singular: 'cotización', descripcion: 'Cotizaciones y su importe registrado.', consulta: 'cotizaciones', ids: ['IdCotizacion'], nombre: 'Cotizacion', input: true,
        campos: [rel('IdCaso', 'Caso', 'casos'), empleado, fecha('Fecha', 'Fecha'), estado(['PENDIENTE', 'APROBADA', 'RECHAZADA']), dinero('Total', 'Total', {soloLectura: true})]},
    {clave: 'detallesCotizacion', grupo: 'Atención', titulo: 'Detalle de cotizaciones', singular: 'línea de cotización', descripcion: 'Repuestos, cantidades y precios cotizados.', consulta: 'detallesCotizacion', ids: ['IdDetalle'], nombre: 'DetalleCotizacion', input: true,
        campos: [rel('IdCotizacion', 'Cotización', 'cotizaciones'), rel('IdRepuesto', 'Repuesto', 'repuestos'), cantidad, dinero('Precio', 'Precio unitario'), estado(['PENDIENTE', 'APROBADO', 'RECHAZADO'])],
        calculados: [{etiqueta: 'Subtotal', tipo: 'dinero', valor: fila => fila.Cantidad * Number(fila.Precio)}]},
    {clave: 'ventas', grupo: 'Ventas', titulo: 'Ventas', singular: 'venta', descripcion: 'Ventas asociadas a cotizaciones.', consulta: 'ventas', ids: ['IdVenta'], nombre: 'Venta', input: true,
        campos: [rel('IdCotizacion', 'Cotización', 'cotizaciones'), empleado, fecha('Fecha', 'Fecha'), dinero('Total', 'Total', {soloLectura: true})]},
    {clave: 'detallesVenta', grupo: 'Ventas', titulo: 'Detalle de ventas', singular: 'línea de venta', descripcion: 'Repuestos, cantidades, precio y costo.', consulta: 'detallesVenta', ids: ['IdDetalle'], nombre: 'DetalleVenta', input: true,
        campos: [rel('IdVenta', 'Venta', 'ventas'), rel('IdRepuesto', 'Repuesto', 'repuestos'), rel('IdBodega', 'Bodega', 'bodegas'), cantidad, dinero('Precio', 'Precio unitario'), dinero('Costo', 'Costo unitario')],
        calculados: [{etiqueta: 'Subtotal', tipo: 'dinero', valor: fila => fila.Cantidad * Number(fila.Precio)}]},
    {clave: 'envios', grupo: 'Ventas', titulo: 'Envíos', singular: 'envío', descripcion: 'Dirección, costo y seguimiento.', consulta: 'envios', ids: ['IdEnvio'], nombre: 'Envio', input: true,
        campos: [rel('IdVenta', 'Venta', 'ventas'), texto('Direccion', 'Dirección', 200), dinero('Costo', 'Costo de envío'), estado(['PENDIENTE', 'EN_CAMINO', 'ENTREGADO']), fecha('FechaEntrega', 'Entrega', {nullable: true})]},
    {clave: 'auditorias', grupo: 'Administración', titulo: 'Auditoría', singular: 'registro de auditoría', descripcion: 'Actividad registrada por el sistema.', consulta: 'auditorias', ids: ['IdAuditoria'], nombre: 'Auditoria', roles: admin, soloLectura: true,
        campos: [texto('Tabla', 'Tabla', 50), {col: 'Accion', etiqueta: 'Acción', tipo: 'opcion', opciones: ['INSERTAR', 'MODIFICAR', 'BORRAR']}, texto('Usuario', 'Usuario', 100), fecha('Fecha', 'Fecha')]},
];
