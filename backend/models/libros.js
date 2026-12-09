const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Libro = sequelize.define('Libro', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false
    },
    nombre: {
        type: DataTypes.STRING(150),
        allowNull: false,
        validate: {
            notEmpty: { msg: 'Es necesario el nombre del libro' },
            len: { args: [1, 150], msg: 'El nombre del libro debe tener entre 1 y 150 caracteres' }
        }
    },
    sinopsis: {
        type: DataTypes.STRING(500),
        allowNull: true,
        validate: {
            len: { args: [0, 500], msg: 'La sinopsis debe tener máximo 500 caracteres' }
        }
    },
    autor: {
        type: DataTypes.STRING(100),
        allowNull: false
    },
    fecha_publicacion: {
        type: DataTypes.DATE,
        allowNull: false
    },
    edicion: {
        type: DataTypes.STRING(50),
        allowNull: true
    },
    portada: {
        type: DataTypes.STRING(150),
        allowNull: true
    },
    stock: {
        type: DataTypes.TINYINT.UNSIGNED,
        allowNull: false,
        validate: {
            isInt: { msg: 'La cantidad debe ser un número entero' },
            min: { args: [0], msg: 'La cantidad de libros no puede ser negativa' },
            max: { args: [255], msg: 'La cantidad máxima es de 255 ejemplares' }
        }
    },
    activo: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true
    }
}, {
    tableName: 'libros',
    hooks: {
        beforeSave: (libro) => {
            libro.activo = Number(libro.stock) > 0;
        }
    }
});

module.exports = { Libro };
