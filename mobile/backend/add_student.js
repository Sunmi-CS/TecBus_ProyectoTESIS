require('dotenv').config();
const db = require('./src/config/db');

/**
 * Script de prueba para insertar un usuario (pasajero o conductor) en PostgreSQL.
 * Refleja el esquema de la colección 'usuarios' de Firebase.
 */
async function addUsuario() {
    try {
        await db.query(`
            INSERT INTO public.usuarios (uid, nombre, email, foto_url, rol)
            VALUES ($1, $2, $3, $4, $5)
            ON CONFLICT (uid) DO UPDATE SET
                nombre   = EXCLUDED.nombre,
                email    = EXCLUDED.email,
                foto_url = EXCLUDED.foto_url,
                rol      = EXCLUDED.rol;
        `, [
        'ljt2AWvh0SS8jSO8xW2iHUhoXR93',
            'Naudy Domi Noa Laura',
            'naudy.noa@tecsup.edu.pe',
            'https://lh3.googleusercontent.com/a/ACg8ocKMzhQv4BfadO-DeoS=s96-c',
            'pasajero',
        ]);
        console.log('Usuario insertado/actualizado correctamente.');
    } catch (e) {
        console.error(e);
    } finally {
        process.exit(0);
    }
}

addUsuario();
