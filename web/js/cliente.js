import {cerrarSesion, gql, requerirSesion} from './api.js';
import {avisar, escapar, formatoFecha, formatoMoneda, pintarEmpresa} from './comun.js';

pintarEmpresa();
const sesion = requerirSesion(['CLIENTE']);
const contenido = document.getElementById('contenido-cliente');
let secuenciaVista = 0;
const vistas = {
    perfil: {titulo: 'Mis datos', consulta: 'aseguradoras { Nombre CedulaJuridica Telefono Correo }', campos: [['Nombre', 'Nombre'], ['CedulaJuridica', 'Cédula jurídica'], ['Telefono', 'Teléfono'], ['Correo', 'Correo']]},
    casos: {titulo: 'Mis casos', consulta: 'casos { IdCaso IdModelo Placa Estado FechaApertura } modelos { IdModelo IdMarca Nombre } marcas { IdMarca Nombre }', campos: [['IdCaso', 'Caso'], ['Modelo', 'Modelo'], ['Placa', 'Placa'], ['Estado', 'Estado'], ['FechaApertura', 'Apertura', 'fecha']]},
    cotizaciones: {titulo: 'Mis cotizaciones', consulta: 'cotizaciones { IdCotizacion IdCaso Fecha Estado Total }', campos: [['IdCotizacion', 'Cotización'], ['IdCaso', 'Caso'], ['Fecha', 'Fecha', 'fecha'], ['Estado', 'Estado'], ['Total', 'Total', 'dinero']], detalle: 'cotizacion'},
    ventas: {titulo: 'Mis ventas', consulta: 'ventas { IdVenta IdCotizacion Fecha Total }', campos: [['IdVenta', 'Venta'], ['IdCotizacion', 'Cotización'], ['Fecha', 'Fecha', 'fecha'], ['Total', 'Total', 'dinero']], detalle: 'venta'},
    envios: {titulo: 'Mis envíos', consulta: 'envios { IdEnvio IdVenta Direccion Costo Estado FechaEntrega }', campos: [['IdEnvio', 'Envío'], ['IdVenta', 'Venta'], ['Direccion', 'Dirección'], ['Costo', 'Costo', 'dinero'], ['Estado', 'Estado'], ['FechaEntrega', 'Entrega', 'fecha']]},
};

function valor(fila, [clave, , tipo]) {
    const dato = fila[clave];
    if (dato == null) return '—';
    if (tipo === 'dinero') return formatoMoneda(dato);
    if (tipo === 'fecha') return formatoFecha(dato, true);
    return String(dato).replaceAll('_', ' ');
}

function tabla(filas, campos, detalle) {
    return `<div class="tabla-contenedor"><table><thead><tr>${campos.map(c => `<th>${escapar(c[1])}</th>`).join('')}${detalle ? '<th></th>' : ''}</tr></thead>
        <tbody>${filas.length ? filas.map(fila => `<tr>${campos.map(c => `<td>${escapar(valor(fila, c))}</td>`).join('')}${detalle ? `<td><button class="boton secundario chico" data-detalle="${detalle}" data-id="${Number(fila[detalle === 'venta' ? 'IdVenta' : 'IdCotizacion'])}">Ver detalle</button></td>` : ''}</tr>`).join('') : `<tr><td colspan="${campos.length + (detalle ? 1 : 0)}">No hay registros.</td></tr>`}</tbody></table></div>`;
}

async function mostrar(nombre) {
    const secuencia = ++secuenciaVista;
    const vista = vistas[nombre];
    contenido.innerHTML = `<h2>${escapar(vista.titulo)}</h2><div data-mensaje aria-live="polite"></div><div data-resultados>Cargando…</div>`;
    try {
        const datos = await gql(`query { ${vista.consulta} }`);
        if (secuencia !== secuenciaVista) return;
        let filas = Object.values(datos)[0];
        if (nombre === 'casos') {
            const marcas = new Map(datos.marcas.map(marca => [marca.IdMarca, marca.Nombre]));
            const modelos = new Map(datos.modelos.map(modelo => [modelo.IdModelo,
                [marcas.get(modelo.IdMarca), modelo.Nombre].filter(Boolean).join(' · ')]));
            filas = filas.map(fila => ({...fila, Modelo: modelos.get(fila.IdModelo) ?? `#${fila.IdModelo}`}));
        }
        const zona = contenido.querySelector('[data-resultados]');
        zona.innerHTML = `<div class="campo"><label for="buscar-cliente">Buscar</label><input id="buscar-cliente" type="search"></div><div data-tabla></div><div data-detalle-contenido></div>`;
        const render = () => {
            const buscar = zona.querySelector('input').value.toLowerCase();
            zona.querySelector('[data-tabla]').innerHTML = tabla(filas.filter(f => vista.campos.some(c => valor(f, c).toLowerCase().includes(buscar))), vista.campos, vista.detalle);
        };
        zona.querySelector('input').addEventListener('input', render);
        render();
        if (nombre === 'perfil' && filas.length === 1) {
            const perfil = filas[0];
            const formulario = document.createElement('form');
            formulario.innerHTML = `<h3>Actualizar contacto</h3><div data-contacto-mensaje aria-live="polite"></div>
                <div class="campo"><label for="mi-telefono">Teléfono</label><input id="mi-telefono" maxlength="15" type="tel" value="${escapar(perfil.Telefono ?? '')}"></div>
                <div class="campo"><label for="mi-correo">Correo de contacto</label><input id="mi-correo" maxlength="100" type="email" value="${escapar(perfil.Correo ?? '')}"></div>
                <button class="boton acento" type="submit">Guardar contacto</button>`;
            zona.append(formulario);
            formulario.addEventListener('submit', async evento => {
                evento.preventDefault();
                const boton = formulario.querySelector('button');
                boton.disabled = true;
                try {
                    const telefono = formulario.querySelector('#mi-telefono').value.trim() || null;
                    const correo = formulario.querySelector('#mi-correo').value.trim() || null;
                    await gql('mutation Contacto($datos: MiContactoCambios!) { modificarMiContacto(datos: $datos) }', {datos: {telefono, correo}});
                    perfil.Telefono = telefono;
                    perfil.Correo = correo;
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
        ? 'detallesVenta(idVenta: $id) { IdRepuesto Cantidad Precio }'
        : 'detallesCotizacion(idCotizacion: $id) { IdRepuesto Cantidad Precio Estado }';
    destino.textContent = 'Cargando detalle…';
    try {
        const datos = await gql(`query Detalle($id: Int!) { ${consulta} }`, {id});
        const filas = Object.values(datos)[0].map(f => ({...f, Subtotal: Number(f.Precio) * f.Cantidad}));
        const campos = [['IdRepuesto', 'Repuesto'], ['Cantidad', 'Cantidad'], ['Precio', 'Precio unitario', 'dinero'], ['Subtotal', 'Subtotal', 'dinero']];
        if (!esVenta) campos.push(['Estado', 'Estado']);
        destino.innerHTML = `<h3>Detalle de ${esVenta ? 'venta' : 'cotización'} #${id}</h3>${tabla(filas, campos)}`;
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
