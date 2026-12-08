// Página principal del personal (Administrador y Empleado) y navegación entre mantenimientos
import {cerrarSesion, gql, requerirSesion} from './api.js';
import {avisar, escapar, formatoFecha, formatoMoneda, pintarEmpresa} from './comun.js';
import {TABLAS as TABLAS_PERSONA1} from './tablas.js';
import {TABLAS_PERSONA2} from './tablas-persona2.js';
import {cargarRelaciones, montarMantenimiento} from './mantenimiento.js';

pintarEmpresa();
const sesion = requerirSesion(['ADMINISTRADOR', 'EMPLEADO']);
const TABLAS = [...TABLAS_PERSONA1, ...TABLAS_PERSONA2].filter(tabla => !tabla.roles || tabla.roles.includes(sesion?.usuario.rol));
const menu = document.getElementById('menu');
const vista = document.getElementById('vista');
const rolTexto = {ADMINISTRADOR: 'Administrador', EMPLEADO: 'Empleado'};

if (sesion) {
    document.getElementById('usuario').innerHTML =
        `<strong>${escapar(sesion.usuario.nombre)}</strong> · ${rolTexto[sesion.usuario.rol]}`;
    document.getElementById('salir').addEventListener('click', cerrarSesion);
    pintarMenu();
    window.addEventListener('hashchange', mostrarRuta);
    mostrarRuta();
}

function grupos() {
    const mapa = new Map();
    for (const tabla of TABLAS) mapa.set(tabla.grupo, [...(mapa.get(tabla.grupo) ?? []), tabla]);
    return mapa;
}

function pintarMenu() {
    let html = '<a href="#inicio" data-ruta="inicio">Inicio</a>';
    for (const [grupo, tablas] of grupos()) {
        html += `<h4>${escapar(grupo)}</h4>${tablas.map(tabla =>
            `<a href="#${tabla.clave}" data-ruta="${tabla.clave}">${escapar(tabla.titulo)}</a>`).join('')}`;
    }
    menu.innerHTML = html;
}

function mostrarRuta() {
    const ruta = location.hash.slice(1) || 'inicio';
    for (const enlace of menu.querySelectorAll('a')) enlace.classList.toggle('activo', enlace.dataset.ruta === ruta);
    const tabla = TABLAS.find(item => item.clave === ruta);
    if (tabla) {
        document.title = `${tabla.titulo} · Panel del personal`;
        // Un contenedor nuevo por pantalla evita acumular manejadores de eventos
        const contenedor = document.createElement('div');
        vista.replaceChildren(contenedor);
        montarMantenimiento(contenedor, tabla, sesion, {abrirDetalle: abrirDetalleCompra});
    } else {
        document.title = 'Panel del personal';
        pintarInicio();
    }
}

/** Página principal: indicadores y accesos a cada opción disponible */
async function pintarInicio() {
    vista.innerHTML = `
        <div class="encabezado"><div><h2>Hola, ${escapar(sesion.usuario.nombre)}</h2>
            <p>Estas son las opciones disponibles para su perfil.</p></div></div>
        <div data-rol="mensaje"></div>
        <div class="indicadores" id="indicadores"></div>
        ${[...grupos()].map(([grupo, tablas]) => `
            <h3 style="margin-top:1.5rem">${escapar(grupo)}</h3>
            <div class="rejilla">${tablas.map(tabla => `
                <a class="tarjeta tarjeta-opcion" href="#${tabla.clave}">
                    <h3>${escapar(tabla.titulo)}</h3>
                    <p>${escapar(tabla.descripcion)}</p>
                    <div class="conteo" data-conteo="${tabla.consulta}">…</div>
                </a>`).join('')}
            </div>`).join('')}`;

    // Conteos e indicadores en una sola consulta a la API
    const consultas = TABLAS.map(tabla => `${tabla.consulta} { ${tabla.ids[0]} }`).join(' ');
    try {
        const [datos, extra] = await Promise.all([
            gql(`query { ${consultas} }`),
            gql('query { inventario { Cantidad IdRepuesto } repuestos { IdRepuesto Costo Activo } compras { Total FechaRecepcion } }'),
        ]);
        for (const [consulta, filas] of Object.entries(datos)) {
            const elemento = vista.querySelector(`[data-conteo="${consulta}"]`);
            if (elemento) elemento.textContent = `${filas.length} registro${filas.length === 1 ? '' : 's'}`;
        }
        const costos = new Map(extra.repuestos.map(repuesto => [repuesto.IdRepuesto, repuesto.Costo]));
        const valorInventario = extra.inventario.reduce((total, fila) => total + fila.Cantidad * (costos.get(fila.IdRepuesto) ?? 0), 0);
        const bajas = extra.inventario.filter(fila => fila.Cantidad <= 5).length;
        const pendientes = extra.compras.filter(compra => !compra.FechaRecepcion).length;
        const indicadores = [
            ['Repuestos activos', extra.repuestos.filter(repuesto => repuesto.Activo).length],
            ['Valor del inventario (costo)', formatoMoneda(valorInventario)],
            ['Existencias bajas (≤ 5)', bajas],
            ['Compras sin recibir', pendientes],
        ];
        document.getElementById('indicadores').innerHTML = indicadores.map(([texto, valor]) =>
            `<div class="indicador"><span>${escapar(texto)}</span><strong>${escapar(valor)}</strong></div>`).join('');
    } catch (error) {
        avisar(vista.querySelector('[data-rol="mensaje"]'), error.message);
    }
}

/** Detalle de costos de una compra: líneas, subtotales y total- permite agregar y quitar líneas */
async function abrirDetalleCompra(compra, relacionesCompra, recargarCompras) {
    const dialogo = document.getElementById('dialogo-detalle');
    const relaciones = {...relacionesCompra, ...(await cargarRelaciones(['repuestos']))};
    const repuestos = [...relaciones.repuestos.values()].filter(repuesto => repuesto.Activo)
        .sort((a, b) => a.Nombre.localeCompare(b.Nombre, 'es'));
    const proveedor = relaciones.proveedores?.get(compra.IdProveedor)?.Nombre ?? `#${compra.IdProveedor}`;
    const bodega = relaciones.bodegas?.get(compra.IdBodega)?.Nombre ?? `#${compra.IdBodega}`;
    let cambios = false;

    async function pintar(texto = '', tipo = 'exito') {
        let lineas = [];
        let totalRegistrado = compra.Total;
        try {
            const datos = await gql(`query Detalle($idCompra: Int!) {
                detallesCompra(idCompra: $idCompra) { IdDetalle IdRepuesto Cantidad Costo }
                compras(idCompra: $idCompra) { Total }
            }`, {idCompra: compra.IdCompra});
            lineas = datos.detallesCompra;
            totalRegistrado = datos.compras[0]?.Total ?? totalRegistrado;
        } catch (error) {
            texto = error.message;
            tipo = 'error';
        }
        const total = lineas.reduce((suma, linea) => suma + linea.Cantidad * linea.Costo, 0);
        const unidades = lineas.reduce((suma, linea) => suma + linea.Cantidad, 0);
        dialogo.innerHTML = `
            <div class="dialogo-cabecera"><h3>Compra #${compra.IdCompra} · detalle de costos</h3>
                <button class="cerrar" type="button" data-accion="cerrar" aria-label="Cerrar">×</button></div>
            <div class="dialogo-cuerpo">
                <div data-rol="mensaje"></div>
                <div class="indicadores" style="margin-bottom:0;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">
                    <div class="indicador"><span>Proveedor</span><strong style="font-size:1.05rem">${escapar(proveedor)}</strong></div>
                    <div class="indicador"><span>Bodega</span><strong style="font-size:1.05rem">${escapar(bodega)}</strong></div>
                    <div class="indicador"><span>Fecha</span><strong style="font-size:1.05rem">${escapar(formatoFecha(compra.Fecha))}</strong></div>
                    <div class="indicador"><span>Recepción</span><strong style="font-size:1.05rem">${escapar(formatoFecha(compra.FechaRecepcion))}</strong></div>
                </div>
                <table class="costos">
                    <thead><tr><th>Repuesto</th><th>Cantidad</th><th>Costo unitario</th><th>Subtotal</th><th></th></tr></thead>
                    <tbody>${lineas.length ? lineas.map(linea => {
                        const repuesto = relaciones.repuestos.get(linea.IdRepuesto);
                        return `<tr><td>${escapar(repuesto ? `${repuesto.Codigo} · ${repuesto.Nombre}` : `#${linea.IdRepuesto}`)}</td>
                            <td class="num">${linea.Cantidad}</td><td class="num">${formatoMoneda(linea.Costo)}</td>
                            <td class="num">${formatoMoneda(linea.Cantidad * linea.Costo)}</td>
                            <td class="acciones"><button class="boton peligro chico" type="button" data-quitar="${linea.IdDetalle}">Quitar</button></td></tr>`;
                    }).join('') : '<tr><td class="vacio" colspan="5">La compra no tiene líneas todavía.</td></tr>'}</tbody>
                    <tfoot>
                        <tr><td>Total (${unidades} unidades)</td><td></td><td></td><td class="num">${formatoMoneda(total)}</td><td></td></tr>
                        ${Math.abs(total - totalRegistrado) > 0.005 ? `<tr><td colspan="5" style="color:var(--error);font-weight:400">
                            Total registrado en la compra: ${formatoMoneda(totalRegistrado)}</td></tr>` : ''}
                    </tfoot>
                </table>
                <form class="formulario-linea" data-rol="nueva-linea" novalidate>
                    <div class="campo"><label for="linea-repuesto">Repuesto</label>
                        <select id="linea-repuesto" name="repuesto" required><option value="">— Seleccione —</option>
                        ${repuestos.map(repuesto => `<option value="${repuesto.IdRepuesto}">${escapar(`${repuesto.Codigo} · ${repuesto.Nombre}`)}</option>`).join('')}
                        </select></div>
                    <div class="campo"><label for="linea-cantidad">Cantidad</label><input id="linea-cantidad" name="cantidad" type="number" min="1" step="1" value="1"></div>
                    <div class="campo"><label for="linea-costo">Costo unitario</label><input id="linea-costo" name="costo" type="number" min="0" step="0.01"></div>
                    <button class="boton acento" type="submit">Agregar línea</button>
                </form>
            </div>
            <div class="dialogo-pie"><button class="boton secundario" type="button" data-accion="cerrar">Cerrar</button></div>`;
        avisar(dialogo.querySelector('[data-rol="mensaje"]'), texto, tipo);

        const formulario = dialogo.querySelector('[data-rol="nueva-linea"]');
        formulario.elements.repuesto.addEventListener('change', () => {
            const repuesto = relaciones.repuestos.get(Number(formulario.elements.repuesto.value));
            if (repuesto) formulario.elements.costo.value = repuesto.Costo; // reutiliza el costo registrado
        });
        formulario.addEventListener('submit', async evento => {
            evento.preventDefault();
            const idRepuesto = Number(formulario.elements.repuesto.value);
            const cantidad = Number(formulario.elements.cantidad.value);
            const costo = Math.round(Number(formulario.elements.costo.value) * 100) / 100;
            if (!idRepuesto || !Number.isInteger(cantidad) || cantidad < 1 || formulario.elements.costo.value === '' || costo < 0) {
                avisar(dialogo.querySelector('[data-rol="mensaje"]'), 'Indique repuesto, una cantidad entera mayor que cero y el costo.');
                return;
            }
            try {
                await gql(`mutation Linea($idCompra: Int!, $idRepuesto: Int!, $cantidad: Int!, $costo: Float!) {
                    agregarDetalleCompra(idCompra: $idCompra, idRepuesto: $idRepuesto, cantidad: $cantidad, costo: $costo)
                }`, {idCompra: compra.IdCompra, idRepuesto, cantidad, costo});
                cambios = true;
                await pintar('Línea agregada.');
            } catch (error) {
                avisar(dialogo.querySelector('[data-rol="mensaje"]'), error.message);
            }
        });
    }

    dialogo.onclick = async evento => {
        const boton = evento.target.closest('button');
        if (!boton) return;
        if (boton.dataset.accion === 'cerrar') dialogo.close();
        if (boton.dataset.quitar) {
            if (!confirm('¿Quitar esta línea de la compra?')) return;
            try {
                await gql('mutation Quitar($idDetalle: Int!) { borrarDetalleCompra(idDetalle: $idDetalle) }',
                    {idDetalle: Number(boton.dataset.quitar)});
                cambios = true;
                await pintar('Línea quitada.');
            } catch (error) {
                avisar(dialogo.querySelector('[data-rol="mensaje"]'), error.message);
            }
        }
    };
    dialogo.onclose = () => { if (cambios) recargarCompras(); };
    await pintar();
    dialogo.showModal();
}
