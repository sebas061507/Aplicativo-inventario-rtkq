const ROLE_NAMES = ['bibliotecario', 'cliente', 'auxiliar'];

async function getTableNames(sequelize) {
    const [rows] = await sequelize.query('SHOW TABLES');
    return new Set(rows.map((row) => String(Object.values(row)[0]).toLowerCase()));
}

async function migrateLegacyPluralTables(sequelize) {
    const tables = await getTableNames(sequelize);
    if (!tables.has('libro') || !tables.has('usuario')) {
        return false;
    }

    const {
        Roles,
        Libro,
        Usuario,
        SolicitudAlquiler,
        DetalleSolicitudAlquiler
    } = sequelize.models;

    await Roles.sync();
    await Libro.sync();
    await Usuario.sync();
    await SolicitudAlquiler.sync();
    await DetalleSolicitudAlquiler.sync();

    await sequelize.query(
        `INSERT INTO \`roles\` (\`rol\`) VALUES ${ROLE_NAMES.map(() => '(?)').join(', ')}
         ON DUPLICATE KEY UPDATE \`rol\` = VALUES(\`rol\`)`,
        { replacements: ROLE_NAMES }
    );

    const userColumns = await sequelize.getQueryInterface().describeTable('usuarios');
    if (userColumns.rol) {
        await sequelize.query(`
            UPDATE \`usuarios\` AS user
            INNER JOIN \`roles\` AS role
                ON CAST(user.\`rol\` AS CHAR) = role.\`rol\` OR user.\`rol\` = role.\`id\`
            SET user.\`rolId\` = role.\`id\`
            WHERE user.\`rolId\` IS NULL
        `);

        const [unmappedUsers] = await sequelize.query(`
            SELECT COUNT(*) AS count
            FROM \`usuarios\`
            WHERE \`rolId\` IS NULL
        `);
        if (Number(unmappedUsers[0].count) > 0) {
            throw new Error('Hay usuarios existentes sin un rol válido en rolId');
        }

        const [roleConstraints] = await sequelize.query(`
            SELECT DISTINCT CONSTRAINT_NAME AS constraintName
            FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
            WHERE TABLE_SCHEMA = DATABASE()
              AND TABLE_NAME = 'usuarios'
              AND COLUMN_NAME = 'rol'
              AND REFERENCED_TABLE_NAME IS NOT NULL
        `);
        for (const { constraintName } of roleConstraints) {
            const quotedConstraint = `\`${String(constraintName).replace(/`/g, '``')}\``;
            await sequelize.query(`ALTER TABLE \`usuarios\` DROP FOREIGN KEY ${quotedConstraint}`);
        }
        await sequelize.query('ALTER TABLE `usuarios` DROP COLUMN `rol`');
    }

    const migratedUserColumns = await sequelize.getQueryInterface().describeTable('usuarios');
    const [usersWithoutRole] = await sequelize.query(`
        SELECT COUNT(*) AS count
        FROM \`usuarios\` AS user
        LEFT JOIN \`roles\` AS role ON role.\`id\` = user.\`rolId\`
        WHERE user.\`rolId\` IS NULL OR role.\`id\` IS NULL
    `);
    if (Number(usersWithoutRole[0].count) > 0) {
        throw new Error('Hay usuarios sin un rol válido en rolId');
    }
    if (migratedUserColumns.rolId.allowNull) {
        await sequelize.query('ALTER TABLE `usuarios` MODIFY COLUMN `rolId` INTEGER NOT NULL');
    }

    const transaction = await sequelize.transaction();
    try {
        await sequelize.query(`
            INSERT INTO \`libros\`
                (\`id\`, \`nombre\`, \`sinopsis\`, \`autor\`, \`fecha_publicacion\`,
                 \`edicion\`, \`portada\`, \`stock\`, \`activo\`, \`createdAt\`, \`updatedAt\`)
            SELECT source.\`id\`, source.\`nombre\`, source.\`sinopsis\`, source.\`autor\`,
                   source.\`fecha_publicacion\`, source.\`edicion\`, source.\`portada\`,
                   source.\`stock\`, source.\`activo\`, source.\`createdAt\`, source.\`updatedAt\`
            FROM \`libro\` AS source
            WHERE NOT EXISTS (
                SELECT 1 FROM \`libros\` AS target WHERE target.\`id\` = source.\`id\`
            )
        `, { transaction });

        await sequelize.query(`
            INSERT INTO \`usuarios\`
                (\`id\`, \`nombre\`, \`documentoIdentidad\`, \`email\`, \`password\`,
                 \`telefono\`, \`activo\`, \`createdAt\`, \`updatedAt\`, \`rolId\`)
            SELECT source.\`id\`, source.\`nombre\`, source.\`documentoIdentidad\`,
                   source.\`email\`, source.\`password\`, source.\`telefono\`,
                   source.\`activo\`, source.\`createdAt\`, source.\`updatedAt\`, role.\`id\`
            FROM \`usuario\` AS source
            INNER JOIN \`roles\` AS role ON role.\`rol\` = source.\`rol\`
            WHERE NOT EXISTS (
                SELECT 1 FROM \`usuarios\` AS target WHERE target.\`id\` = source.\`id\`
            )
        `, { transaction });

        if (tables.has('solicitudalquiler')) {
            const legacyRequestColumns = await sequelize.getQueryInterface().describeTable('solicitudAlquiler');
            await sequelize.query(`
                INSERT INTO \`solicitudes_alquiler\`
                    (\`id\`, \`clienteId\`, \`activo\`, \`estado\`,
                     \`createdAt\`, \`updatedAt\`)
                SELECT source.\`id\`, source.\`clienteId\`, source.\`activo\`, source.\`estado\`,
                       source.\`createdAt\`, source.\`updatedAt\`
                FROM \`solicitudalquiler\` AS source
                WHERE NOT EXISTS (
                    SELECT 1 FROM \`solicitudes_alquiler\` AS target
                    WHERE target.\`id\` = source.\`id\`
                )
            `, { transaction });

            if (legacyRequestColumns.libroId && legacyRequestColumns.cantidad) {
                await sequelize.query(`
                    INSERT INTO \`detalles_solicitud_alquiler\`
                        (\`solicitudId\`, \`libroId\`, \`cantidad\`)
                    SELECT source.\`id\`, source.\`libroId\`, source.\`cantidad\`
                    FROM \`solicitudAlquiler\` AS source
                    WHERE source.\`libroId\` IS NOT NULL
                      AND source.\`cantidad\` IS NOT NULL
                      AND NOT EXISTS (
                          SELECT 1 FROM \`detalles_solicitud_alquiler\` AS detail
                          WHERE detail.\`solicitudId\` = source.\`id\`
                      )
                `, { transaction });
            }
        }

        const [missingRoles] = await sequelize.query(`
            SELECT COUNT(*) AS count
            FROM \`usuario\` AS source
            LEFT JOIN \`roles\` AS role ON role.\`rol\` = source.\`rol\`
            WHERE role.\`id\` IS NULL
        `, { transaction });
        if (Number(missingRoles[0].count) > 0) {
            throw new Error('Hay usuarios con roles que no se pueden migrar');
        }

        const [missingBooks] = await sequelize.query(`
            SELECT COUNT(*) AS count
            FROM \`libro\` AS source
            LEFT JOIN \`libros\` AS target ON target.\`id\` = source.\`id\`
            WHERE target.\`id\` IS NULL
        `, { transaction });
        if (Number(missingBooks[0].count) > 0) {
            throw new Error('No se migraron todos los libros');
        }

        const [missingUsers] = await sequelize.query(`
            SELECT COUNT(*) AS count
            FROM \`usuario\` AS source
            LEFT JOIN \`usuarios\` AS target ON target.\`id\` = source.\`id\`
            WHERE target.\`id\` IS NULL
        `, { transaction });
        if (Number(missingUsers[0].count) > 0) {
            throw new Error('No se migraron todos los usuarios');
        }

        if (tables.has('solicitudalquiler')) {
            const [missingRequests] = await sequelize.query(`
                SELECT COUNT(*) AS count
                FROM \`solicitudalquiler\` AS source
                LEFT JOIN \`solicitudes_alquiler\` AS target ON target.\`id\` = source.\`id\`
                WHERE target.\`id\` IS NULL
            `, { transaction });
            if (Number(missingRequests[0].count) > 0) {
                throw new Error('No se migraron todas las solicitudes');
            }
        }

        const invalidReferenceQueries = [];
        if (tables.has('alquileres')) {
            invalidReferenceQueries.push(
                `(SELECT COUNT(*) FROM \`alquileres\` AS child
                 LEFT JOIN \`usuarios\` AS user ON user.\`id\` = child.\`clienteId\`
                 WHERE user.\`id\` IS NULL)`
            );
        }
        if (tables.has('detalles_alquiler')) {
            invalidReferenceQueries.push(
                `(SELECT COUNT(*) FROM \`detalles_alquiler\` AS child
                 LEFT JOIN \`libros\` AS book ON book.\`id\` = child.\`libroId\`
                 WHERE book.\`id\` IS NULL)`
            );
        }
        if (tables.has('detalles_solicitud_alquiler')) {
            invalidReferenceQueries.push(
                `(SELECT COUNT(*) FROM \`detalles_solicitud_alquiler\` AS child
                 LEFT JOIN \`solicitudes_alquiler\` AS request ON request.\`id\` = child.\`solicitudId\`
                 WHERE request.\`id\` IS NULL)`,
                `(SELECT COUNT(*) FROM \`detalles_solicitud_alquiler\` AS child
                 LEFT JOIN \`libros\` AS book ON book.\`id\` = child.\`libroId\`
                 WHERE book.\`id\` IS NULL)`
            );
        }
        if (invalidReferenceQueries.length > 0) {
            const [invalidReferences] = await sequelize.query(
                `SELECT ${invalidReferenceQueries.join(' + ')} AS count`,
                { transaction }
            );
            if (Number(invalidReferences[0].count) > 0) {
                throw new Error('Hay alquileres o detalles con referencias que no se pueden migrar');
            }
        }

        await transaction.commit();
        return true;
    } catch (error) {
        await transaction.rollback();
        throw error;
    }
}

module.exports = migrateLegacyPluralTables;
