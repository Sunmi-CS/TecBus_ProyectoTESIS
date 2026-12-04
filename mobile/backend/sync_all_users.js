require('dotenv').config();
const admin = require('./config/firebase');
const db = require('./src/config/db');

/**
 * Sincroniza todos los usuarios de Firebase Auth con la tabla PostgreSQL 'usuarios'.
 * Lee el campo 'rol' de Firestore (colección 'usuarios') para asignar el rol correcto.
 */
async function syncAllUsers() {
    try {
        console.log('Obteniendo usuarios desde Firebase Auth...');
        let allUsers = [];
        let nextPageToken;

        do {
            const listUsersResult = await admin.auth().listUsers(1000, nextPageToken);
            allUsers = allUsers.concat(listUsersResult.users);
            nextPageToken = listUsersResult.pageToken;
        } while (nextPageToken);

        console.log(`Se encontraron ${allUsers.length} usuarios en Firebase Auth.`);

        let upsertedCount = 0;

        for (const userRecord of allUsers) {
            const uid = userRecord.uid;

            // Nombre: displayName → prefijo del email → 'Nombre Desconocido'
            let nombre = userRecord.displayName;
            if (!nombre && userRecord.email) {
                nombre = userRecord.email.split('@')[0].replace('.', ' ');
            }
            if (!nombre) nombre = 'Nombre Desconocido';

            const email = userRecord.email || '';
            const foto_url = userRecord.photoURL || null;

            // Obtener el rol desde Firestore (colección 'usuarios')
            let rol = 'pasajero'; // valor por defecto
            try {
                const doc = await admin.firestore().collection('usuarios').doc(uid).get();
                if (doc.exists && doc.data().rol) {
                    rol = doc.data().rol; // 'pasajero' | 'conductor'
                }
            } catch (_) {
                // Si no existe en Firestore se deja como 'pasajero'
            }

            // UPSERT en PostgreSQL tabla usuarios
            await db.query(`
                INSERT INTO public.usuarios (uid, nombre, email, foto_url, rol, ultimo_login)
                VALUES ($1, $2, $3, $4, $5, now())
                ON CONFLICT (uid) DO UPDATE SET
                    nombre       = EXCLUDED.nombre,
                    email        = EXCLUDED.email,
                    foto_url     = EXCLUDED.foto_url,
                    rol          = EXCLUDED.rol,
                    ultimo_login = now()
            `, [uid, nombre, email, foto_url, rol]);

            upsertedCount++;
        }

        console.log(`¡Sincronización completada! ${upsertedCount} usuarios insertados/actualizados en PostgreSQL.`);
    } catch (error) {
        console.error('Error sincronizando usuarios:', error);
    } finally {
        process.exit(0);
    }
}

syncAllUsers();
