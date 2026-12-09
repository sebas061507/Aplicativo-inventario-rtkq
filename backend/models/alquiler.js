const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Alquiler = sequelize.define('Alquiler', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
    fechaAlquiler: { type: DataTypes.DATE, allowNull: false },
    fechaDevolucion: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: null,
        field: 'fechaDevolución'
    },
    fechaEsperadaDevolucion: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'fechaEsperadaDevolución'
    },
    clienteId: { type: DataTypes.INTEGER, allowNull: false, references: { model: 'usuarios', key: 'id' } },
    activo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    estado: {
        type: DataTypes.ENUM('alquilado', 'devuelto', 'atrasado', 'devuelto parcialmente'),
        allowNull: false,
        defaultValue: 'alquilado'
    }
}, {
    tableName: 'alquileres',
    timestamps: false
});

module.exports = Alquiler;
