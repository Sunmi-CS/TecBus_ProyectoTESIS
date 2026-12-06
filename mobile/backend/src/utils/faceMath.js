function normalizeEmbedding(rawEmbedding) {
  let parsed = rawEmbedding;
  if (typeof rawEmbedding === 'string') {
    try {
      parsed = JSON.parse(rawEmbedding);
    } catch (_) {
      return null;
    }
  }
  if (!Array.isArray(parsed)) {
    return null;
  }

  const embedding = parsed.map((value) => Number(value));
  if (
    embedding.length < 32 ||
    embedding.some((value) => !Number.isFinite(value))
  ) {
    return null;
  }

  return embedding;
}

function cosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
    return -1;
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  if (normA === 0 || normB === 0) {
    return -1;
  }

  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function findBestFaceMatch(inputEmbedding, candidates, threshold) {
  let best = null;

  for (const candidate of candidates) {
    const candidateEmbedding = normalizeEmbedding(candidate.embedding);
    if (!candidateEmbedding) {
      continue;
    }

    const score = cosineSimilarity(inputEmbedding, candidateEmbedding);
    console.log(`[FACE-DEBUG]   Similitud calculada para ${candidate.pasajero_uid}: ${score.toFixed(6)} (Threshold requerido: ${threshold})`);
    if (!best || score > best.score) {
      best = {
        ...candidate,
        score,
      };
    }
  }

  if (!best || best.score < threshold) {
    return null;
  }

  return best;
}

module.exports = {
  normalizeEmbedding,
  cosineSimilarity,
  findBestFaceMatch,
};
