const mysql = require('mysql2/promise');

require('dotenv').config();

const createDatabase = async () => {
  let connection;
  
  try {
    console.log('🔧 Iniciando creación de base de datos...\n');
    
    console.log('📡 Conectando a MySQL...');
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || ''
    });
    
    console.log('✅ Conexión a MySQL establecida\n');
    
    const dbName = process.env.DB_NAME || 'inventario_db';
    console.log(`📦 Creando base de datos: ${dbName}...`);
    
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    
    console.log(`✅ Base de datos '${dbName}' creada/verificada exitosamente\n`);
    
    await connection.end();
    
    console.log('🎉 ¡Proceso completado! Ahora puedes iniciar el servidor con: npm run dev\n');
    
  } catch (error) {
    console.error('❌ Error al crear la base de datos:', error.message);
    console.error('\n📋 Verifica que:');
    console.error('   1. XAMPP esté corriendo');
    console.error('   2. MySQL esté iniciado en XAMPP');
    console.error('   3. Las credenciales en .env sean correctas\n');
    
    if (connection) {
      await connection.end();
    }
    
    process.exit(1);
  }
};

createDatabase();