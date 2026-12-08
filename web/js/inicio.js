// Página general: información de la empresa y catálogo público
import {CONFIG} from './config.js';
import {gql, obtenerSesion, paginaSegunRol} from './api.js';
import {escapar, pintarEmpresa} from './comun.js';

pintarEmpresa();
document.getElementById('anio').textContent = new Date().getFullYear();
document.getElementById('enlace-registro').classList.toggle('oculto', !CONFIG.REGISTRO_HABILITADO);

const sesion = obtenerSesion();
if (sesion) {
    document.getElementById('enlace-clave').classList.remove('oculto');
    const enlace = document.getElementById('enlace-sesion');
    enlace.textContent = 'Ir a mi portal';
    enlace.href = paginaSegunRol(sesion.usuario.rol);
}

// El catálogo se muestra si la API permite consultarlo (sesión iniciada o acceso genérico habilitado)
try {
    const datos = await gql(`query CatalogoPublico {
        categorias { IdCategoria Nombre }
        marcas { IdMarca Nombre }
        modelos { IdModelo IdMarca Nombre }
    }`, {}, {redirigir: false});
    const modelosPorMarca = new Map();
    for (const modelo of datos.modelos) {
        modelosPorMarca.set(modelo.IdMarca, [...(modelosPorMarca.get(modelo.IdMarca) ?? []), modelo.Nombre]);
    }
    document.getElementById('lista-categorias').innerHTML = datos.categorias
        .map(categoria => `<span class="etiqueta">${escapar(categoria.Nombre)}</span>`).join('');
    document.getElementById('lista-marcas').innerHTML = datos.marcas
        .map(marca => {
            const modelos = modelosPorMarca.get(marca.IdMarca) ?? [];
            return `<span class="etiqueta"><strong>${escapar(marca.Nombre)}</strong>${
                modelos.length ? ` · ${escapar(modelos.join(', '))}` : ''}</span>`;
        }).join('');
    if (datos.categorias.length || datos.marcas.length) {
        document.getElementById('catalogo-dinamico').classList.remove('oculto');
        document.getElementById('catalogo-estatico').classList.add('oculto');
    }
} catch {
    // Sin acceso genérico se conserva el catálogo estático
}
