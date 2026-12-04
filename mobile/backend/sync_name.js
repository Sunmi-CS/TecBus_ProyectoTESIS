require('dotenv').config();
const admin = require('./config/firebase');
const db = require('./src/config/db');

/**
 * Sincroniza el nombre de un usuario específico desde Firestore hacia PostgreSQL.
 * Útil para corregir un nombre manualmente.
 */
async function syncName() {
    const uid = 'ljt2AWvh0SS8jSO8xW2iHUhoXR93';
    try {
        // Obtener documento desde Firestore (colección 'usuarios')
        const doc = await admin.firestore().collection('usuarios').doc(uid).get();
        if (doc.exists) {
            const data = doc.data();
            const nombre = data.displayName || data.nombre || 'Nombre Desconocido';
            const rol    = data.rol || 'pasajero';

            console.log(`Nombre encontrado en Firebase: ${nombre} (rol: ${rol})`);

            // Actualizar en PostgreSQL tabla usuarios
            await db.query(`
                UPDATE public.usuarios
                SET nombre = $1, rol = $2
                WHERE uid = $3
            `, [nombre, rol, uid]);

            console.log('¡Nombre actualizado correctamente en PostgreSQL!');
        } else {
            console.log('El usuario no existe en la colección usuarios de Firestore.');
        }
    } catch (error) {
        console.error('Error sincronizando nombre:', error);
    } finally {
        process.exit(0);
    }
}

syncName();
