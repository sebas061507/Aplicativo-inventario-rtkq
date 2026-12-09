const { sequelize } = require('../config/database');
const { Libro } = require('../models/libros');
const { sincronizarInventarioJson } = require('../utils/inventarioJson');

const librosIniciales = [
  {
    nombre: 'Cien años de soledad',
    autor: 'Gabriel García Márquez',
    sinopsis: 'Historia de la familia Buendía en el pueblo ficticio de Macondo.',
    fecha_publicacion: '1967-06-05',
    edicion: 'Primera edición',
    stock: 8,
    activo: true
  },
  {
    nombre: 'Don Quijote de la Mancha',
    autor: 'Miguel de Cervantes',
    sinopsis: 'Aventuras de un hidalgo que decide convertirse en caballero andante.',
    fecha_publicacion: '1605-01-16',
    edicion: 'Edición clásica',
    stock: 5,
    activo: true
  },
  {
    nombre: 'El principito',
    autor: 'Antoine de Saint-Exupéry',
    sinopsis: 'Un piloto conoce a un pequeño príncipe llegado de otro asteroide.',
    fecha_publicacion: '1943-04-06',
    edicion: 'Edición ilustrada',
    stock: 12,
    activo: true
  },
  {
    nombre: 'La sombra del viento',
    autor: 'Carlos Ruiz Zafón',
    sinopsis: 'Un joven descubre un libro misterioso en la Barcelona de la posguerra.',
    fecha_publicacion: '2001-04-17',
    edicion: 'Edición de bolsillo',
    stock: 6,
    activo: true
  }
];

const librosPrueba = Array.from({ length: 46 }, (_, index) => {
  const numero = String(index + 1).padStart(2, '0');
  return {
    nombre: `Libro de prueba ${numero}`,
    autor: `Autor de prueba ${numero}`,
    sinopsis: `Registro de prueba generado para el inventario ${numero}.`,
    fecha_publicacion: `20${String((index % 24) + 1).padStart(2, '0')}-01-01`,
    edicion: 'Edición de prueba',
    stock: (index % 10) + 1,
    activo: true
  };
});

const librosSembrados = [...librosIniciales, ...librosPrueba];

async function ejecutarSeeder() {
  let transaction;

  try {
    await sequelize.authenticate();
    await sequelize.sync();
    transaction = await sequelize.transaction();

    let creados = 0;
    let existentes = 0;

    for (const datosLibro of librosSembrados) {
      const [libro, creado] = await Libro.findOrCreate({
        where: {
          nombre: datosLibro.nombre,
          autor: datosLibro.autor
        },
        defaults: datosLibro,
        transaction
      });

      if (creado) {
        creados += 1;
      } else {
        if (!libro.activo || libro.stock === 0) {
          await libro.update({
            activo: true,
            stock: libro.stock > 0 ? libro.stock : datosLibro.stock
          }, { transaction });
        }
        existentes += 1;
        console.log(`↪️ Ya existe: "${libro.nombre}"`);
      }
    }

    await transaction.commit();
    await sincronizarInventarioJson();
    console.log(`✅ Seeder completado: ${creados} libros creados, ${existentes} ya existían.`);
  } catch (error) {
    if (transaction) await transaction.rollback();
    console.error('❌ Error al ejecutar el seeder:', error.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

ejecutarSeeder();
