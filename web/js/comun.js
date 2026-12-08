// Utilidades compartidas por todas las páginas 
import {CONFIG} from './config.js';


export function pintarEmpresa(raiz = document) {
    for (const elemento of raiz.querySelectorAll('[data-empresa]')) {
        elemento.textContent = CONFIG.EMPRESA[elemento.dataset.empresa] ?? '';
    }
}

export function escapar(valor) {
    return String(valor ?? '').replace(/[&<>"']/g, caracter => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[caracter]);
}

const moneda = new Intl.NumberFormat('es-CR', {style: 'currency', currency: 'CRC', minimumFractionDigits: 2});
export const formatoMoneda = valor => (valor == null || valor === '' ? '—' : moneda.format(Number(valor)));

export function formatoFecha(valor, conHora = false) {
    if (!valor) return '—';
    const fecha = /^\d{4}-\d{2}-\d{2}$/.test(valor) ? new Date(`${valor}T00:00:00`) : new Date(valor);
    if (Number.isNaN(fecha.getTime())) return valor;
    return fecha.toLocaleString('es-CR', conHora
        ? {dateStyle: 'medium', timeStyle: 'short'}
        : {dateStyle: 'medium'});
}

/** Muestra un aviso dentro del contenedor indicado */
export function avisar(contenedor, mensaje, tipo = 'error') {
    contenedor.innerHTML = mensaje ? `<div class="aviso ${tipo}">${escapar(mensaje)}</div>` : '';
}
