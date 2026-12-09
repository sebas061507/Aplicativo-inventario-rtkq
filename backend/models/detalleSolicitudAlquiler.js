const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const DetalleSolicitudAlquiler = sequelize.define('DetalleSolicitudAlquiler', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false
    },
    solicitudId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'solicitudes_alquiler', key: 'id' },
        onDelete: 'CASCADE'
    },
    libroId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'libros', key: 'id' }
    },
    cantidad: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: {
            min: 1,
            isInt: true
        }
    }
}, {
    tableName: 'detalles_solicitud_alquiler',
    timestamps: false
});

module.exports = DetalleSolicitudAlquiler;
