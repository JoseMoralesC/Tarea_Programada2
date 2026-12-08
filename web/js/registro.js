import {gql} from './api.js';
import {avisar, pintarEmpresa} from './comun.js';

pintarEmpresa();
const formulario = document.getElementById('registro');
const mensaje = document.getElementById('mensaje');
const campo = id => document.getElementById(id).value;
formulario.addEventListener('submit', async evento => {
    evento.preventDefault();
    if (campo('clave') !== campo('confirmar')) return avisar(mensaje, 'Las contraseñas no coinciden.');
    const datos = {nombre: campo('nombre').trim(), cedulaJuridica: campo('cedula').trim(),
        correo: campo('correo').trim(), clave: campo('clave'),
        telefono: campo('telefono').trim() || null, correoContacto: campo('contacto').trim() || null};
    const boton = formulario.querySelector('button');
    boton.disabled = true;
    try {
        await gql('mutation Registro($datos: RegistroClienteInput!) { registrarCliente(datos: $datos) }', {datos}, {conSesion: false});
        formulario.reset();
        formulario.hidden = true;
        avisar(mensaje, 'Solicitud registrada. Un administrador debe activar la cuenta antes de iniciar sesión.', 'exito');
    } catch (error) {
        avisar(mensaje, error.message);
        boton.disabled = false;
    }
});
