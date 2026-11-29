import { describe, it, expect } from 'vitest';
import {
  normalizeClaims,
  normalizeClaim,
  normalizeReview,
  validateClaimsResponse,
  mergeClaims,
  setClaimReview,
  reviewedCount,
  claimsMarkdown,
  CLAIM_MAX,
  CLAIM_TEXT_MAX,
  REVIEW_LABELS,
} from '../src/core/claims.js';

const claim = (text, extra = {}) => ({ text, reason: `falta fala para "${text}"`, evidence: '', ...extra });

describe('normalizeClaims', () => {
  it('normaliza itens e remove duplicatas sem caixa/acento', () => {
    const claims = normalizeClaims([
      claim('Os usuários preferem notificações.'),
      claim('  os usuarios preferem   notificacoes. ', { id: 'outro' }),
      null,
      { text: '' },
    ]);
    expect(claims).toHaveLength(1);
    expect(claims[0].text).toBe('Os usuários preferem notificações.');
    expect(claims[0].review.status).toBe('nao_revisado');
  });

  it('não deixa ids colidirem e limita a lista', () => {
    const many = Array.from({ length: CLAIM_MAX + 4 }, (_, i) => claim(`Afirmação ${i}`));
    const claims = normalizeClaims(many);
    expect(claims).toHaveLength(CLAIM_MAX);
    expect(new Set(claims.map(c => c.id)).size).toBe(CLAIM_MAX);

    const sameId = normalizeClaims([claim('a', { id: 'x' }), claim('b', { id: 'x' })]);
    expect(sameId.map(c => c.id)).toEqual(['x', 'x-2']);
  });

  it('corta textos longos e aceita chaves em português', () => {
    const long = normalizeClaim({ afirmacao: 'x'.repeat(CLAIM_TEXT_MAX + 20), motivo: 'm' }, 0);
    expect(long.text.endsWith('…')).toBe(true);
    expect(long.reason).toBe('m');
  });

  it('descarta estado de revisão inválido', () => {
    expect(normalizeReview({ status: 'aprovado', note: ' ok ' })).toEqual({
      status: 'nao_revisado',
      note: 'ok',
      revisedAt: '',
    });
  });
});

describe('validateClaimsResponse', () => {
  it('aceita { claims }, array direto e { afirmacoes }', () => {
    expect(validateClaimsResponse({ claims: [claim('a')] }).claims).toHaveLength(1);
    expect(validateClaimsResponse([claim('a')]).claims).toHaveLength(1);
    expect(validateClaimsResponse({ afirmacoes: [claim('a')] }).claims).toHaveLength(1);
  });

  it('exige ao menos uma afirmação utilizável', () => {
    expect(() => validateClaimsResponse({})).toThrow(/claims/);
    expect(() => validateClaimsResponse({ claims: [{ text: '' }] })).toThrow(/nenhuma/);
  });
});

describe('mergeClaims', () => {
  it('preserva revisão, id e nota ao re-triar a mesma afirmação', () => {
    const first = normalizeClaims([claim('A'), claim('B')]);
    const reviewed = setClaimReview(first, 'claim-1', {
      status: 'hipotese',
      note: 'confirmar com usuários reais',
      revisedAt: '2026-11-29T10:00:00.000Z',
    });

    const merged = mergeClaims(reviewed, [claim('a'), claim('C')]);
    const a = merged.find(c => c.id === 'claim-1');
    expect(a.id).toBe('claim-1');
    expect(a.review.status).toBe('hipotese');
    expect(a.review.note).toBe('confirmar com usuários reais');
    expect(merged.map(c => c.text)).toEqual(['a', 'C', 'B']);
  });

  it('sem revisão anterior, começa não revisada', () => {
    const merged = mergeClaims([], [claim('A')]);
    expect(merged[0].review.status).toBe('nao_revisado');
  });
});

describe('setClaimReview', () => {
  it('carimba status e data; nota pode vir separada', () => {
    const claims = normalizeClaims([claim('A')]);
    const accepted = setClaimReview(claims, 'claim-1', { status: 'aceito', revisedAt: '2026-11-29T12:00:00.000Z' });
    expect(accepted[0].review.status).toBe('aceito');
    expect(accepted[0].review.revisedAt).toBe('2026-11-29T12:00:00.000Z');

    const noted = setClaimReview(accepted, 'claim-1', { note: 'ok', revisedAt: '2026-11-29T13:00:00.000Z' });
    expect(noted[0].review.status).toBe('aceito');
    expect(noted[0].review.note).toBe('ok');
    expect(noted[0].review.revisedAt).toBe('2026-11-29T13:00:00.000Z');
  });

  it('id inexistente não altera nada', () => {
    const claims = normalizeClaims([claim('A')]);
    expect(setClaimReview(claims, 'nope', { status: 'aceito' })).toEqual(claims);
  });

  it('conta apenas revisadas de fato', () => {
    const claims = normalizeClaims([claim('A'), claim('B'), claim('C')]);
    const partial = setClaimReview(claims, 'claim-2', { status: 'rejeitado' });
    expect(reviewedCount(partial)).toBe(1);
    expect(reviewedCount(claims)).toBe(0);
  });
});

describe('claimsMarkdown', () => {
  it('exporta carimbos, notas e falas; vazio quando não há itens', () => {
    expect(claimsMarkdown([])).toBe('');

    const claims = normalizeClaims([{
      text: 'Usuários abandonam o app por causa do preço.',
      reason: 'nenhuma fala menciona preço',
      evidence: 'Eu desisto quando trava.',
    }]);
    const done = setClaimReview(claims, 'claim-1', {
      status: 'evidencia',
      note: 'perguntar em entrevista real',
      revisedAt: '2026-11-29T12:00:00.000Z',
    });

    const md = claimsMarkdown(done, () => '29/11/2026');
    expect(md).toContain('### Afirmações não sustentadas e revisão');
    expect(md).toContain('1 afirmação, 1 revisada(s)');
    expect(md).toContain('Usuários abandonam o app por causa do preço.');
    expect(md).toContain(`**${REVIEW_LABELS.evidencia}** em 29/11/2026`);
    expect(md).toContain('Por que revisar: nenhuma fala menciona preço');
    expect(md).toContain('Fala mais próxima: “Eu desisto quando trava.”');
    expect(md).toContain('Nota do pesquisador: perguntar em entrevista real');
    expect(md).toContain('Não é validação automática');
  });

  it('declara o que ainda não foi revisado', () => {
    const md = claimsMarkdown(normalizeClaims([claim('A')]));
    expect(md).toContain(REVIEW_LABELS.nao_revisado);
    expect(md).toContain('0 revisada(s)');
  });
});
