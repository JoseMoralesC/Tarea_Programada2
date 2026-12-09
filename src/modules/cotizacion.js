import {crearCrudNegocio, campoId, campoFecha, campoEstado} from './crud-negocio.js';
import {sql} from '../db.js';
import {poolAutorizado} from '../auth/contexto.js';
import {ejecutarSP, validarId, entradaInvalida} from './validacion.js';

export const typeDefs = `#graphql
    type Cotizacion { IdCotizacion: Int!, IdCaso: Int!, IdEmpleado: Int!, Fecha: FechaHora!, Estado: EstadoCotizacion!, Total: Dinero! }
    input CotizacionInput { idCaso: Int!, idEmpleado: Int, fecha: FechaHora, estado: EstadoCotizacion! }
    input CotizacionCambios { idCaso: Int, idEmpleado: Int, fecha: FechaHora, estado: EstadoCotizacion }
    extend type Query { cotizaciones(idCotizacion: Int, idCaso: Int): [Cotizacion!]! }
    extend type Mutation {
        responderMiCotizacion(idCotizacion: Int!, aprobar: Boolean!): Boolean!
        agregarCotizacion(datos: CotizacionInput!): Int!
        modificarCotizacion(idCotizacion: Int!, datos: CotizacionCambios!): Boolean!
        borrarCotizacion(idCotizacion: Int!): Boolean!
    }
`;

const crud = crearCrudNegocio({
    nombre: 'Cotizacion', consulta: 'cotizaciones', id: 'IdCotizacion',
    autoria: true,
    campos: {
        idCaso: campoId('IdCaso'), idEmpleado: campoId('IdEmpleado'), fecha: campoFecha('Fecha'),
        estado: campoEstado('Estado', ['Pendiente', 'Aprobada', 'Rechazada']),
    },
    filtros: {idCaso: campoId('IdCaso')},
});

export const resolvers = {
    ...crud,
    Mutation: {
        ...crud.Mutation,
        responderMiCotizacion: async (_, {idCotizacion, aprobar}, contexto) => {
            const pool = await poolAutorizado(contexto, ['CLIENTE']);
            if (typeof aprobar !== 'boolean') throw entradaInvalida('Indique una respuesta válida');
            await ejecutarSP(pool.request()
                .input('IdUsuario', sql.Int, contexto.identidad.idUsuario)
                .input('IdCotizacion', sql.Int, validarId(idCotizacion, 'idCotizacion'))
                .input('Respuesta', sql.VarChar(15), aprobar ? 'Aprobada' : 'Rechazada'),
            'dbo.ResponderMiCotizacion');
            return true;
        },
    },
};

