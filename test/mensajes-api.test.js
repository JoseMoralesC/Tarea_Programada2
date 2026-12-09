import test from 'node:test';
import assert from 'node:assert/strict';
import {gql} from '../web/js/api.js';

test('la interfaz muestra conflictos seguros y oculta mensajes no clasificados', async t => {
    let error = {message: 'Revise la fecha de venta.', extensions: {code: 'CONFLICT', mensajeSeguro: true}};
    t.mock.method(globalThis, 'fetch', async () => ({json: async () => ({errors: [error]})}));
    await assert.rejects(gql('query {}', {}, {conSesion:false}), /Revise la fecha de venta/);
    error = {message: 'Información interna', extensions: {code: 'CONFLICT'}};
    await assert.rejects(gql('query {}', {}, {conSesion:false}), e => !e.message.includes('Información interna') && /conflicto/.test(e.message));
});
