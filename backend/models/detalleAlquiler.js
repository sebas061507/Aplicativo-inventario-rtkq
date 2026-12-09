/**
 * detalle de alquiler
 */

const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const DetalleAlquiler = sequelize.define('DetalleAlquiler', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false
    },
    alquilerId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'alquileres',
            key: 'id'
        }
    },
    libroId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'libros',
            key: 'id'
        }
    },
    cantidad: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
        validate: {
            min: 1,
            isInt: true
        }
    },
    cantidadDevuelta: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
        validate: {
            min: 0,
            isInt: true
        }
    }
}, {
    tableName: 'detalles_alquiler',
    timestamps: false
});

module.exports = DetalleAlquiler;
