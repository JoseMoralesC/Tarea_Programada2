import test from 'node:test';
import assert from 'node:assert/strict';
import {TABLAS_PERSONA2} from '../web/js/tablas-persona2.js';

test('el envío sugiere la dirección del dueño de la venta y conserva una dirección editada', () => {
    const envio = TABLAS_PERSONA2.find(tabla => tabla.clave === 'envios');
    const elegir = envio.campos.find(campo => campo.col === 'IdVenta').alElegir;
    const relaciones = {
        cotizaciones: new Map([[10, {IdCaso: 20}], [11, {IdCaso: 21}]]),
        casos: new Map([[20, {IdAseguradora: 30}], [21, {IdAseguradora: 31}]]),
        aseguradoras: new Map([[30, {Nombre:'Cliente A', DireccionEntrega:'Calle A'}], [31, {Nombre:'Cliente B', DireccionEntrega:'Calle B'}]]),
    };
    const info = {textContent:''};
    const formulario = {dataset:{accion:'agregar'}, elements:{Direccion:{value:''}}, querySelector: () => info};
    elegir({IdVenta:1, IdCotizacion:10}, formulario, relaciones);
    assert.equal(formulario.elements.Direccion.value, 'Calle A');
    assert.match(info.textContent, /Cliente A/);
    elegir({IdVenta:2, IdCotizacion:11}, formulario, relaciones);
    assert.equal(formulario.elements.Direccion.value, 'Calle B');
    formulario.elements.Direccion.value = 'Destino distinto';
    elegir({IdVenta:1, IdCotizacion:10}, formulario, relaciones);
    assert.equal(formulario.elements.Direccion.value, 'Destino distinto');
    assert.match(info.textContent, /confirme/);
    formulario.dataset.accion = 'editar';
    formulario.elements.Direccion.value = 'Dirección guardada';
    elegir({IdCotizacion:11}, formulario, relaciones);
    assert.equal(formulario.elements.Direccion.value, 'Dirección guardada');
});
