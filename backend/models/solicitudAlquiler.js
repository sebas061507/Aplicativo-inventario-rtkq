const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const SolicitudAlquiler = sequelize.define('SolicitudAlquiler', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false
    },
    clienteId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'usuarios', key: 'id' }
    },
    activo: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true
    },
    estado: {
        type: DataTypes.ENUM('pendiente', 'aceptada', 'rechazada', 'terminada'),
        allowNull: false,
        defaultValue: 'pendiente'
    }
}, {
    tableName: 'solicitudes_alquiler',
    timestamps: true
});

module.exports = SolicitudAlquiler;
