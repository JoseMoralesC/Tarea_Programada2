import {GraphQLError} from 'graphql';
import {sql} from '../db.js';
import {poolAutorizado} from '../auth/contexto.js';
import {generarHashClave, validarClave} from '../auth/claves.js';
import {validarTexto, ejecutarSP} from './validacion.js';

export const typeDefs = `#graphql
    enum RolAplicacion { ADMINISTRADOR EMPLEADO CLIENTE }
    type UsuarioSesion {
        idUsuario: Int!
        correo: String!
        nombre: String!
        rol: RolAplicacion!
        idEmpleado: Int
        idAseguradora: Int
    }
    type ResultadoLogin {
        token: String!
        expiraEn: String!
        usuario: UsuarioSesion!
    }
    type Query { sesion: UsuarioSesion }
    type Mutation {
        login(correo: String!, clave: String!): ResultadoLogin!
        cerrarSesion: Boolean!
        cambiarMiClave(claveActual: String!, claveNueva: String!): Boolean!
        registrarCliente(datos: RegistroClienteInput!): Boolean!
    }
    input RegistroClienteInput {
        correo: String!, clave: String!, nombre: String!, cedulaJuridica: String!, telefono: String, correoContacto: String
    }
`;

const roles = {Administrador: 'ADMINISTRADOR', Empleado: 'EMPLEADO', Cliente: 'CLIENTE'};
const credencialesInvalidas = () => new GraphQLError('Credenciales inválidas', {
    extensions: {code: 'UNAUTHENTICATED'},
});

export function crearResolversAutenticacion({obtenerPool, rolLogin, sesiones}) {
    return {
        Query: {sesion: (_, __, contexto) => contexto.identidad},
        Mutation: {
            registrarCliente: async (_, {datos}) => {
                const correo = validarTexto(datos.correo, 'correo', 100).trim();
                const nombre = validarTexto(datos.nombre, 'nombre', 100).trim();
                const cedula = validarTexto(datos.cedulaJuridica, 'cedulaJuridica', 20).trim();
                const telefono = datos.telefono == null ? null : validarTexto(datos.telefono, 'telefono', 15).trim();
                const correoContacto = datos.correoContacto == null ? null : validarTexto(datos.correoContacto, 'correoContacto', 100).trim();
                const hash = await generarHashClave(datos.clave);
                const pool = await obtenerPool('cliente');
                await ejecutarSP(pool.request()
                    .input('Correo', sql.VarChar(100), correo)
                    .input('Hash', sql.VarChar(255), hash)
                    .input('Nombre', sql.NVarChar(100), nombre)
                    .input('CedulaJuridica', sql.VarChar(20), cedula)
                    .input('Telefono', sql.VarChar(15), telefono)
                    .input('CorreoContacto', sql.VarChar(100), correoContacto), 'dbo.RegistrarCliente');
                return true;
            },
            login: async (_, {correo, clave}) => {
                if (!correo.trim() || correo.length > 100 || !clave || clave.length > 256) {
                    throw new GraphQLError('Correo o clave fuera de los límites permitidos', {
                        extensions: {code: 'BAD_USER_INPUT'},
                    });
                }
                const pool = await obtenerPool(rolLogin);
                const resultado = await pool.request()
                    .input('Correo', sql.VarChar(100), correo.trim())
                    .input('Clave', sql.NVarChar(256), clave)
                    .output('Valido', sql.Bit)
                    .execute('dbo.LoginUsuario');
                const fila = resultado.recordset?.[0];
                if (![true, 1].includes(resultado.output?.Valido) || resultado.recordset?.length !== 1
                    || !Number.isInteger(fila?.IdUsuario) || fila.IdUsuario <= 0
                    || !Object.hasOwn(roles, fila?.Rol)) throw credencialesInvalidas();
                // Lista explícita: los hashes nunca salen del backend.
                const usuario = {
                    idUsuario: fila.IdUsuario,
                    correo: fila.Correo,
                    nombre: fila.Nombre,
                    rol: roles[fila.Rol],
                    idEmpleado: fila.IdEmpleado ?? null,
                    idAseguradora: fila.IdAseguradora ?? null,
                };
                return {...sesiones.crear(usuario), usuario};
            },
            cerrarSesion: (_, __, contexto) => {
                if (!contexto.identidad) throw credencialesInvalidas();
                return sesiones.revocar(contexto.token);
            },
            cambiarMiClave: async (_, {claveActual, claveNueva}, contexto) => {
                const pool = await poolAutorizado(contexto, ['ADMINISTRADOR', 'EMPLEADO', 'CLIENTE']);
                validarClave(claveActual);
                const hash = await generarHashClave(claveNueva);
                const resultado = await pool.request()
                    .input('IdUsuario', sql.Int, contexto.identidad.idUsuario)
                    .input('ClaveActual', sql.NVarChar(256), claveActual)
                    .input('NuevoHash', sql.VarChar(255), hash)
                    .output('Cambiada', sql.Bit)
                    .execute('dbo.CambiarClavePropia');
                if (![true, 1].includes(resultado.output?.Cambiada)) {
                    throw new GraphQLError('No se pudo cambiar la clave. Verifica tu clave actual.', {
                        extensions: {code: 'BAD_USER_INPUT'},
                    });
                }
                contexto.revocarSesionesUsuario(contexto.identidad.idUsuario);
                return true;
            },
        },
    };
}
