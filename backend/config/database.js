const { Sequelize } = require('sequelize');
const migrateLegacyPluralTables = require('../migrations/migrateLegacyPluralTables');

require('dotenv').config();

const isTestEnv = process.env.NODE_ENV === 'test';

const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    host: isTestEnv ? undefined : process.env.DB_HOST,
    port: isTestEnv ? undefined : process.env.DB_PORT,
    dialect: isTestEnv ? 'sqlite' : 'mysql',
    storage: isTestEnv ? ':memory:' : undefined,

    pool: {
      max: 5,
      min: 0,
      acquire: 30000,
      idle: 10000
    },

    logging: process.env.NODE_ENV === 'development' ? console.log : false,

    ...(isTestEnv ? {} : { timezone: '-05:00' }),

    define: {
      timestamps: true,

      underscored: false,
      freezeTableName: true
    }
  }
);

const testConnection = async () => {
  try {
    await sequelize.authenticate();
    if (!isTestEnv) {
      console.log('✅ Conexión a MySQL establecida correctamente.');
    }
    return true;
  } catch (error) {
    console.error('❌ Error al conectar con MySQL:', error.message);
    console.error('📋 Verifica que XAMPP esté corriendo y las credenciales en .env sean correctas');
    return false;
  }
};

const migrateLegacyAlquilerDetails = async (queryInterface) => {
  const tables = await queryInterface.showAllTables();
  const tableNames = new Set(tables.map((table) => (
    String(typeof table === 'string' ? table : Object.values(table)[0]).toLowerCase()
  )));
  if (!tableNames.has('alquileres')) return;

  if (!tableNames.has('detalles_alquiler')) {
    await sequelize.models.DetalleAlquiler.sync();
  }

  const [alquilerColumns, detalleColumns] = await Promise.all([
    queryInterface.describeTable('alquileres'),
    queryInterface.describeTable('detalles_alquiler')
  ]);
  if (alquilerColumns.libroId && !alquilerColumns.cantidad) {
    throw new Error('No se puede migrar Alquiler.libroId sin la columna Alquiler.cantidad');
  }
  if (alquilerColumns.libroId && alquilerColumns.cantidad) {
    if (!detalleColumns.alquilerId || !detalleColumns.libroId || !detalleColumns.cantidad) {
      throw new Error('La tabla detalles_alquiler no tiene las columnas necesarias para migrar los alquileres');
    }

    if (!detalleColumns.cantidadDevuelta) {
      await queryInterface.addColumn('detalles_alquiler', 'cantidadDevuelta', {
        type: 'INT',
        allowNull: false,
        defaultValue: 0
      });
    }

    const cantidadDevuelta = alquilerColumns.cantidadDevuelta
      ? 'COALESCE(alquiler.`cantidadDevuelta`, 0)'
      : '0';
    await queryInterface.sequelize.query(`
      INSERT INTO \`detalles_alquiler\`
        (\`alquilerId\`, \`libroId\`, \`cantidad\`, \`cantidadDevuelta\`)
      SELECT alquiler.\`id\`, alquiler.\`libroId\`, alquiler.\`cantidad\`, ${cantidadDevuelta}
      FROM \`alquileres\` AS alquiler
      WHERE alquiler.\`libroId\` IS NOT NULL
        AND alquiler.\`cantidad\` IS NOT NULL
        AND NOT EXISTS (
          SELECT 1
          FROM \`detalles_alquiler\` AS detalle
          WHERE detalle.\`alquilerId\` = alquiler.\`id\`
        )
    `);
  }

  if (alquilerColumns.libroId) {
    const [foreignKeys] = await queryInterface.sequelize.query(`
      SELECT CONSTRAINT_NAME AS constraintName
      FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'alquileres'
        AND COLUMN_NAME = 'libroId'
        AND REFERENCED_TABLE_NAME IS NOT NULL
    `);
    for (const { constraintName } of foreignKeys) {
      const quotedConstraint = `\`${String(constraintName).replace(/`/g, '``')}\``;
      await queryInterface.sequelize.query(
        `ALTER TABLE \`alquileres\` DROP FOREIGN KEY ${quotedConstraint}`
      );
    }
  }

  for (const column of ['libroId', 'cantidad', 'cantidadDevuelta']) {
    if (alquilerColumns[column]) {
      await queryInterface.removeColumn('alquileres', column);
    }
  }
};

const migrateLegacySolicitudDetails = async (queryInterface) => {
  const tables = await queryInterface.showAllTables();
  const tableNames = new Set(tables.map((table) => (
    String(typeof table === 'string' ? table : Object.values(table)[0]).toLowerCase()
  )));
  if (!tableNames.has('solicitudes_alquiler')) return;

  if (!tableNames.has('detalles_solicitud_alquiler')) {
    await sequelize.models.DetalleSolicitudAlquiler.sync();
  }

  const [solicitudColumns, detalleColumns] = await Promise.all([
    queryInterface.describeTable('solicitudes_alquiler'),
    queryInterface.describeTable('detalles_solicitud_alquiler')
  ]);
  if (solicitudColumns.libroId && !solicitudColumns.cantidad) {
    throw new Error('No se puede migrar SolicitudAlquiler.libroId sin la columna SolicitudAlquiler.cantidad');
  }
  if (solicitudColumns.libroId && solicitudColumns.cantidad) {
    if (!detalleColumns.solicitudId || !detalleColumns.libroId || !detalleColumns.cantidad) {
      throw new Error('La tabla detalles_solicitud_alquiler no tiene las columnas necesarias para migrar las solicitudes');
    }

    await queryInterface.sequelize.query(`
      INSERT INTO \`detalles_solicitud_alquiler\`
        (\`solicitudId\`, \`libroId\`, \`cantidad\`)
      SELECT solicitud.\`id\`, solicitud.\`libroId\`, solicitud.\`cantidad\`
      FROM \`solicitudes_alquiler\` AS solicitud
      WHERE solicitud.\`libroId\` IS NOT NULL
        AND solicitud.\`cantidad\` IS NOT NULL
        AND NOT EXISTS (
          SELECT 1
          FROM \`detalles_solicitud_alquiler\` AS detalle
          WHERE detalle.\`solicitudId\` = solicitud.\`id\`
        )
    `);

    const [foreignKeys] = await queryInterface.sequelize.query(`
      SELECT CONSTRAINT_NAME AS constraintName
      FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'solicitudes_alquiler'
        AND COLUMN_NAME = 'libroId'
        AND REFERENCED_TABLE_NAME IS NOT NULL
    `);
    for (const { constraintName } of foreignKeys) {
      const quotedConstraint = `\`${String(constraintName).replace(/`/g, '``')}\``;
      await queryInterface.sequelize.query(
        `ALTER TABLE \`solicitudes_alquiler\` DROP FOREIGN KEY ${quotedConstraint}`
      );
    }
  }

  for (const column of ['libroId', 'cantidad']) {
    if (solicitudColumns[column]) {
      await queryInterface.removeColumn('solicitudes_alquiler', column);
    }
  }
};

const repairSolicitudDetailsForeignKey = async (queryInterface) => {
  const [constraints] = await queryInterface.sequelize.query(`
    SELECT keyUsage.CONSTRAINT_NAME AS constraintName,
           keyUsage.REFERENCED_TABLE_NAME AS referencedTable,
           referentialConstraints.DELETE_RULE AS deleteRule
    FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE AS keyUsage
    INNER JOIN INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS AS referentialConstraints
      ON referentialConstraints.CONSTRAINT_SCHEMA = keyUsage.CONSTRAINT_SCHEMA
      AND referentialConstraints.CONSTRAINT_NAME = keyUsage.CONSTRAINT_NAME
      AND referentialConstraints.TABLE_NAME = keyUsage.TABLE_NAME
    WHERE keyUsage.TABLE_SCHEMA = DATABASE()
      AND keyUsage.TABLE_NAME = 'detalles_solicitud_alquiler'
      AND keyUsage.COLUMN_NAME = 'solicitudId'
      AND keyUsage.REFERENCED_TABLE_NAME IS NOT NULL
  `);

  let hasCorrectConstraint = false;
  for (const constraint of constraints) {
    if (constraint.referencedTable === 'solicitudes_alquiler'
      && constraint.deleteRule === 'CASCADE') {
      hasCorrectConstraint = true;
      continue;
    }

    const quotedConstraint = `\`${String(constraint.constraintName).replace(/`/g, '``')}\``;
    await queryInterface.sequelize.query(
      `ALTER TABLE \`detalles_solicitud_alquiler\` DROP FOREIGN KEY ${quotedConstraint}`
    );
  }

  if (hasCorrectConstraint) return;

  const [orphanRows] = await queryInterface.sequelize.query(`
    SELECT COUNT(*) AS count
    FROM \`detalles_solicitud_alquiler\` AS detalle
    LEFT JOIN \`solicitudes_alquiler\` AS solicitud
      ON solicitud.\`id\` = detalle.\`solicitudId\`
    WHERE solicitud.\`id\` IS NULL
  `);
  if (Number(orphanRows[0].count) > 0) {
    throw new Error('Hay detalles de solicitud sin una solicitud asociada; no se puede reparar la clave foránea');
  }

  await queryInterface.addConstraint('detalles_solicitud_alquiler', {
    fields: ['solicitudId'],
    type: 'foreign key',
    name: 'fk_detalles_solicitud_alquiler_solicitud',
    references: { table: 'solicitudes_alquiler', field: 'id' },
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });
};

const repairAlquilerDetailsBookForeignKey = async (queryInterface) => {
  const [constraints] = await queryInterface.sequelize.query(`
    SELECT keyUsage.CONSTRAINT_NAME AS constraintName,
           keyUsage.REFERENCED_TABLE_NAME AS referencedTable,
           referentialConstraints.DELETE_RULE AS deleteRule
    FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE AS keyUsage
    INNER JOIN INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS AS referentialConstraints
      ON referentialConstraints.CONSTRAINT_SCHEMA = keyUsage.CONSTRAINT_SCHEMA
      AND referentialConstraints.CONSTRAINT_NAME = keyUsage.CONSTRAINT_NAME
      AND referentialConstraints.TABLE_NAME = keyUsage.TABLE_NAME
    WHERE keyUsage.TABLE_SCHEMA = DATABASE()
      AND keyUsage.TABLE_NAME = 'detalles_alquiler'
      AND keyUsage.COLUMN_NAME = 'libroId'
      AND keyUsage.REFERENCED_TABLE_NAME IS NOT NULL
  `);

  let hasCorrectConstraint = false;
  for (const constraint of constraints) {
    if (constraint.referencedTable === 'libros'
      && constraint.deleteRule === 'CASCADE') {
      hasCorrectConstraint = true;
      continue;
    }

    const quotedConstraint = `\`${String(constraint.constraintName).replace(/`/g, '``')}\``;
    await queryInterface.sequelize.query(
      `ALTER TABLE \`detalles_alquiler\` DROP FOREIGN KEY ${quotedConstraint}`
    );
  }

  if (hasCorrectConstraint) return;

  const [orphanRows] = await queryInterface.sequelize.query(`
    SELECT COUNT(*) AS count
    FROM \`detalles_alquiler\` AS detalle
    LEFT JOIN \`libros\` AS libro ON libro.\`id\` = detalle.\`libroId\`
    WHERE libro.\`id\` IS NULL
  `);
  if (Number(orphanRows[0].count) > 0) {
    throw new Error('Hay detalles de alquiler sin un libro asociado; no se puede reparar la clave foránea');
  }

  await queryInterface.addConstraint('detalles_alquiler', {
    fields: ['libroId'],
    type: 'foreign key',
    name: 'fk_detalles_alquiler_libro',
    references: { table: 'libros', field: 'id' },
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });
};

const syncDatabase = async (force = false, alter = false) => {
  try {
    if (!isTestEnv && !force) {
      const migrated = await migrateLegacyPluralTables(sequelize);
      if (migrated) {
        console.log('🔄 Datos heredados migrados a las tablas plurales.');
      }
      await migrateLegacySolicitudDetails(sequelize.getQueryInterface());
      await migrateLegacyAlquilerDetails(sequelize.getQueryInterface());
    }

    await sequelize.sync({ force, alter });

    const queryInterface = sequelize.getQueryInterface();
    const roleColumns = await queryInterface.describeTable('roles');
    if (!roleColumns.activo) {
      await queryInterface.addColumn('roles', 'activo', {
        type: 'TINYINT(1)',
        allowNull: false,
        defaultValue: 1
      });
    }
    const libroColumns = await queryInterface.describeTable('Libro');
    if (libroColumns.cantidad && !libroColumns.stock) {
      await queryInterface.renameColumn('Libro', 'cantidad', 'stock');
      console.log('🔄 Columna Libro.cantidad renombrada a Libro.stock.');
    }

    if (!isTestEnv) {
      await repairSolicitudDetailsForeignKey(queryInterface);
      await repairAlquilerDetailsBookForeignKey(queryInterface);
      await queryInterface.sequelize.query(
        "ALTER TABLE `solicitudes_alquiler` MODIFY `estado` ENUM('pendiente', 'aceptada', 'rechazada', 'terminada') NOT NULL DEFAULT 'pendiente'"
      );
      await queryInterface.sequelize.query(`
        UPDATE \`solicitudes_alquiler\` AS solicitud
        SET estado = 'terminada'
        WHERE solicitud.estado = 'aceptada'
          AND solicitud.activo = 0
          AND EXISTS (
            SELECT 1
            FROM alquileres AS alquiler
            WHERE alquiler.clienteId = solicitud.clienteId
              AND (
                (
                  (SELECT COUNT(*) FROM detalles_solicitud_alquiler AS detalleSolicitud
                   WHERE detalleSolicitud.solicitudId = solicitud.id) > 0
                  AND (SELECT COUNT(*) FROM detalles_alquiler AS detalleAlquiler
                       WHERE detalleAlquiler.alquilerId = alquiler.id)
                    = (SELECT COUNT(*) FROM detalles_solicitud_alquiler AS detalleSolicitud
                       WHERE detalleSolicitud.solicitudId = solicitud.id)
                  AND NOT EXISTS (
                    SELECT 1
                    FROM detalles_solicitud_alquiler AS detalleSolicitud
                    LEFT JOIN detalles_alquiler AS detalleAlquiler
                      ON detalleAlquiler.alquilerId = alquiler.id
                     AND detalleAlquiler.libroId = detalleSolicitud.libroId
                     AND detalleAlquiler.cantidad = detalleSolicitud.cantidad
                    WHERE detalleSolicitud.solicitudId = solicitud.id
                      AND detalleAlquiler.id IS NULL
                  )
                )
              )
          )
      `);
    }

    const detalleColumns = await queryInterface.describeTable('detalles_alquiler');
    if (!detalleColumns.cantidadDevuelta) {
      await queryInterface.addColumn('detalles_alquiler', 'cantidadDevuelta', {
        type: 'INT',
        allowNull: false,
        defaultValue: 0
      });
    }
    await queryInterface.sequelize.query(
      'UPDATE `Libro` SET `activo` = 0 WHERE `stock` = 0 AND `activo` <> 0'
    );
    await queryInterface.sequelize.query(
      'UPDATE `alquileres` SET `fechaDevolución` = NULL WHERE `estado` <> \'devuelto\''
    );

    if (!isTestEnv) {
      if (force) {
        console.log('🔄 Base de datos sincronizada (todas las tablas recreadas).');
      } else if (alter) {
        console.log('🔄 Base de datos sincronizada (tablas alteradas según modelos).');
      } else {
        console.log('✅ Base de datos sincronizada correctamente.');
      }
    }
    
    return true;
  } catch (error) {
    console.error('❌ Error al sincronizar la base de datos:', error.message);
    return false;
  }
};

module.exports = {
  sequelize,
  testConnection,
  syncDatabase
};