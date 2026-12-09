// Componente genérico de mantenimiento
//  muestra registros, filtra, ordena, pagina y
// permite agregar, modificar y borrar mediante las mutaciones GraphQL de cada tabla
import {gql} from './api.js';
import {avisar, escapar, formatoMoneda} from './comun.js';
import {RELACIONES, mostrarValor} from './tablas.js';

const POR_PAGINA = 15;
const tipoGraphQL = {
    texto: 'String', opcion: 'String', fecha: 'String', fechaHora: 'String',
    entero: 'Int', relacion: 'Int', dinero: 'Float', booleano: 'Boolean',
};
const argumento = columna => columna[0].toLowerCase() + columna.slice(1);

/** Carga los catálogos relacionados como Map(id / fila) Si alguno falla, queda vacío */
export async function cargarRelaciones(nombres) {
    const relaciones = {};
    await Promise.all([...new Set(nombres)].map(async nombre => {
        const definicion = RELACIONES[nombre];
        try {
            const datos = await gql(`query { ${definicion.consulta} }`);
            const filas = Object.values(datos)[0];
            relaciones[nombre] = new Map(filas.map(fila => [fila[definicion.id], fila]));
        } catch {
            relaciones[nombre] = new Map();
        }
    }));
    return relaciones;
}

/** Campos que el usuario puede editar según su rol */
function camposEditables(tabla, rol) {
    return tabla.campos.filter(campo => !campo.soloLectura && (!campo.soloRoles || campo.soloRoles.includes(rol)));
}

function opcionesRelacion(campo, relaciones, seleccionado) {
    const definicion = RELACIONES[campo.rel];
    const filas = [...(relaciones[campo.rel]?.values() ?? [])].filter(fila => !campo.filtroRelacion || campo.filtroRelacion(fila) || fila[definicion.id] === seleccionado)
        .sort((a, b) => definicion.texto(a).localeCompare(definicion.texto(b), 'es'));
    const vacio = `<option value="">${campo.requerido ? '— Seleccione —' : '— Ninguna —'}</option>`;
    let opciones = filas.map(fila => {
        const id = fila[definicion.id];
        return `<option value="${id}" ${id === seleccionado ? 'selected' : ''}>${escapar(definicion.texto(fila))}</option>`;
    }).join('');
    // Si el valor actual no está en el catálogo (sin permiso de consulta), se conserva
    if (seleccionado != null && !relaciones[campo.rel]?.has(seleccionado)) {
        opciones += `<option value="${seleccionado}" selected>#${seleccionado}</option>`;
    }
    return vacio + opciones;
}

function aEntradaFechaHora(valor) {
    if (!valor) return '';
    const fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) return '';
    const local = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
}

function controlCampo(campo, valor, relaciones) {
    const id = `campo-${campo.col}`;
    const requerido = campo.requerido ? 'required' : '';
    const ayuda = campo.ayuda ? `<span class="ayuda">${escapar(campo.ayuda)}</span>` : '';
    const etiqueta = `<label for="${id}">${escapar(campo.etiqueta)}${campo.requerido ? ' *' : ''}</label>`;
    let control;
    switch (campo.tipo) {
        case 'booleano':
            return `<div class="campo campo-check"><input type="checkbox" id="${id}" name="${campo.col}" ${valor ? 'checked' : ''}>
                <label for="${id}">${escapar(campo.etiqueta)}</label></div>`;
        case 'relacion':
            control = `<select id="${id}" name="${campo.col}" ${requerido}>${opcionesRelacion(campo, relaciones, valor)}</select>`;
            break;
        case 'opcion':
            control = `<select id="${id}" name="${campo.col}" ${requerido}>
                ${campo.requerido ? '<option value="">— Seleccione —</option>' : '<option value="">— Ninguno —</option>'}
                ${campo.opciones.map(opcion => `<option ${opcion === valor ? 'selected' : ''}>${escapar(opcion)}</option>`).join('')}
            </select>`;
            break;
        case 'entero':
            control = `<input type="number" step="1" id="${id}" name="${campo.col}" ${requerido}
                ${campo.min != null ? `min="${campo.min}"` : ''} ${campo.max != null ? `max="${campo.max}"` : ''}
                value="${valor ?? ''}">`;
            break;
        case 'dinero':
            control = `<input type="number" step="0.01" min="0" id="${id}" name="${campo.col}" ${requerido} value="${valor ?? ''}">`;
            break;
        case 'fecha':
            control = `<input type="date" id="${id}" name="${campo.col}" ${requerido} value="${valor ?? ''}">`;
            break;
        case 'fechaHora':
            control = `<input type="datetime-local" id="${id}" name="${campo.col}" ${requerido} value="${aEntradaFechaHora(valor)}">`;
            break;
        default:
            control = `<input type="${campo.html ?? 'text'}" id="${id}" name="${campo.col}" ${requerido}
                maxlength="${campo.max ?? 255}" value="${escapar(valor ?? '')}">`;
    }
    return `<div class="campo">${etiqueta}${control}${ayuda}</div>`;
}

/** Lee el formulario y devuelve col: valor con tipos de la API (null = vacío) */
function leerFormulario(formulario, campos) {
    const valores = {};
    for (const campo of campos) {
        const elemento = formulario.elements[campo.col];
        if (campo.tipo === 'booleano') {
            valores[campo.col] = elemento.checked;
            continue;
        }
        const texto = elemento.value.trim();
        if (texto === '') {
            valores[campo.col] = null;
            continue;
        }
        switch (campo.tipo) {
            case 'entero': case 'relacion': valores[campo.col] = Number.parseInt(texto, 10); break;
            case 'dinero': valores[campo.col] = campo.dineroTexto ? texto : Math.round(Number.parseFloat(texto) * 100) / 100; break;
            case 'fechaHora': valores[campo.col] = new Date(texto).toISOString(); break;
            default: valores[campo.col] = campo.tipo === 'texto' ? elemento.value.trim() : texto;
        }
    }
    return valores;
}

function validarValores(valores, campos) {
    for (const campo of campos) {
        const valor = valores[campo.col];
        if (campo.requerido && valor === null) return `${campo.etiqueta} es obligatorio.`;
        if (valor === null) continue;
        if (['entero', 'relacion'].includes(campo.tipo) && !Number.isInteger(valor)) return `${campo.etiqueta} debe ser un número entero.`;
        if (campo.tipo === 'entero' && campo.min != null && valor < campo.min) return `${campo.etiqueta} debe ser mayor o igual a ${campo.min}.`;
        if (campo.tipo === 'entero' && campo.max != null && valor > campo.max) return `${campo.etiqueta} debe ser menor o igual a ${campo.max}.`;
        if (campo.tipo === 'dinero' && (campo.dineroTexto ? !/^\d{1,8}(\.\d{1,2})?$/.test(valor) : !Number.isFinite(valor) || valor < 0)) return `${campo.etiqueta} debe ser un importe válido con hasta dos decimales.`;
    }
    return null;
}

const iguales = (campo, a, b) => {
    if (a == null || b == null) return a == null && b == null;
    if (campo.tipo === 'fechaHora') return new Date(a).getTime() === new Date(b).getTime();
    if (campo.tipo === 'dinero') return Number(a) === Number(b);
    return a === b;
};

/** Construye una mutación con variables tipadas a partir de argumento: valor */
async function ejecutarMutacion(nombre, args, tipos) {
    const definiciones = Object.entries(args)
        .map(([arg, valor]) => `$${arg}: ${tipos[arg]}${valor === null ? '' : '!'}`).join(', ');
    const llamadas = Object.keys(args).map(arg => `${arg}: $${arg}`).join(', ');
    const datos = await gql(`mutation ${nombre[0].toUpperCase() + nombre.slice(1)}${definiciones ? `(${definiciones})` : ''} {
        ${nombre}${llamadas ? `(${llamadas})` : ''}
    }`, args);
    return datos[nombre];
}

/** Arma los argumentos de agregar, modificar o borrar exportado para pruebas */
export function prepararOperacion(tabla, accion, valores, original, editables) {
    const tipos = {};
    const args = {};
    const ids = tabla.ids;
    if (accion === 'borrar' || accion === 'modificar') {
        for (const id of ids) {
            args[argumento(id)] = original[id];
            tipos[argumento(id)] = 'Int';
        }
    }
    if (accion === 'agregar') {
        for (const campo of editables) {
            if (valores[campo.col] === null) continue;
            args[argumento(campo.col)] = valores[campo.col];
            tipos[argumento(campo.col)] = tipoGraphQL[campo.tipo];
        }
    }
    if (accion === 'modificar') {
        for (const campo of editables) {
            const valor = valores[campo.col];
            if (iguales(campo, valor, original[campo.col])) continue;
            if (valor === null && !campo.nullable) continue; // opcionales vacíos conservan su valor
            const esId = ids.includes(campo.col);
            if (esId && !tabla.pkEditable) continue;
            const nombre = esId ? `nuevo${campo.col}` : argumento(campo.col);
            args[nombre] = valor;
            tipos[nombre] = tipoGraphQL[campo.tipo];
        }
    }
    if (tabla.input && accion !== 'borrar') {
        const datos = {};
        for (const [nombre, valor] of Object.entries(args)) {
            if (accion === 'modificar' && ids.some(id => argumento(id) === nombre)) continue;
            datos[nombre] = valor;
            delete args[nombre];
            delete tipos[nombre];
        }
        args.datos = datos;
        tipos.datos = `${tabla.nombre}${accion === 'agregar' ? 'Input' : 'Cambios'}`;
    }
    return {mutacion: `${accion}${tabla.nombre}`, args, tipos};
}

/**
 * Monta la pantalla de mantenimiento de una tabla.
 * @param {HTMLElement} contenedor
 * @param {object} tabla definición de tablas.js
 * @param {object} sesion sesión activa
 * @param {object} opciones abrirDetalle(fila, relaciones, recargar)
 */
export async function montarMantenimiento(contenedor, tabla, sesion, opciones = {}) {
    const rol = sesion.usuario.rol;
    const editables = camposEditables(tabla, rol);
    const visibles = tabla.campos.filter(campo => !campo.soloEscritura && (!campo.soloRoles || campo.soloRoles.includes(rol)));
    const puedeEscribir = !tabla.soloLectura && (!tabla.rolesEscritura || tabla.rolesEscritura.includes(rol));
    const filtrables = visibles.filter(campo => ['relacion', 'opcion', 'booleano'].includes(campo.tipo)).slice(0, 3);
    const campoFecha = visibles.find(campo => ['fecha', 'fechaHora'].includes(campo.tipo));
    const estado = {filas: [], relaciones: {}, texto: '', filtros: {}, desde: '', hasta: '', orden: null, pagina: 0};

    contenedor.innerHTML = `
        <div class="encabezado">
            <div><h2>${escapar(tabla.titulo)}</h2><p>${escapar(tabla.descripcion)}</p></div>
            ${puedeEscribir ? `<button class="boton acento" type="button" data-accion="nuevo">+ Agregar ${escapar(tabla.singular)}</button>` : ''}
        </div>
        <div data-rol="mensaje"></div>
        <div class="filtros">
            <div class="campo busqueda"><label for="filtro-texto">Buscar</label>
                <input id="filtro-texto" type="search" placeholder="Escriba para filtrar en todas las columnas"></div>
            ${filtrables.map(campo => `<div class="campo"><label for="filtro-${campo.col}">${escapar(campo.etiqueta)}</label>
                <select id="filtro-${campo.col}" data-filtro="${campo.col}"><option value="">Todos</option></select></div>`).join('')}
            ${campoFecha ? `
                <div class="campo"><label for="filtro-desde">${escapar(campoFecha.etiqueta)} desde</label><input id="filtro-desde" type="date"></div>
                <div class="campo"><label for="filtro-hasta">hasta</label><input id="filtro-hasta" type="date"></div>` : ''}
            <button class="boton secundario" type="button" data-accion="limpiar">Limpiar</button>
        </div>
        <div class="tabla-contenedor">
            <table><thead></thead><tbody><tr><td class="vacio">Cargando…</td></tr></tbody></table>
            <div class="pie-tabla"><span data-rol="conteo"></span><span data-rol="paginas"></span></div>
        </div>
        <dialog data-rol="dialogo"><form method="dialog" novalidate></form></dialog>`;

    const mensaje = contenedor.querySelector('[data-rol="mensaje"]');
    const thead = contenedor.querySelector('thead');
    const tbody = contenedor.querySelector('tbody');
    const dialogo = contenedor.querySelector('[data-rol="dialogo"]');
    const formulario = dialogo.querySelector('form');

    const columnas = [
        ...(tabla.ids.length === 1 ? [{etiqueta: '#', valor: fila => fila[tabla.ids[0]], tipo: 'id', clave: tabla.ids[0]}] : []),
        ...visibles.map(campo => ({etiqueta: campo.etiqueta, campo, clave: campo.col,
            valor: fila => fila[campo.col], texto: fila => mostrarValor(campo, fila[campo.col], estado.relaciones)})),
        ...(tabla.calculados ?? []).map((calculado, indice) => ({etiqueta: calculado.etiqueta, calculado, clave: `calc${indice}`,
            valor: fila => calculado.valor(fila, estado.relaciones)})),
    ];
    // Los identificadores consecutivos sitúan primero los registros agregados más recientemente.
    const columnaInicial = columnas.find(columna => columna.clave === tabla.ids[0]);
    if (columnaInicial) estado.orden = {columna: columnaInicial, direccion: 'desc'};
    const textoColumna = (columna, fila) => {
        if (columna.texto) return columna.texto(fila);
        const valor = columna.valor(fila);
        if (columna.calculado?.tipo === 'dinero') return formatoMoneda(valor);
        if (columna.calculado?.tipo === 'insignia') return valor[0];
        return valor == null ? '—' : String(valor);
    };

    function filasFiltradas() {
        const texto = estado.texto.toLowerCase();
        let filas = estado.filas.filter(fila => {
            for (const [col, valor] of Object.entries(estado.filtros)) {
                if (valor !== '' && String(fila[col]) !== valor) return false;
            }
            if (campoFecha && (estado.desde || estado.hasta)) {
                const fecha = String(fila[campoFecha.col] ?? '').slice(0, 10);
                if (!fecha || (estado.desde && fecha < estado.desde) || (estado.hasta && fecha > estado.hasta)) return false;
            }
            return !texto || columnas.some(columna => textoColumna(columna, fila).toLowerCase().includes(texto));
        });
        if (estado.orden) {
            const {columna, direccion} = estado.orden;
            filas = [...filas].sort((a, b) => {
                const va = columna.valor(a);
                const vb = columna.valor(b);
                const comparacion = typeof va === 'number' && typeof vb === 'number'
                    ? va - vb : textoColumna(columna, a).localeCompare(textoColumna(columna, b), 'es', {numeric: true});
                return direccion === 'asc' ? comparacion : -comparacion;
            });
        }
        return filas;
    }

    function pintarTabla() {
        thead.innerHTML = `<tr>${columnas.map((columna, indice) => `<th data-columna="${indice}" class="${
            estado.orden?.columna === columna ? `orden-${estado.orden.direccion}` : ''}">${escapar(columna.etiqueta)}</th>`).join('')}<th></th></tr>`;
        const filas = filasFiltradas();
        const paginas = Math.max(1, Math.ceil(filas.length / POR_PAGINA));
        estado.pagina = Math.min(estado.pagina, paginas - 1);
        const visiblesPagina = filas.slice(estado.pagina * POR_PAGINA, (estado.pagina + 1) * POR_PAGINA);
        tbody.innerHTML = visiblesPagina.length ? visiblesPagina.map(fila => {
            const indice = estado.filas.indexOf(fila);
            return `<tr>${columnas.map(columna => {
                const tipo = columna.campo?.tipo ?? columna.calculado?.tipo;
                if (tipo === 'insignia') {
                    const [texto, clase] = columna.valor(fila);
                    return `<td><span class="insignia ${clase}">${escapar(texto)}</span></td>`;
                }
                if (tipo === 'booleano') {
                    return `<td><span class="insignia ${fila[columna.clave] ? 'si' : 'no'}">${fila[columna.clave] ? 'Sí' : 'No'}</span></td>`;
                }
                const numerico = ['dinero', 'entero', 'id'].includes(tipo ?? columna.tipo);
                return `<td class="${numerico ? 'num' : ''}">${escapar(textoColumna(columna, fila))}</td>`;
            }).join('')}<td class="acciones">
                ${tabla.detalle && opciones.abrirDetalle ? `<button class="boton secundario chico" data-detalle="${indice}">Detalle</button>` : ''}
                ${puedeEscribir && (!tabla.puedeEditar || tabla.puedeEditar(fila, estado.relaciones)) ? `<button class="boton secundario chico" data-editar="${indice}">Editar</button>` : ''}
                ${puedeEscribir && (!tabla.puedeBorrar || tabla.puedeBorrar(fila, estado.relaciones)) ? `<button class="boton peligro chico" data-borrar="${indice}">Borrar</button>` : ''}
            </td></tr>`;
        }).join('') : `<tr><td class="vacio" colspan="${columnas.length + 1}">${
            estado.filas.length ? 'Ningún registro coincide con los filtros.' : 'No hay registros todavía.'}</td></tr>`;
        contenedor.querySelector('[data-rol="conteo"]').textContent =
            `${filas.length} de ${estado.filas.length} registro${estado.filas.length === 1 ? '' : 's'}`;
        contenedor.querySelector('[data-rol="paginas"]').innerHTML = paginas > 1 ? `
            <button class="boton secundario chico" data-pagina="-1" ${estado.pagina === 0 ? 'disabled' : ''}>Anterior</button>
            Página ${estado.pagina + 1} de ${paginas}
            <button class="boton secundario chico" data-pagina="1" ${estado.pagina >= paginas - 1 ? 'disabled' : ''}>Siguiente</button>` : '';
    }

    function pintarFiltros() {
        for (const campo of filtrables) {
            const select = contenedor.querySelector(`[data-filtro="${campo.col}"]`);
            const actual = select.value;
            let opcionesFiltro;
            if (campo.tipo === 'relacion') {
                const usados = new Set(estado.filas.map(fila => fila[campo.col]).filter(valor => valor != null));
                opcionesFiltro = [...usados].map(valor => [String(valor), mostrarValor(campo, valor, estado.relaciones)])
                    .sort((a, b) => a[1].localeCompare(b[1], 'es'));
            } else if (campo.tipo === 'opcion') {
                opcionesFiltro = campo.opciones.map(opcion => [opcion, opcion]);
            } else {
                opcionesFiltro = [['true', 'Sí'], ['false', 'No']];
            }
            select.innerHTML = `<option value="">Todos</option>${opcionesFiltro.map(([valor, texto]) =>
                `<option value="${escapar(valor)}" ${valor === actual ? 'selected' : ''}>${escapar(texto)}</option>`).join('')}`;
        }
    }

    async function recargar() {
        const columnasConsulta = [...new Set([...tabla.ids, ...tabla.campos.filter(campo => !campo.soloEscritura).map(campo => campo.col)])];
        try {
            const [datos, relaciones] = await Promise.all([
                gql(`query { ${tabla.consulta} { ${columnasConsulta.join(' ')} } }`),
                cargarRelaciones([...tabla.campos.filter(campo => campo.rel).map(campo => campo.rel), ...(tabla.relacionesExtra ?? [])]),
            ]);
            estado.filas = datos[tabla.consulta];
            estado.relaciones = relaciones;
        } catch (error) {
            avisar(mensaje, error.message);
            estado.filas = [];
        }
        pintarFiltros();
        pintarTabla();
        opciones.alCambiar?.();
    }

    function abrirFormulario(original = null) {
        const editar = original !== null;
        const camposFormulario = editables.filter(campo => !editar || !campo.soloAlta);
        formulario.dataset.accion = editar ? 'editar' : 'agregar';
        delete formulario.dataset.direccionSugerida;
        delete formulario.dataset.ventaSeleccionada;
        formulario.innerHTML = `
            <div class="dialogo-cabecera"><h3>${editar ? 'Modificar' : 'Agregar'} ${escapar(tabla.singular)}</h3>
                <button class="cerrar" type="button" data-accion="cancelar" aria-label="Cerrar">×</button></div>
            <div class="dialogo-cuerpo">
                <div data-rol="error-formulario"></div>
                ${editar && tabla.clave === 'casos' ? '<p>Los datos proporcionados por el cliente se consultan en Detalle. Aquí solo se modifica el estado.</p>' : ''}
                ${camposFormulario.map(campo => {
                    const valor = editar ? original[campo.col]
                        : typeof campo.defecto === 'function' ? campo.defecto() : campo.defecto;
                    return controlCampo(campo, valor, estado.relaciones);
                }).join('')}
            </div>
            <div class="dialogo-pie">
                <button class="boton secundario" type="button" data-accion="cancelar">Cancelar</button>
                <button class="boton acento" type="submit">${editar ? 'Guardar cambios' : 'Agregar'}</button>
            </div>`;
        tabla.ajustar?.(formulario);
        tabla.alAbrir?.(formulario, estado.relaciones, editar);
        formulario.onchange = evento => {
            tabla.ajustar?.(formulario);
            const campo = camposFormulario.find(item => item.col === evento.target.name);
            if (campo?.alElegir) campo.alElegir(estado.relaciones[campo.rel]?.get(Number(evento.target.value)), formulario, estado.relaciones);
        };
        formulario.onsubmit = async evento => {
            evento.preventDefault();
            const errorFormulario = formulario.querySelector('[data-rol="error-formulario"]');
            const valores = leerFormulario(formulario, camposFormulario);
            const problema = validarValores(valores, camposFormulario.map(campo => editar && campo.requeridoSoloAlta
                ? {...campo, requerido: false} : campo)) ?? tabla.validar?.(valores);
            if (problema) return avisar(errorFormulario, problema);
            const {mutacion, args, tipos} = prepararOperacion(tabla, editar ? 'modificar' : 'agregar', valores, original, camposFormulario);
            if (editar && (tabla.input ? Object.keys(args.datos).length === 0 : Object.keys(args).length === tabla.ids.length)) return avisar(errorFormulario, 'No hay cambios para guardar.', 'info');
            const boton = formulario.querySelector('[type="submit"]');
            boton.disabled = true;
            try {
                const resultado = await ejecutarMutacion(mutacion, args, tipos);
                dialogo.close();
                avisar(mensaje, editar ? 'Los cambios se guardaron correctamente.'
                    : `Se agregó ${tabla.singular}${typeof resultado === 'number' ? ` #${resultado}` : ''}.`, 'exito');
                await recargar();
            } catch (error) {
                avisar(errorFormulario, error.message);
                boton.disabled = false;
            }
        };
        dialogo.showModal();
    }

    async function borrar(fila) {
        const descripcion = columnas.slice(0, 3).map(columna => textoColumna(columna, fila)).join(' · ');
        if (!confirm(`¿Borrar ${tabla.singular} (${descripcion})? Esta acción no se puede deshacer.`)) return;
        const {mutacion, args, tipos} = prepararOperacion(tabla, 'borrar', {}, fila, editables);
        try {
            await ejecutarMutacion(mutacion, args, tipos);
            avisar(mensaje, `Se borró ${tabla.singular}.`, 'exito');
            await recargar();
        } catch (error) {
            avisar(mensaje, error.message);
        }
    }

    contenedor.addEventListener('click', evento => {
        const objetivo = evento.target.closest('button, th');
        if (!objetivo) return;
        if (objetivo.dataset.accion === 'nuevo') abrirFormulario();
        if (objetivo.dataset.accion === 'cancelar') dialogo.close();
        if (objetivo.dataset.accion === 'limpiar') {
            contenedor.querySelectorAll('.filtros input, .filtros select').forEach(control => { control.value = ''; });
            Object.assign(estado, {texto: '', filtros: {}, desde: '', hasta: '', pagina: 0});
            pintarTabla();
        }
        if (objetivo.dataset.editar) abrirFormulario(estado.filas[objetivo.dataset.editar]);
        if (objetivo.dataset.borrar) borrar(estado.filas[objetivo.dataset.borrar]);
        if (objetivo.dataset.detalle) opciones.abrirDetalle(estado.filas[objetivo.dataset.detalle], estado.relaciones, recargar);
        if (objetivo.dataset.pagina) {
            estado.pagina += Number(objetivo.dataset.pagina);
            pintarTabla();
        }
        if (objetivo.dataset.columna) {
            const columna = columnas[objetivo.dataset.columna];
            estado.orden = estado.orden?.columna === columna && estado.orden.direccion === 'asc'
                ? {columna, direccion: 'desc'} : {columna, direccion: 'asc'};
            pintarTabla();
        }
    });
    contenedor.querySelector('.filtros').addEventListener('input', evento => {
        const control = evento.target;
        if (control.id === 'filtro-texto') estado.texto = control.value;
        if (control.dataset.filtro) estado.filtros[control.dataset.filtro] = control.value;
        if (control.id === 'filtro-desde') estado.desde = control.value;
        if (control.id === 'filtro-hasta') estado.hasta = control.value;
        estado.pagina = 0;
        pintarTabla();
    });

    await recargar();
    return {recargar};
}
