import {borrarSesion, gql, requerirSesion} from './api.js';
import {avisar, pintarEmpresa} from './comun.js';

pintarEmpresa();
const sesion = requerirSesion(['ADMINISTRADOR', 'EMPLEADO', 'CLIENTE']);
const formulario = document.getElementById('formulario');
const mensaje = document.getElementById('mensaje');

if (sesion) formulario.addEventListener('submit', async evento => {
    evento.preventDefault();
    const actual = document.getElementById('actual').value;
    const nueva = document.getElementById('nueva').value;
    if (nueva !== document.getElementById('confirmacion').value) {
        avisar(mensaje, 'Las contraseñas nuevas no coinciden.');
        return;
    }
    const boton = formulario.querySelector('button');
    boton.disabled = true;
    try {
        await gql(`mutation CambiarClave($actual: String!, $nueva: String!) {
            cambiarMiClave(claveActual: $actual, claveNueva: $nueva)
        }`, {actual, nueva});
        borrarSesion();
        formulario.reset();
        formulario.hidden = true;
        avisar(mensaje, 'Contraseña cambiada. Inicia sesión con la nueva contraseña.', 'exito');
        const enlace = document.createElement('a');
        enlace.href = 'login.html';
        enlace.textContent = 'Iniciar sesión';
        mensaje.append(enlace);
    } catch (error) {
        avisar(mensaje, error.message);
        boton.disabled = false;
    }
});
