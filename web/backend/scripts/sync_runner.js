require("dotenv").config();
const { query } = require("../dist/config/db");
const { extractEmbeddingWithPython } = require("../dist/routes/postgres");

async function main() {
  console.log("=== Sincronizando biometría de pasajeros con MobileFaceNet ===");
  const res = await query("SELECT uid, nombre, foto_url FROM public.usuarios WHERE rol = 'pasajero'");
  console.log("Pasajeros encontrados:", res.rows.length);
  for (const p of res.rows) {
    console.log("- Pasajero:", p.nombre, "| UID:", p.uid, "| Foto:", p.foto_url ? p.foto_url.slice(0, 50) + "..." : "(sin foto)");
    if (p.foto_url) {
      try {
        const emb = await extractEmbeddingWithPython(p.foto_url);
        if (emb && emb.length === 128) {
          const vecStr = "[" + emb.join(",") + "]";
          await query("UPDATE public.usuarios SET biometria_embedding = $1::vector WHERE uid = $2", [vecStr, p.uid]);
          await query(
            "INSERT INTO public.biometria_facial (pasajero_uid, embedding, dimension, modelo, activo, actualizado_en) " +
            "VALUES ($1, $2, 128, 'mobilefacenet', true, NOW()) " +
            "ON CONFLICT (pasajero_uid) DO UPDATE SET embedding = EXCLUDED.embedding, dimension = 128, modelo = 'mobilefacenet', activo = true, actualizado_en = NOW()",
            [p.uid, emb]
          );
          console.log(`✅ Embedding MobileFaceNet (128 dims) guardado para: ${p.nombre}`);
        } else {
          console.log(`⚠️ No se detectó rostro en la foto de: ${p.nombre}`);
        }
      } catch (e) {
        console.warn(`Error en ${p.nombre}:`, e.message);
      }
    }
  }
}

main().then(() => {
  console.log("=== Sincronización finalizada con éxito ===");
  process.exit(0);
}).catch(err => {
  console.error(err);
  process.exit(1);
});
