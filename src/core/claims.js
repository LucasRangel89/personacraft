/* ═══════════════════════════════════════════
   PersonaCraft — Afirmações não sustentadas e revisão (T10/T11)
   A triagem aponta o que o relatório afirma sem apoio na transcrição. O estado
   é do pesquisador: hipótese assumida, aceita, rejeitada ou à espera de
   evidência. Nada aqui vira probabilidade ou validação automática.
   ═══════════════════════════════════════════ */

export const CLAIM_MAX = 12;
export const CLAIM_TEXT_MAX = 280;
export const CLAIM_REASON_MAX = 240;
export const CLAIM_NOTE_MAX = 240;

export const REVIEW_STATUSES = ['nao_revisado', 'hipotese', 'aceito', 'rejeitado', 'evidencia'];

export const REVIEW_LABELS = {
  nao_revisado: 'Não revisada',
  hipotese: 'Hipótese assumida',
  aceito: 'Aceita pelo pesquisador',
  rejeitado: 'Rejeitada pelo pesquisador',
  evidencia: 'Precisa de evidência',
};

const str = (value) => (typeof value === 'string' ? value.trim() : '');

function clip(value, max) {
  const text = str(value).replace(/\s+/g, ' ');
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}

function fold(value) {
  return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/** Estado de revisão normalizado; datas inválidas não são inventadas. */
export function normalizeReview(raw) {
  const src = (raw && typeof raw === 'object') ? raw : {};
  const status = REVIEW_STATUSES.includes(src.status) ? src.status : 'nao_revisado';
  return {
    status,
    note: clip(src.note, CLAIM_NOTE_MAX),
    revisedAt: str(src.revisedAt),
  };
}

/** @returns {{id:string,text:string,reason:string,evidence:string,review:object}|null} */
export function normalizeClaim(raw, index = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const text = clip(raw.text ?? raw.afirmacao ?? raw.claim, CLAIM_TEXT_MAX);
  if (!text) return null;

  return {
    id: str(raw.id) || `claim-${index + 1}`,
    text,
    reason: clip(raw.reason ?? raw.motivo ?? raw.why, CLAIM_REASON_MAX),
    evidence: clip(raw.evidence ?? raw.fala ?? raw.quote, CLAIM_TEXT_MAX),
    review: normalizeReview(raw.review ?? raw.revisao),
  };
}

/** Normaliza a lista, sem duplicatas e com ids únicos. */
export function normalizeClaims(raw) {
  if (!Array.isArray(raw)) return [];
  const claims = [];
  const seen = new Set();

  for (const entry of raw) {
    const claim = normalizeClaim(entry, claims.length);
    if (!claim) continue;
    const key = fold(claim.text);
    if (seen.has(key)) continue;
    seen.add(key);

    // ids repetidos (ou herdados de outra extração) não podem colidir na UI
    let id = claim.id;
    let n = 2;
    while (claims.some(c => c.id === id)) id = `${claim.id}-${n++}`;
    claims.push({ ...claim, id });

    if (claims.length >= CLAIM_MAX) break;
  }
  return claims;
}

/** Resposta do modelo para a triagem. */
export function validateClaimsResponse(data) {
  const list = Array.isArray(data) ? data : (data?.claims ?? data?.afirmacoes);
  if (!Array.isArray(list)) throw new Error('lista "claims" ausente');
  const claims = normalizeClaims(list);
  if (!claims.length) throw new Error('nenhuma afirmação utilizável');
  return { claims };
}

/**
 * Combina a triagem nova com a revisão já feita: mesma afirmação (sem caixa/
 * acento) mantém id, estado, nota e data. O que sumiu da nova triagem fica.
 */
export function mergeClaims(existingRaw, incomingRaw) {
  const existing = normalizeClaims(existingRaw);
  const incoming = normalizeClaims(incomingRaw);
  const usedIds = new Set();

  const merged = incoming.map((claim) => {
    const previous = existing.find(item => fold(item.text) === fold(claim.text));
    if (!previous) return claim;
    usedIds.add(previous.id);
    return { ...claim, id: previous.id, review: previous.review };
  });

  for (const previous of existing) {
    if (usedIds.has(previous.id)) continue;
    if (merged.some(item => fold(item.text) === fold(previous.text))) continue;
    merged.push(previous);
  }

  return normalizeClaims(merged);
}

/** Aplica um estado de revisão (T10/T11). `revisedAt` é o momento da decisão. */
export function setClaimReview(claimsRaw, id, { status, note, revisedAt = new Date().toISOString() } = {}) {
  const claims = normalizeClaims(claimsRaw);
  return claims.map((claim) => {
    if (claim.id !== id) return claim;
    const nextStatus = REVIEW_STATUSES.includes(status) ? status : claim.review.status;
    return {
      ...claim,
      review: {
        status: nextStatus,
        note: note === undefined ? claim.review.note : clip(note, CLAIM_NOTE_MAX),
        revisedAt: str(revisedAt) || claim.review.revisedAt,
      },
    };
  });
}

/** Afirmações com algum estado de revisão (para o resumo do export). */
export function reviewedCount(claims) {
  return normalizeClaims(claims).filter(claim => claim.review.status !== 'nao_revisado').length;
}

/**
 * Bloco Markdown com carimbos. A ausência de revisão é dita, não escondida.
 * @param {Array} claimsRaw
 * @param {(iso:string)=>string} [formatDate]
 */
export function claimsMarkdown(claimsRaw, formatDate = (iso) => iso) {
  const claims = normalizeClaims(claimsRaw);
  if (!claims.length) return '';

  const lines = ['### Afirmações não sustentadas e revisão', ''];
  lines.push(`_Triagem assistida para revisão humana: ${claims.length} ${claims.length === 1 ? 'afirmação' : 'afirmações'}, ${reviewedCount(claims)} revisada(s). Não é validação automática._`);
  lines.push('');

  for (const claim of claims) {
    const stamp = claim.review.status === 'nao_revisado'
      ? REVIEW_LABELS.nao_revisado
      : `**${REVIEW_LABELS[claim.review.status]}**${claim.review.revisedAt ? ` em ${formatDate(claim.review.revisedAt)}` : ''}`;
    lines.push(`- ${claim.text}`);
    lines.push(`  - Carimbo: ${stamp}`);
    if (claim.reason) lines.push(`  - Por que revisar: ${claim.reason}`);
    if (claim.evidence) lines.push(`  - Fala mais próxima: “${claim.evidence}”`);
    if (claim.review.note) lines.push(`  - Nota do pesquisador: ${claim.review.note}`);
  }

  return lines.join('\n');
}
