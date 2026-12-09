const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Roles = sequelize.define('Roles', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    rol: {
        type: DataTypes.STRING(30),
        allowNull: false,
        unique: true,
    },
    activo: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true
    },
}, {
    tableName: 'roles',
    timestamps: false
});

module.exports = Roles;