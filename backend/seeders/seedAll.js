const { spawnSync } = require('node:child_process');

for (const seeder of ['datosSeeders.js', 'usuarioSeeder.js']) {
  const result = spawnSync(process.execPath, [`seeders/${seeder}`], {
    stdio: 'inherit',
    cwd: process.cwd()
  });

  if (result.status !== 0) {
    process.exit(result.status || 1);
  }
}
