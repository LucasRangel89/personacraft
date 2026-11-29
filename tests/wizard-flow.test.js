import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { openWizard } from '../src/components/wizard-modal.js';

/* Fluxo do wizard: rascunho local, escape de valores e validação por passo. */

const DRAFT_KEY = 'personacraft_wizard_draft';

function mountOpener() {
  const opener = document.createElement('button');
  opener.textContent = 'Iniciar Wizard';
  document.body.appendChild(opener);
  opener.focus();
  return opener;
}

const next = () => document.getElementById('wiz-btn-next').click();
const prev = () => document.getElementById('wiz-btn-prev').click();
const stepNumber = () => document.getElementById('wiz-step-num').textContent;

beforeEach(() => {
  document.body.innerHTML = '';
  localStorage.clear();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  mountOpener();
});

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('rascunho do wizard', () => {
  it('salva o rascunho ao avançar e restaura passo e dados ao reabrir', () => {
    openWizard(() => {});
    document.getElementById('wiz-product').value = 'Banco X';
    next();

    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY));
    expect(draft.step).toBe(2);
    expect(draft.data.product).toBe('Banco X');

    // fechar com Esc mantém o rascunho
    document.querySelector('.wizard-backdrop').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(document.querySelector('.wizard-backdrop')).toBeNull();
    expect(localStorage.getItem(DRAFT_KEY)).not.toBeNull();

    openWizard(() => {});
    expect(stepNumber()).toBe('2');
    prev();
    expect(document.getElementById('wiz-product').value).toBe('Banco X');
  });

  it('apaga o rascunho ao concluir a criação', () => {
    const done = vi.fn();
    openWizard(done);

    document.getElementById('wiz-product').value = 'Banco X';
    next(); // → 2
    document.getElementById('wiz-name').value = 'Ana Souza';
    next(); // → 3
    next(); // → 4
    next(); // → 5
    next(); // conclui

    expect(done).toHaveBeenCalledTimes(1);
    expect(done.mock.calls[0][0].name).toBe('Ana Souza');
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
    expect(document.querySelector('.wizard-backdrop')).toBeNull();
  });

  it('guarda o recorte do estudo no rascunho e na conclusão (T9)', () => {
    const done = vi.fn();
    openWizard(done);
    document.getElementById('wiz-product').value = 'Banco X';
    document.getElementById('wiz-frame-region').value = 'Nordeste urbano';
    document.getElementById('wiz-frame-income').value = '2 a 5 salários';
    next();

    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY));
    expect(draft.data.study_frame).toEqual({ region: 'Nordeste urbano', income: '2 a 5 salários', accessibility: '' });

    document.getElementById('wiz-name').value = 'Ana';
    next();
    next();
    next();
    next();

    expect(done.mock.calls[0][0].study_frame.region).toBe('Nordeste urbano');
  });

  it('permite descartar o rascunho explicitamente', () => {
    openWizard(() => {});
    next();
    document.getElementById('wiz-btn-discard').click();

    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
    expect(document.querySelector('.wizard-backdrop')).toBeNull();
  });
});

describe('validação por passo', () => {
  it('não avança da identidade sem nome e mantém o usuário no passo', () => {
    openWizard(() => {});
    next(); // → 2
    expect(stepNumber()).toBe('2');

    next(); // sem nome
    expect(stepNumber()).toBe('2');
    expect(document.querySelector('.wizard-backdrop')).not.toBeNull();
  });

  it('exige nome e produto no fim', () => {
    const done = vi.fn();
    openWizard(done);
    next();
    document.getElementById('wiz-name').value = 'Ana';
    next();
    next();
    next();
    next(); // produto vazio → não conclui

    expect(done).not.toHaveBeenCalled();
  });
});

describe('valores digitados são escapados', () => {
  it('não injeta HTML a partir de um campo do wizard', () => {
    openWizard(() => {});
    const payload = '"><img src=x onerror="window.__pwned=1">';
    document.getElementById('wiz-product').value = payload;
    next(); // renderiza o passo 2
    prev(); // volta ao passo 1, que re-renderiza o valor

    expect(document.querySelectorAll('.wizard-panel img')).toHaveLength(0);
    expect(window.__pwned).toBeUndefined();
    expect(document.getElementById('wiz-product').value).toBe(payload);
  });
});
