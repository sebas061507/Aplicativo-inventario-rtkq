const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Usuario = sequelize.define('Usuario', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    nombre: {
        type: DataTypes.STRING(100),
        allowNull: false,
        validate: {
            notEmpty: { msg: 'El nombre es obligatorio' }
        }
    },
    documentoIdentidad: {
        type: DataTypes.CHAR(15),
        allowNull: false,
        unique: true,
        validate: {
            notEmpty: { msg: 'El documento de identidad es obligatorio' }
        }
    },
    rolId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'roles', key: 'id' },
        validate: {
            isInt: { msg: 'El rol debe ser un número entero' }
        }
    },
    email: {
        type: DataTypes.STRING(100),
        allowNull: false,
        unique: true,
        validate: { isEmail: { msg: 'El correo electrónico no es válido' } }
    },
    password: {
        type: DataTypes.STRING(100),
        allowNull: false
    },
    telefono: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    activo: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true
    }
}, {
    tableName: 'usuarios'
});

module.exports = Usuario;
