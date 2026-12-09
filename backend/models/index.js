/**
 * relaciones
 */

const { Libro } = require('./libros');

const Usuario = require('./usuario');

const Alquiler = require('./alquiler');
const DetalleAlquiler = require('./detalleAlquiler');
const SolicitudAlquiler = require('./solicitudAlquiler');
const DetalleSolicitudAlquiler = require('./detalleSolicitudAlquiler');
const Roles = require('./roles');

Usuario.belongsTo(Roles, { foreignKey: 'rolId', as: 'rolUsuario' });
Roles.hasMany(Usuario, { foreignKey: 'rolId', as: 'usuarios' });

Usuario.hasMany(Alquiler, { foreignKey: 'clienteId', as: 'alquileres' });
Alquiler.belongsTo(Usuario, { foreignKey: 'clienteId' });

Alquiler.hasMany(DetalleAlquiler, { foreignKey: 'alquilerId', as: 'detalles' });
DetalleAlquiler.belongsTo(Alquiler, { foreignKey: 'alquilerId', as: 'alquiler' });

Libro.hasMany(DetalleAlquiler, { foreignKey: 'libroId', as: 'detallesAlquiler' });
DetalleAlquiler.belongsTo(Libro, { foreignKey: 'libroId', as: 'libro' });

Usuario.hasMany(SolicitudAlquiler, { foreignKey: 'clienteId', as: 'solicitudes' });
SolicitudAlquiler.belongsTo(Usuario, { foreignKey: 'clienteId', as: 'cliente' });

SolicitudAlquiler.hasMany(DetalleSolicitudAlquiler, { foreignKey: 'solicitudId', as: 'detalles' });
DetalleSolicitudAlquiler.belongsTo(SolicitudAlquiler, { foreignKey: 'solicitudId', as: 'solicitud' });

Libro.hasMany(DetalleSolicitudAlquiler, { foreignKey: 'libroId', as: 'detallesSolicitud' });
DetalleSolicitudAlquiler.belongsTo(Libro, { foreignKey: 'libroId', as: 'libro' });

module.exports = {
    Libro,
    Usuario,
    Alquiler,
    DetalleAlquiler,
    SolicitudAlquiler,
    DetalleSolicitudAlquiler,
    Roles
};