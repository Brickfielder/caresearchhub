import type { Paper } from './types';

// Build once on the server. Only four indices per record go to the browser.
export function relatedIndices(papers: Paper[]): number[][] {
  const frequency = new Map<string, number>();
  const vectors = papers.map(({ abstract }) => {
    const counts = new Map<string, number>();
    for (const token of abstract.toLowerCase().match(/[a-z0-9]+/g) ?? []) {
      counts.set(token, (counts.get(token) ?? 0) + 1);
    }
    counts.forEach((_, token) => frequency.set(token, (frequency.get(token) ?? 0) + 1));
    return counts;
  });
  // Unit normalisation cancels the document-length divisor in TF-IDF.
  for (const vector of vectors) {
    let square = 0;
    vector.forEach((count, token) => {
      const weight = count * (1 + Math.log((papers.length + 1) / (1 + frequency.get(token)!)));
      square += weight * weight;
      vector.set(token, weight);
    });
    vector.forEach((weight, token) => vector.set(token, weight / Math.sqrt(square)));
  }
  return vectors.map((vector, i) => {
    const scores = vectors.map((other, j) => {
      let score = 0;
      if (i !== j)
        vector.forEach((weight, token) => {
          score += weight * (other.get(token) ?? 0);
        });
      return { j, score };
    });
    const best = scores
      .filter((s) => s.score > 0.05)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map((s) => s.j);
    if (best.length) return best;
    return scores
      .filter(
        ({ j }) =>
          i !== j &&
          Math.abs(papers[i].year - papers[j].year) <= 2 &&
          papers[i].domains?.some((d) => papers[j].domains?.includes(d))
      )
      .slice(0, 4)
      .map((s) => s.j);
  });
}
