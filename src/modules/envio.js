import {crearCrudNegocio, campoId, campoTexto, campoDinero, campoEstado, campoFecha} from './crud-negocio.js';
import {sql} from '../db.js';
import {poolAutorizado} from '../auth/contexto.js';
import {ejecutarSP, validarId, validarTexto} from './validacion.js';

export const typeDefs = `#graphql
    type Envio { IdEnvio: Int!, IdVenta: Int!, Direccion: String!, Costo: Dinero!, Estado: EstadoEnvio!, FechaEntrega: FechaHora }
    input EnvioInput { idVenta: Int!, direccion: String!, costo: Dinero!, estado: EstadoEnvio!, fechaEntrega: FechaHora }
    input EnvioCambios { idVenta: Int, direccion: String, costo: Dinero, estado: EstadoEnvio, fechaEntrega: FechaHora }
    extend type Query { envios(idEnvio: Int, idVenta: Int): [Envio!]! }
    extend type Mutation {
        modificarMiDireccionEnvio(idEnvio: Int!, direccion: String!): Boolean!
        confirmarMiRecepcion(idEnvio: Int!): Boolean!
        agregarEnvio(datos: EnvioInput!): Int!
        modificarEnvio(idEnvio: Int!, datos: EnvioCambios!): Boolean!
        borrarEnvio(idEnvio: Int!): Boolean!
    }
`;

const crud = crearCrudNegocio({
    nombre: 'Envio', consulta: 'envios', id: 'IdEnvio',
    campos: {
        idVenta: campoId('IdVenta'), direccion: campoTexto('Direccion', 200, true), costo: campoDinero('Costo'),
        estado: campoEstado('Estado', ['Pendiente', 'En camino', 'Entregado']), fechaEntrega: campoFecha('FechaEntrega', true),
    },
    filtros: {idVenta: campoId('IdVenta')},
});

export const resolvers = {
    ...crud,
    Mutation: {
        ...crud.Mutation,
        confirmarMiRecepcion: async (_, {idEnvio}, contexto) => {
            const pool = await poolAutorizado(contexto, ['CLIENTE']);
            await ejecutarSP(pool.request()
                .input('IdUsuario', sql.Int, contexto.identidad.idUsuario)
                .input('IdEnvio', sql.Int, validarId(idEnvio, 'idEnvio')), 'dbo.ConfirmarMiRecepcion');
            return true;
        },
        modificarMiDireccionEnvio: async (_, {idEnvio, direccion}, contexto) => {
            const pool = await poolAutorizado(contexto, ['CLIENTE']);
            await ejecutarSP(pool.request()
                .input('IdUsuario', sql.Int, contexto.identidad.idUsuario)
                .input('IdEnvio', sql.Int, validarId(idEnvio, 'idEnvio'))
                .input('Direccion', sql.NVarChar(200), validarTexto(direccion, 'direccion', 200).trim()), 'dbo.ModificarMiDireccionEnvio');
            return true;
        },
    },
};

