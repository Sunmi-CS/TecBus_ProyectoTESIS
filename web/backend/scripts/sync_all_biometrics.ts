import { query } from '../src/db';
import { extractEmbeddingWithPython } from '../src/routes/postgres';

async function syncAllPasajerosBiometrics() {
  console.log('Iniciando sincronización biométrica de pasajeros con MobileFaceNet...');
  try {
    const res = await query(`SELECT uid, nombre, foto_url FROM public.usuarios WHERE rol = 'pasajero'`);
    console.log(`Encontrados ${res.rows.length} pasajeros.`);

    for (const p of res.rows) {
      if (!p.foto_url) {
        console.log(`Pasajero ${p.nombre} (${p.uid}) no tiene foto_url.`);
        continue;
      }
      console.log(`Procesando foto de ${p.nombre} (${p.uid})...`);
      try {
        const emb = await extractEmbeddingWithPython(p.foto_url);
        if (emb && emb.length === 128) {
          const vecStr = '[' + emb.join(',') + ']';
          await query(`UPDATE public.usuarios SET biometria_embedding = $1::vector WHERE uid = $2`, [vecStr, p.uid]);
          await query(`
            INSERT INTO public.biometria_facial (pasajero_uid, embedding, dimension, modelo, activo, actualizado_en)
            VALUES ($1, $2, 128, 'mobilefacenet', true, NOW())
            ON CONFLICT (pasajero_uid) DO UPDATE
            SET embedding = EXCLUDED.embedding, dimension = 128, modelo = 'mobilefacenet', activo = true, actualizado_en = NOW()
          `, [p.uid, emb]);
          console.log(`✅ Biometría sincronizada exitosamente para ${p.nombre}`);
        } else {
          console.warn(`⚠️ No se detectó rostro en la foto de ${p.nombre}`);
        }
      } catch (err: any) {
        console.error(`❌ Error procesando ${p.nombre}:`, err.message);
      }
    }
  } catch (e: any) {
    console.error('Error general:', e.message);
  } finally {
    process.exit(0);
  }
}

syncAllPasajerosBiometrics();
