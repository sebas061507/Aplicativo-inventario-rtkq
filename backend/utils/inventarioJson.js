const fs = require('node:fs/promises');
const path = require('node:path');
const { Libro } = require('../models/libros');

const inventario = path.join(__dirname, '..', 'data', 'inventario.json');

async function sincronizarInventarioJson() {
  const libros = await Libro.findAll({
    order: [['id', 'ASC']]
  });

  await fs.mkdir(path.dirname(inventario), { recursive: true });
  await fs.writeFile(
    inventario,
    `${JSON.stringify(libros, null, 2)}\n`,
    'utf8'
  );
}

module.exports = {
  archivoInventario: inventario,
  sincronizarInventarioJson
};
