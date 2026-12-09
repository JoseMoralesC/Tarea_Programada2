import {cerrarSesion, gql, requerirSesion} from './api.js';
import {avisar, escapar, formatoFecha, formatoMoneda, pintarEmpresa} from './comun.js';

pintarEmpresa();
const sesion = requerirSesion(['CLIENTE']);
const contenido = document.getElementById('contenido-cliente');
let secuenciaVista = 0;
const vistas = {
    perfil: {titulo: 'Mis datos', consulta: 'aseguradoras { Nombre CedulaJuridica Telefono Correo DireccionEntrega }', campos: [['Nombre', 'Nombre'], ['CedulaJuridica', 'Cédula jurídica'], ['Telefono', 'Teléfono'], ['Correo', 'Correo'], ['DireccionEntrega', 'Dirección habitual de entrega']]},
    casos: {titulo: 'Mis casos', consulta: 'casos { IdCaso IdModelo Placa Estado FechaApertura Descripcion IdRepuestoSolicitado TipoAtencion Respuesta } modelos { IdModelo IdMarca Nombre } marcas { IdMarca Nombre } repuestosParaCaso { IdRepuesto Codigo Nombre } repuestosModelos { IdRepuesto IdModelo }', campos: [['IdCaso', 'Caso'], ['Modelo', 'Modelo'], ['Placa', 'Placa'], ['Descripcion', 'Solicitud'], ['Respuesta', 'Respuesta del personal'], ['Estado', 'Estado'], ['FechaApertura', 'Apertura', 'fecha']]},
    cotizaciones: {titulo: 'Mis cotizaciones', consulta: 'cotizaciones { IdCotizacion IdCaso Fecha Estado Total }', campos: [['IdCotizacion', 'Cotización'], ['IdCaso', 'Caso'], ['Fecha', 'Fecha', 'fecha'], ['Estado', 'Estado'], ['Total', 'Total', 'dinero']], detalle: 'cotizacion'},
    ventas: {titulo: 'Mis ventas', consulta: 'ventas { IdVenta IdCotizacion Fecha Total }', campos: [['IdVenta', 'Venta'], ['IdCotizacion', 'Cotización'], ['Fecha', 'Fecha', 'fecha'], ['Total', 'Total', 'dinero']], detalle: 'venta'},
    envios: {titulo: 'Mis envíos', consulta: 'envios { IdEnvio IdVenta Direccion Costo Estado FechaEntrega }', campos: [['IdEnvio', 'Envío'], ['IdVenta', 'Venta'], ['Direccion', 'Dirección'], ['Costo', 'Costo', 'dinero'], ['Estado', 'Estado'], ['FechaEntrega', 'Entrega', 'fecha']]},
};

const tiposAtencion = [['COTIZACION', 'Cotización'], ['DISPONIBILIDAD', 'Disponibilidad'], ['ASESORIA', 'Asesoría']];
function opcionesRepuestos(repuestos, seleccionado = null) {
    return `<option value="">${repuestos.length ? 'Seleccione un repuesto' : 'Sin repuestos compatibles disponibles'}</option>${repuestos.map(repuesto =>
        `<option value="${Number(repuesto.IdRepuesto)}" ${repuesto.IdRepuesto === seleccionado ? 'selected' : ''}>${escapar(`${repuesto.Codigo} · ${repuesto.Nombre}`)}</option>`).join('')}`;
}
function opcionesAtencion(seleccionado = null) {
    return `<option value="">Seleccione el tipo de atención</option>${tiposAtencion.map(([valor, texto]) =>
        `<option value="${valor}" ${valor === seleccionado ? 'selected' : ''}>${texto}</option>`).join('')}`;
}
function repuestosCompatibles(datos, idModelo) {
    const ids = new Set(datos.repuestosModelos.filter(r => r.IdModelo === Number(idModelo)).map(r => r.IdRepuesto));
    return datos.repuestosParaCaso.filter(r => ids.has(r.IdRepuesto));
}

function valor(fila, [clave, , tipo]) {
    const dato = fila[clave];
    if (dato == null) return '—';
    if (tipo === 'dinero') return formatoMoneda(dato);
    if (tipo === 'fecha') return formatoFecha(dato, true);
    return String(dato).replaceAll('_', ' ');
}

function accionesGestion(fila, gestion) {
    if (gestion === 'casos' && fila.Estado === 'ABIERTO' && !fila.Respuesta)
        return `<button class="boton secundario chico" data-editar="casos" data-id="${Number(fila.IdCaso)}">Editar</button>`;
    if (gestion === 'envios' && fila.Estado === 'PENDIENTE')
        return `<button class="boton secundario chico" data-editar="envios" data-id="${Number(fila.IdEnvio)}">Editar dirección</button>`;
    if (gestion === 'envios' && fila.Estado === 'EN_CAMINO')
        return `<button class="boton acento chico" data-recibido="${Number(fila.IdEnvio)}">Confirmar recepción</button>`;
    return '—';
}

function tabla(filas, campos, detalle, gestion) {
    const acciones = detalle || gestion;
    return `<div class="tabla-contenedor"><table><thead><tr>${campos.map(c => `<th>${escapar(c[1])}</th>`).join('')}${acciones ? '<th>Acciones</th>' : ''}</tr></thead>
        <tbody>${filas.length ? filas.map(fila => `<tr>${campos.map(c => `<td>${escapar(valor(fila, c))}</td>`).join('')}${detalle ? `<td><button class="boton secundario chico" data-detalle="${detalle}" data-id="${Number(fila[detalle === 'venta' ? 'IdVenta' : 'IdCotizacion'])}">${detalle === 'cotizacion' && fila.Estado === 'PENDIENTE' ? 'Ver y responder' : 'Ver detalle'}</button></td>` : gestion ? `<td>${accionesGestion(fila, gestion)}</td>` : ''}</tr>`).join('') : `<tr><td colspan="${campos.length + (acciones ? 1 : 0)}">No hay registros.</td></tr>`}</tbody></table></div>`;
}

async function mostrar(nombre) {
    const secuencia = ++secuenciaVista;
    const vista = vistas[nombre];
    contenido.innerHTML = `<h2>${escapar(vista.titulo)}</h2><div data-mensaje aria-live="polite"></div><div data-resultados>Cargando…</div>`;
    try {
        const datos = await gql(`query { ${vista.consulta} }`);
        if (secuencia !== secuenciaVista) return;
        let filas = Object.values(datos)[0];
        const id = {casos: 'IdCaso', cotizaciones: 'IdCotizacion', ventas: 'IdVenta', envios: 'IdEnvio'}[nombre];
        if (id) filas = [...filas].sort((a, b) => b[id] - a[id]);
        if (nombre === 'casos') {
            const marcas = new Map(datos.marcas.map(marca => [marca.IdMarca, marca.Nombre]));
            const modelos = new Map(datos.modelos.map(modelo => [modelo.IdModelo,
                [marcas.get(modelo.IdMarca), modelo.Nombre].filter(Boolean).join(' · ')]));
            filas = filas.map(fila => ({...fila, Modelo: modelos.get(fila.IdModelo) ?? `#${fila.IdModelo}`}));
        }
        const zona = contenido.querySelector('[data-resultados]');
        zona.innerHTML = `<div class="campo"><label for="buscar-cliente">Buscar</label><input id="buscar-cliente" type="search"></div><div data-tabla></div><div data-detalle-contenido></div>`;
        if (nombre === 'cotizaciones') {
            const ayuda = document.createElement('p');
            ayuda.textContent = 'Abra una cotización pendiente para revisar su detalle y aprobarla o rechazarla.';
            zona.prepend(ayuda);
        }
        const render = () => {
            const buscar = zona.querySelector('#buscar-cliente').value.toLowerCase();
            zona.querySelector('[data-tabla]').innerHTML = tabla(filas.filter(f => vista.campos.some(c => valor(f, c).toLowerCase().includes(buscar))), vista.campos, vista.detalle, ['casos', 'envios'].includes(nombre) ? nombre : null);
        };
        zona.querySelector('#buscar-cliente').addEventListener('input', render);
        render();
        if (nombre === 'envios') zona.addEventListener('click', async evento => {
            const boton = evento.target.closest('[data-recibido]');
            if (!boton) return;
            const idEnvio = Number(boton.dataset.recibido);
            if (!window.confirm(`¿Confirmar que recibió el envío #${idEnvio}? Se registrará la fecha y quedará como entregado.`)) return;
            boton.disabled = true;
            try {
                await gql('mutation Recibir($id: Int!) { confirmarMiRecepcion(idEnvio: $id) }', {id: idEnvio});
                if (secuencia !== secuenciaVista) return;
                await mostrar('envios');
                if (secuenciaVista === secuencia + 1)
                    avisar(contenido.querySelector('[data-mensaje]'), `Recepción del envío #${idEnvio} confirmada.`, 'exito');
            } catch (error) {
                if (secuencia !== secuenciaVista) return;
                avisar(contenido.querySelector('[data-mensaje]'), error.message);
                boton.disabled = false;
            }
        });
        if (nombre === 'casos') {
            const marcas = new Map(datos.marcas.map(marca => [marca.IdMarca, marca.Nombre]));
            const formulario = document.createElement('form');
            formulario.innerHTML = `<h3>Registrar un caso</h3>
                <p>Indique el vehículo para que el personal pueda atender su solicitud.</p>
                <div data-caso-mensaje aria-live="polite"></div>
                <div class="campo"><label for="caso-modelo">Modelo del vehículo</label>
                    <select id="caso-modelo" required><option value="">Seleccione un modelo</option>${datos.modelos.map(modelo =>
                        `<option value="${Number(modelo.IdModelo)}">${escapar([marcas.get(modelo.IdMarca), modelo.Nombre].filter(Boolean).join(' · '))}</option>`).join('')}</select></div>
                <div class="campo"><label for="caso-placa">Placa</label>
                    <input id="caso-placa" maxlength="10" required></div>
                <div class="campo"><label for="caso-repuesto">Repuesto</label>
                    <select id="caso-repuesto" required>${opcionesRepuestos([])}</select><span class="ayuda">Primero seleccione el modelo. Solo se muestran repuestos con compatibilidad registrada.</span></div>
                <div class="campo"><label for="caso-atencion">Tipo de atención</label>
                    <select id="caso-atencion" required>${opcionesAtencion()}</select></div>
                <button class="boton acento chico" type="submit">Registrar caso</button>`;
            zona.prepend(formulario);
            formulario.querySelector('#caso-modelo').addEventListener('change', evento => {
                formulario.querySelector('#caso-repuesto').innerHTML = opcionesRepuestos(repuestosCompatibles(datos, evento.target.value));
            });
            formulario.addEventListener('submit', async evento => {
                evento.preventDefault();
                const boton = formulario.querySelector('button');
                const mensaje = formulario.querySelector('[data-caso-mensaje]');
                boton.disabled = true;
                try {
                    const idModelo = Number(formulario.querySelector('#caso-modelo').value);
                    const placa = formulario.querySelector('#caso-placa').value.trim();
                    const idRepuesto = Number(formulario.querySelector('#caso-repuesto').value);
                    const tipoAtencion = formulario.querySelector('#caso-atencion').value;
                    const resultado = await gql('mutation RegistrarCaso($idModelo: Int!, $placa: String!, $idRepuesto: Int!, $tipoAtencion: TipoAtencionCaso!) { registrarMiCaso(idModelo: $idModelo, placa: $placa, idRepuesto: $idRepuesto, tipoAtencion: $tipoAtencion) }', {idModelo, placa, idRepuesto, tipoAtencion});
                    await mostrar('casos');
                    const actual = contenido.querySelector('[data-caso-mensaje]');
                    if (actual) avisar(actual, `Caso #${resultado.registrarMiCaso} registrado correctamente.`, 'exito');
                } catch (error) { avisar(mensaje, error.message); }
                finally { boton.disabled = false; }
            });
        }
        if (nombre === 'casos' || nombre === 'envios') {
            const editor = document.createElement('div');
            zona.append(editor);
            zona.addEventListener('click', evento => {
                const boton = evento.target.closest('[data-editar]');
                if (!boton) return;
                const id = Number(boton.dataset.id);
                const fila = filas.find(item => (nombre === 'casos' ? item.IdCaso : item.IdEnvio) === id);
                if (!fila) return;
                if (nombre === 'casos') {
                    const marcas = new Map(datos.marcas.map(m => [m.IdMarca, m.Nombre]));
                    editor.innerHTML = `<form><h3>Editar caso #${id}</h3>
                        <p>Puede corregir casos abiertos que aún no tengan cotizaciones.</p><div data-edicion-mensaje aria-live="polite"></div>
                        <div class="campo"><label for="editar-modelo">Modelo</label><select id="editar-modelo" required>${datos.modelos.map(modelo => `<option value="${Number(modelo.IdModelo)}" ${modelo.IdModelo === fila.IdModelo ? 'selected' : ''}>${escapar([marcas.get(modelo.IdMarca), modelo.Nombre].filter(Boolean).join(' · '))}</option>`).join('')}</select></div>
                        <div class="campo"><label for="editar-placa">Placa</label><input id="editar-placa" maxlength="10" value="${escapar(fila.Placa)}" required></div>
                        ${fila.IdRepuestoSolicitado == null && fila.Descripcion ? `<p>Solicitud anterior: ${escapar(fila.Descripcion)}. Al guardar se reemplazará por la selección siguiente.</p>` : ''}
                        <div class="campo"><label for="editar-repuesto">Repuesto</label><select id="editar-repuesto" required>${opcionesRepuestos(repuestosCompatibles(datos, fila.IdModelo), fila.IdRepuestoSolicitado)}</select><span class="ayuda">Solo se muestran repuestos con compatibilidad registrada.</span></div>
                        <div class="campo"><label for="editar-atencion">Tipo de atención</label><select id="editar-atencion" required>${opcionesAtencion(fila.TipoAtencion)}</select></div>
                        <button class="boton acento chico" type="submit">Guardar cambios</button></form>`;
                } else {
                    editor.innerHTML = `<form><h3>Editar dirección del envío #${id}</h3>
                        <p>Solo se puede cambiar mientras el envío esté pendiente.</p><div data-edicion-mensaje aria-live="polite"></div>
                        <div class="campo"><label for="editar-direccion">Dirección</label><input id="editar-direccion" maxlength="200" value="${escapar(fila.Direccion)}" required></div>
                        <button class="boton acento chico" type="submit">Guardar dirección</button></form>`;
                }
                const formulario = editor.querySelector('form');
                if (nombre === 'casos') formulario.querySelector('#editar-modelo').addEventListener('change', evento => {
                    formulario.querySelector('#editar-repuesto').innerHTML = opcionesRepuestos(repuestosCompatibles(datos, evento.target.value));
                });
                formulario.addEventListener('submit', async eventoFormulario => {
                    eventoFormulario.preventDefault();
                    const guardar = formulario.querySelector('button');
                    guardar.disabled = true;
                    try {
                        if (nombre === 'casos') {
                            await gql('mutation EditarCaso($id: Int!, $modelo: Int!, $placa: String!, $idRepuesto: Int!, $tipoAtencion: TipoAtencionCaso!) { modificarMiCaso(idCaso: $id, idModelo: $modelo, placa: $placa, idRepuesto: $idRepuesto, tipoAtencion: $tipoAtencion) }', {
                                id, modelo: Number(formulario.querySelector('#editar-modelo').value),
                                placa: formulario.querySelector('#editar-placa').value.trim(), idRepuesto: Number(formulario.querySelector('#editar-repuesto').value), tipoAtencion: formulario.querySelector('#editar-atencion').value,
                            });
                        } else {
                            await gql('mutation EditarEnvio($id: Int!, $direccion: String!) { modificarMiDireccionEnvio(idEnvio: $id, direccion: $direccion) }', {
                                id, direccion: formulario.querySelector('#editar-direccion').value.trim(),
                            });
                        }
                        await mostrar(nombre);
                        const mensaje = contenido.querySelector('[data-mensaje]');
                        if (mensaje) avisar(mensaje, 'Cambios guardados.', 'exito');
                    } catch (error) {
                        avisar(formulario.querySelector('[data-edicion-mensaje]'), error.message);
                        guardar.disabled = false;
                    }
                });
                formulario.querySelector('input, select, textarea')?.focus();
            });
        }
        if (nombre === 'perfil' && filas.length === 1) {
            const perfil = filas[0];
            const formulario = document.createElement('form');
            formulario.innerHTML = `<h3>Actualizar mis datos</h3><div data-contacto-mensaje aria-live="polite"></div>
                <div class="campo"><label for="mi-nombre">Nombre de la aseguradora</label><input id="mi-nombre" maxlength="100" required value="${escapar(perfil.Nombre)}"></div>
                <div class="campo"><label for="mi-telefono">Teléfono</label><input id="mi-telefono" maxlength="15" type="tel" value="${escapar(perfil.Telefono ?? '')}"></div>
                <div class="campo"><label for="mi-correo">Correo de contacto</label><input id="mi-correo" maxlength="100" type="email" value="${escapar(perfil.Correo ?? '')}"></div>
                <div class="campo"><label for="mi-direccion">Dirección habitual de entrega</label><input id="mi-direccion" maxlength="200" value="${escapar(perfil.DireccionEntrega ?? '')}"><span class="ayuda">Se sugerirá al preparar sus próximos envíos; puede cambiar la dirección de un envío pendiente.</span></div>
                <button class="boton acento" type="submit">Guardar contacto</button>`;
            zona.append(formulario);
            formulario.addEventListener('submit', async evento => {
                evento.preventDefault();
                const boton = formulario.querySelector('button');
                boton.disabled = true;
                try {
                    const telefono = formulario.querySelector('#mi-telefono').value.trim() || null;
                    const correo = formulario.querySelector('#mi-correo').value.trim() || null;
                    const nombre = formulario.querySelector('#mi-nombre').value.trim();
                    const direccionEntrega = formulario.querySelector('#mi-direccion').value.trim() || null;
                    await gql('mutation Contacto($datos: MiContactoCambios!) { modificarMiContacto(datos: $datos) }', {datos: {nombre, telefono, correo, direccionEntrega}});
                    perfil.Nombre = nombre;
                    perfil.Telefono = telefono;
                    perfil.Correo = correo;
                    perfil.DireccionEntrega = direccionEntrega;
                    render();
                    avisar(formulario.querySelector('[data-contacto-mensaje]'), 'Datos de contacto guardados.', 'exito');
                } catch (error) { avisar(formulario.querySelector('[data-contacto-mensaje]'), error.message); }
                finally { boton.disabled = false; }
            });
        }
    } catch (error) {
        if (secuencia !== secuenciaVista) return;
        contenido.querySelector('[data-resultados]').textContent = '';
        avisar(contenido.querySelector('[data-mensaje]'), error.message);
    }
}

async function detalle(tipo, id, destino) {
    const esVenta = tipo === 'venta';
    const consulta = esVenta
        ? 'detallesVenta(idVenta: $id) { IdRepuesto Cantidad Precio } repuestosParaCaso { IdRepuesto Codigo Nombre }'
        : 'detallesCotizacion(idCotizacion: $id) { IdRepuesto Cantidad Precio Estado } cotizaciones(idCotizacion: $id) { IdCotizacion Estado Total } repuestosParaCaso { IdRepuesto Codigo Nombre }';
    destino.textContent = 'Cargando detalle…';
    try {
        const datos = await gql(`query Detalle($id: Int!) { ${consulta} }`, {id});
        const repuestos = new Map(datos.repuestosParaCaso.map(r => [r.IdRepuesto, `${r.Codigo} · ${r.Nombre}`]));
        const filas = (esVenta ? datos.detallesVenta : datos.detallesCotizacion).map(f => ({...f,
            Repuesto: repuestos.get(f.IdRepuesto) ?? `Repuesto #${f.IdRepuesto}`,
            Subtotal: Number(f.Precio) * f.Cantidad}));
        const campos = [['Repuesto', 'Repuesto'], ['Cantidad', 'Cantidad'], ['Precio', 'Precio unitario', 'dinero'], ['Subtotal', 'Subtotal', 'dinero']];
        if (!esVenta) campos.push(['Estado', 'Estado']);
        destino.innerHTML = `<h3>Detalle de ${esVenta ? 'venta' : 'cotización'} #${id}</h3>${tabla(filas, campos)}`;
        const cotizacion = !esVenta && datos.cotizaciones?.find(item => item.IdCotizacion === id);
        if (cotizacion?.Estado === 'PENDIENTE' && filas.length) {
            const acciones = document.createElement('div');
            acciones.className = 'acciones';
            acciones.innerHTML = `<p>Total de la cotización: <strong>${escapar(formatoMoneda(cotizacion.Total))}</strong>. Aprobarla comunica su aceptación; el personal procesa la venta por separado.</p>
                <div data-respuesta-mensaje aria-live="polite"></div>
                <button class="boton acento chico" type="button" data-aprobar="si">Aprobar cotización</button>
                <button class="boton secundario chico" type="button" data-aprobar="no">Rechazar cotización</button>`;
            destino.append(acciones);
            acciones.addEventListener('click', async evento => {
                const boton = evento.target.closest('[data-aprobar]');
                if (!boton) return;
                const aprobar = boton.dataset.aprobar === 'si';
                if (!window.confirm(`${aprobar ? '¿Aprobar' : '¿Rechazar'} la cotización #${id}?`)) return;
                acciones.querySelectorAll('button').forEach(item => { item.disabled = true; });
                try {
                    await gql('mutation Responder($id: Int!, $aprobar: Boolean!) { responderMiCotizacion(idCotizacion: $id, aprobar: $aprobar) }', {id, aprobar});
                    await mostrar('cotizaciones');
                    const mensaje = contenido.querySelector('[data-mensaje]');
                    if (mensaje) avisar(mensaje, `Cotización ${aprobar ? 'aprobada' : 'rechazada'}.`, 'exito');
                } catch (error) {
                    avisar(acciones.querySelector('[data-respuesta-mensaje]'), error.message);
                    acciones.querySelectorAll('button').forEach(item => { item.disabled = false; });
                }
            });
        }
    } catch (error) { avisar(destino, error.message); }
}

if (sesion) {
    document.getElementById('usuario').textContent = sesion.usuario.nombre;
    document.getElementById('salir').addEventListener('click', cerrarSesion);
    document.querySelectorAll('[data-vista]').forEach(boton => boton.addEventListener('click', () => mostrar(boton.dataset.vista)));
    contenido.addEventListener('click', evento => {
        const boton = evento.target.closest('[data-detalle]');
        if (boton) detalle(boton.dataset.detalle, Number(boton.dataset.id), contenido.querySelector('[data-detalle-contenido]'));
    });
    mostrar('perfil');
}
