require('dotenv').config();

const { sequelize } = require('../config/database');
const { Usuario, Roles } = require('../models');

const usuarioPorDefecto = {
  nombre: process.env.DEFAULT_USER_NAME || 'Bibliotecario principal',
  documentoIdentidad: process.env.DEFAULT_USER_DOCUMENT || '00000000',
  rol: 'bibliotecario',
  email: process.env.DEFAULT_USER_EMAIL || 'bibliotecario@biblioteca.local',
  password: process.env.DEFAULT_USER_PASSWORD || 'Biblioteca2026!',
  telefono: process.env.DEFAULT_USER_PHONE || null,
  activo: true
};

const usuariosPrueba = Array.from({ length: 24 }, (_, index) => {
  const numero = String(index + 1).padStart(2, '0');
  return {
    nombre: `Cliente de prueba ${numero}`,
    documentoIdentidad: `900001${numero}`,
    rol: 'cliente',
    email: `cliente.prueba.${numero}@biblioteca.local`,
    password: 'Biblioteca2026!',
    telefono: `300123${String(index + 1).padStart(4, '0')}`,
    activo: true
  };
});

async function ejecutarSeeder() {
  let transaction;

  try {
    await sequelize.authenticate();
    await sequelize.sync();
    transaction = await sequelize.transaction();

    const roles = new Map();
    for (const rol of ['bibliotecario', 'cliente', 'auxiliar']) {
      const [role] = await Roles.findOrCreate({
        where: { rol },
        defaults: { rol },
        transaction
      });
      roles.set(rol, role.id);
    }

    const usuariosSembrados = [usuarioPorDefecto, ...usuariosPrueba];
    let creados = 0;
    let existentes = 0;

    for (const datosUsuario of usuariosSembrados) {
      const rolId = roles.get(datosUsuario.rol);
      if (!rolId) {
        throw new Error(`No se encontró el rol ${datosUsuario.rol}`);
      }
      const [usuario, creado] = await Usuario.findOrCreate({
        where: { email: datosUsuario.email },
        defaults: { ...datosUsuario, rolId },
        transaction
      });

      if (!creado && !usuario.activo) {
        await usuario.update({ activo: true }, { transaction });
      }
      creado ? creados += 1 : existentes += 1;
    }

    await transaction.commit();
    console.log(`✅ Seeder de usuarios completado: ${creados} creados, ${existentes} ya existían.`);
    console.log(`🔐 Usuarios de prueba: contraseña ${usuariosPrueba[0].password}`);
  } catch (error) {
    if (transaction) await transaction.rollback();
    console.error('❌ Error al crear el usuario por defecto:', error.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

ejecutarSeeder();
