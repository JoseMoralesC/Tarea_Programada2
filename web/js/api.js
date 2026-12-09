// Cliente GraphQL y manejo de la sesión del navegador
import {CONFIG} from './config.js';

const CLAVE_SESION = 'repuestos.sesion';

export class ErrorApi extends Error {
    constructor(mensaje, codigo) {
        super(mensaje);
        this.codigo = codigo;
    }
}

const mensajesPorCodigo = {
    UNAUTHENTICATED: 'Tu sesión no es válida o venció. Inicia sesión de nuevo.',
    FORBIDDEN: 'No tienes permiso para esta operación.',
    NOT_FOUND: 'El registro no existe.',
    CONFLICT: 'La operación entra en conflicto con datos existentes o relacionados.',
};

export function obtenerSesion() {
    try {
        const sesion = JSON.parse(sessionStorage.getItem(CLAVE_SESION));
        if (!sesion?.token || new Date(sesion.expiraEn) <= new Date()) return null;
        return sesion;
    } catch {
        return null;
    }
}

function guardarSesion(sesion) {
    try { sessionStorage.setItem(CLAVE_SESION, JSON.stringify(sesion)); } catch { /* sin almacenamiento */ }
}

export function borrarSesion() {
    try { sessionStorage.removeItem(CLAVE_SESION); } catch { /* sin almacenamiento */ }
}

/** Ejecuta una operación GraphQL, envía el token si hay sesión activa */
export async function gql(consulta, variables = {}, {conSesion = true, redirigir = true} = {}) {
    const cabeceras = {'Content-Type': 'application/json'};
    const sesion = conSesion ? obtenerSesion() : null;
    if (sesion) cabeceras.Authorization = `Bearer ${sesion.token}`;

    let respuesta;
    try {
        respuesta = await fetch(CONFIG.API_URL, {
            method: 'POST',
            headers: cabeceras,
            body: JSON.stringify({query: consulta, variables}),
        });
    } catch {
        throw new ErrorApi('No se pudo conectar con el servidor de servicios. Verifica que la API esté en ejecución.', 'RED');
    }

    let cuerpo;
    try {
        cuerpo = await respuesta.json();
    } catch {
        throw new ErrorApi(`El servidor respondió con un error (${respuesta.status}).`, 'HTTP');
    }

    if (cuerpo.errors?.length) {
        const error = cuerpo.errors[0];
        const codigo = error.extensions?.code ?? 'ERROR';
        if (codigo === 'UNAUTHENTICATED' && sesion) {
            borrarSesion();
            if (redirigir) redirigirLogin();
        }
        const mensaje = codigo === 'BAD_USER_INPUT' || codigo === 'GRAPHQL_VALIDATION_FAILED' || (codigo === 'CONFLICT' && error.extensions?.mensajeSeguro === true)
            ? error.message
            : mensajesPorCodigo[codigo] ?? error.message;
        throw new ErrorApi(mensaje, codigo);
    }
    return cuerpo.data;
}

export async function iniciarSesion(correo, clave) {
    const datos = await gql(`mutation Login($correo: String!, $clave: String!) {
        login(correo: $correo, clave: $clave) {
            token expiraEn
            usuario { idUsuario correo nombre rol idEmpleado idAseguradora }
        }
    }`, {correo, clave}, {conSesion: false});
    guardarSesion(datos.login);
    return datos.login;
}

export async function cerrarSesion() {
    try {
        if (obtenerSesion()) await gql('mutation { cerrarSesion }');
    } catch { /* la sesión local se borra de todos modos */ }
    borrarSesion();
    location.href = 'index.html';
}

export function paginaSegunRol(rol) {
    return rol === 'CLIENTE' ? 'cliente.html' : 'panel.html';
}

function redirigirLogin() {
    if (!location.pathname.endsWith('login.html')) location.href = 'login.html?vencida=1';
}

/** Exige sesión con alguno de los roles indicados, si no, redirige */
export function requerirSesion(roles) {
    const sesion = obtenerSesion();
    if (!sesion) {
        location.href = 'login.html';
        return null;
    }
    if (!roles.includes(sesion.usuario.rol)) {
        location.href = paginaSegunRol(sesion.usuario.rol);
        return null;
    }
    return sesion;
}
