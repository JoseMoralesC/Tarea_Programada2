import {CONFIG} from './config.js';
import {iniciarSesion, obtenerSesion, paginaSegunRol} from './api.js';
import {avisar, pintarEmpresa} from './comun.js';

pintarEmpresa();
document.getElementById('pie-registro').classList.toggle('oculto', !CONFIG.REGISTRO_HABILITADO);

const mensaje = document.getElementById('mensaje');
const sesion = obtenerSesion();
if (sesion) location.replace(paginaSegunRol(sesion.usuario.rol));
if (new URLSearchParams(location.search).has('vencida')) {
    avisar(mensaje, 'Su sesión venció. Ingrese de nuevo.', 'info');
}

document.getElementById('formulario').addEventListener('submit', async evento => {
    evento.preventDefault();
    const correo = document.getElementById('correo').value.trim();
    const clave = document.getElementById('clave').value;
    if (!correo || !clave) {
        avisar(mensaje, 'Ingrese su correo y su contraseña.');
        return;
    }
    const boton = document.getElementById('ingresar');
    boton.disabled = true;
    boton.textContent = 'Ingresando…';
    try {
        const resultado = await iniciarSesion(correo, clave);
        location.replace(paginaSegunRol(resultado.usuario.rol));
    } catch (error) {
        avisar(mensaje, error.codigo === 'UNAUTHENTICATED' ? 'Correo o contraseña incorrectos.' : error.message);
        boton.disabled = false;
        boton.textContent = 'Ingresar';
    }
});
