// Configuración del sitio web. la web se comunica solo con la API 

export const CONFIG = Object.freeze({
    // Dirección del servidor GraphQL 
    API_URL: 'http://localhost:4000/',

    // Datos públicos de la empresa que se muestran en la página general
    EMPRESA: {
        nombre: 'AutoPartes',
        lema: 'Repuestos automotrices para aseguradoras',
        telefono: '+506 2550-0000',
        correo: 'contacto@autopartes.test',
        direccion: 'Cartago, Costa Rica',
        horario: 'Lunes a viernes, 8:00 a. m. a 5:00 p. m.',
    },

    // Activar después de instalar 09_registro_y_contacto_cliente.sql en SQL Server.
    REGISTRO_HABILITADO: true,
});
