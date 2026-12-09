import {crearCrudNegocio, campoId, campoTexto, campoEstado, campoFecha, campoDinero} from './crud-negocio.js';
import {sql} from '../db.js';
import {poolAutorizado} from '../auth/contexto.js';
import {ejecutarSP, validarId, validarTexto, entradaInvalida} from './validacion.js';

export const typeDefs = `#graphql
    enum TipoAtencionCaso { COTIZACION DISPONIBILIDAD ASESORIA }
    type RepuestoParaCaso { IdRepuesto: Int!, Codigo: String!, Nombre: String! }
    type Caso { IdCaso: Int!, IdAseguradora: Int!, IdModelo: Int!, Placa: String!, Estado: EstadoCaso!, FechaApertura: FechaHora!, Descripcion: String, IdRepuestoSolicitado: Int, TipoAtencion: TipoAtencionCaso, Respuesta: String, FechaRespuesta: FechaHora }
    input CasoInput { idAseguradora: Int!, idModelo: Int!, placa: String!, estado: EstadoCaso!, fechaApertura: FechaHora }
    input CasoCambios { idAseguradora: Int, idModelo: Int, placa: String, estado: EstadoCaso, fechaApertura: FechaHora }
    extend type Query { casos(idCaso: Int, idAseguradora: Int): [Caso!]!, repuestosParaCaso: [RepuestoParaCaso!]! }
    extend type Mutation {
        registrarMiCaso(idModelo: Int!, placa: String!, idRepuesto: Int!, tipoAtencion: TipoAtencionCaso!): Int!
        modificarMiCaso(idCaso: Int!, idModelo: Int!, placa: String!, idRepuesto: Int!, tipoAtencion: TipoAtencionCaso!): Boolean!
        atenderCaso(idCaso: Int!, respuesta: String!, cantidad: Int, precio: Dinero): Boolean!
        agregarCaso(datos: CasoInput!): Int!
        modificarCaso(idCaso: Int!, datos: CasoCambios!): Boolean!
        borrarCaso(idCaso: Int!): Boolean!
    }
`;

const crud = crearCrudNegocio({
    nombre: 'Caso', consulta: 'casos', id: 'IdCaso',
    campos: {
        idAseguradora: campoId('IdAseguradora'), idModelo: campoId('IdModelo'), placa: campoTexto('Placa', 10),
        estado: campoEstado('Estado', ['Abierto', 'En proceso', 'Cerrado', 'Rechazado'], 20), fechaApertura: campoFecha('FechaApertura'),
    },
    filtros: {idAseguradora: campoId('IdAseguradora')},
});

export const resolvers = {
    ...crud,
    TipoAtencionCaso: {COTIZACION: 'Cotizacion', DISPONIBILIDAD: 'Disponibilidad', ASESORIA: 'Asesoria'},
    Query: {
        ...crud.Query,
        repuestosParaCaso: async (_, __, contexto) => {
            const pool = await poolAutorizado(contexto, ['CLIENTE']);
            return (await ejecutarSP(pool.request(), 'dbo.ConsultarRepuestosParaCaso')).recordset;
        },
    },
    Mutation: {
        ...crud.Mutation,
        modificarCaso: async (raiz, args, contexto) => {
            if (['idAseguradora', 'idModelo', 'placa', 'fechaApertura'].some(campo => args.datos[campo] !== undefined))
                throw entradaInvalida('Los datos de la solicitud no se pueden modificar desde el panel del personal.');
            return crud.Mutation.modificarCaso(raiz, args, contexto);
        },
        atenderCaso: async (_, {idCaso, respuesta, cantidad, precio}, contexto) => {
            const pool = await poolAutorizado(contexto, ['ADMINISTRADOR', 'EMPLEADO']);
            await ejecutarSP(pool.request()
                .input('IdUsuario', sql.Int, contexto.identidad.idUsuario)
                .input('IdCaso', sql.Int, validarId(idCaso, 'idCaso'))
                .input('Respuesta', sql.NVarChar(1000), validarTexto(respuesta, 'respuesta', 1000).trim())
                .input('Cantidad', sql.Int, cantidad == null ? null : validarId(cantidad, 'cantidad'))
                .input('Precio', sql.Decimal(10, 2), precio == null ? null : campoDinero('Precio').validar(precio, 'precio')),
            'dbo.AtenderCaso');
            return true;
        },
        registrarMiCaso: async (_, {idModelo, placa, idRepuesto, tipoAtencion}, contexto) => {
            const pool = await poolAutorizado(contexto, ['CLIENTE']);
            const resultado = await ejecutarSP(pool.request()
                .input('IdUsuario', sql.Int, contexto.identidad.idUsuario)
                .input('IdModelo', sql.Int, validarId(idModelo, 'idModelo'))
                .input('Placa', sql.VarChar(10), validarTexto(placa, 'placa', 10).trim())
                .input('IdRepuesto', sql.Int, validarId(idRepuesto, 'idRepuesto'))
                .input('TipoAtencion', sql.VarChar(20), tipoAtencion),
            'dbo.RegistrarMiCaso');
            return resultado.recordset[0].IdCaso;
        },
        modificarMiCaso: async (_, {idCaso, idModelo, placa, idRepuesto, tipoAtencion}, contexto) => {
            const pool = await poolAutorizado(contexto, ['CLIENTE']);
            await ejecutarSP(pool.request()
                .input('IdUsuario', sql.Int, contexto.identidad.idUsuario)
                .input('IdCaso', sql.Int, validarId(idCaso, 'idCaso'))
                .input('IdModelo', sql.Int, validarId(idModelo, 'idModelo'))
                .input('Placa', sql.VarChar(10), validarTexto(placa, 'placa', 10).trim())
                .input('IdRepuesto', sql.Int, validarId(idRepuesto, 'idRepuesto'))
                .input('TipoAtencion', sql.VarChar(20), tipoAtencion), 'dbo.ModificarMiCaso');
            return true;
        },
    },
};

