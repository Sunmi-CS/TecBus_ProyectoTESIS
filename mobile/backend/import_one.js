const db = require('./src/config/db');
const fs = require('fs');

async function importBiometria() {
    try {
        const lines = fs.readFileSync('biometria_facial.jsonl', 'utf8')
            .trim()
            .split('\n');

        for (const line of lines) {
            const data = JSON.parse(line);

            const { pasajero_uid, embedding, dimension, modelo } = data;

            await db.query(`
                INSERT INTO public.biometria_facial 
                (pasajero_uid, embedding, dimension, modelo)
                VALUES ($1, $2, $3, $4)
                ON CONFLICT (pasajero_uid)
                DO UPDATE SET 
                    embedding = $2,
                    dimension = $3,
                    modelo = $4,
                    actualizado_en = now();
            `, [pasajero_uid, embedding, dimension, modelo]);
        }

        console.log("Biometría importada correctamente.");
    } catch (e) {
        console.error(e);
    } finally {
        process.exit(0);
    }
}

importBiometria();