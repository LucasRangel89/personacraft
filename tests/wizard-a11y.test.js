import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openWizard } from '../src/components/wizard-modal.js';

/* Acessibilidade do wizard: diálogo modal, Esc, foco inicial e devolução do foco. */

let opener;

beforeEach(() => {
  document.body.innerHTML = '';
  opener = document.createElement('button');
  opener.textContent = 'Iniciar Wizard';
  document.body.appendChild(opener);
  opener.focus();
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('wizard modal', () => {
  it('é anunciado como diálogo modal com título e descrição', () => {
    openWizard(() => {});
    const panel = document.querySelector('.wizard-panel');
    expect(panel).not.toBeNull();
    expect(panel.getAttribute('role')).toBe('dialog');
    expect(panel.getAttribute('aria-modal')).toBe('true');
    expect(panel.getAttribute('aria-labelledby')).toContain('wiz-title');
    expect(document.getElementById('wiz-step-title')).not.toBeNull();
    expect(panel.getAttribute('aria-describedby')).toBe('wiz-step-desc');
  });

  it('move o foco para o primeiro campo do passo', () => {
    openWizard(() => {});
    const active = document.activeElement;
    expect(active).not.toBe(opener);
    expect(active.closest('.wizard-panel')).not.toBeNull();
  });

  it('fecha com Esc e devolve o foco ao botão que abriu', () => {
    openWizard(() => {});
    const backdrop = document.querySelector('.wizard-backdrop');
    backdrop.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    expect(document.querySelector('.wizard-backdrop')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it('o botão de fechar tem nome acessível', () => {
    openWizard(() => {});
    const close = document.getElementById('wiz-close-x');
    expect(close.getAttribute('aria-label')).toBe('Fechar wizard');
  });

  it('avança de passo mantendo o foco dentro do modal', () => {
    openWizard(() => {});
    document.getElementById('wiz-btn-next').click();
    expect(document.querySelector('.wizard-panel')).not.toBeNull();
    expect(document.activeElement.closest('.wizard-panel')).not.toBeNull();
  });
});
