import test from 'node:test';
import assert from 'node:assert/strict';
import {lineasPendientes, bodegaSugerida} from '../web/js/detalle-venta.js';

test('se proponen solo las cantidades aprobadas que aún no se registraron en la venta', () => {
    const pendientes = lineasPendientes([
        {IdRepuesto: 1, Precio: '120.00', Cantidad: 3, Estado: 'APROBADO'},
        {IdRepuesto: 1, Precio: '120.00', Cantidad: 2, Estado: 'APROBADO'},
        {IdRepuesto: 1, Precio: '130.00', Cantidad: 1, Estado: 'APROBADO'},
        {IdRepuesto: 2, Precio: '50.00', Cantidad: 5, Estado: 'RECHAZADO'},
    ], [
        {IdRepuesto: 1, Precio: '120.00', Cantidad: 2},
        {IdRepuesto: 1, Precio: '130.00', Cantidad: 1},
    ]);
    assert.deepEqual(pendientes, [{IdRepuesto: 1, Precio: '120.00', cantidad: 3}]);
});

test('se propone una bodega cuando la disponibilidad permite elegir sin ambigüedad', () => {
    const stock = [
        {IdBodega: 1, IdRepuesto: 4, Cantidad: 2},
        {IdBodega: 2, IdRepuesto: 4, Cantidad: 8},
        {IdBodega: 3, IdRepuesto: 5, Cantidad: 0},
    ];
    assert.equal(bodegaSugerida(stock, 4, 5).IdBodega, 2);
    assert.equal(bodegaSugerida(stock, 4, 1), null);
    assert.equal(bodegaSugerida(stock, 5, 1), null);
    assert.equal(bodegaSugerida([stock[0]], 4, 5).IdBodega, 1);
});
