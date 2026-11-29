import { describe, it, expect, vi } from 'vitest';
import { addFacts, formatMemory, extractFacts, MEMORY_LIMIT } from '../src/core/interview-memory.js';

describe('addFacts', () => {
  it('acrescenta fatos normalizados e remove duplicados', () => {
    const memory = addFacts([], ['  Ela trabalha em três escolas. ', '- Ela usa WhatsApp.']);
    expect(memory).toEqual(['Ela trabalha em três escolas.', 'Ela usa WhatsApp.']);

    const again = addFacts(memory, ['ELA TRABALHA EM TRÊS ESCOLAS.', ' ela usa whatsapp. ']);
    expect(again).toEqual(['Ela trabalha em três escolas.', 'Ela usa WhatsApp.']);
  });

  it('ignora entradas vazias e não muta a lista original', () => {
    const original = ['Fato 1'];
    const next = addFacts(original, ['', '   ', null, 'Fato 2']);
    expect(original).toEqual(['Fato 1']);
    expect(next).toEqual(['Fato 1', 'Fato 2']);
  });

  it('mantém no máximo MEMORY_LIMIT fatos, preservando os mais recentes', () => {
    const facts = Array.from({ length: MEMORY_LIMIT + 5 }, (_, i) => `Fato ${i}`);
    const memory = addFacts([], facts);
    expect(memory).toHaveLength(MEMORY_LIMIT);
    expect(memory[0]).toBe('Fato 5');
    expect(memory.at(-1)).toBe(`Fato ${MEMORY_LIMIT + 4}`);
  });
});

describe('formatMemory', () => {
  it('gera uma linha por fato e vazio quando não há memória', () => {
    expect(formatMemory(['A', 'B'])).toBe('- A\n- B');
    expect(formatMemory([])).toBe('');
    expect(formatMemory(undefined)).toBe('');
  });
});

describe('extractFacts', () => {
  it('usa a chamada injetada e devolve os fatos limpos', async () => {
    const ask = vi.fn().mockResolvedValue({ facts: ['Ela usa planilha em papel', 'Trabalha em três escolas'] });
    const facts = await extractFacts({ question: 'Como você trabalha?', answer: 'Uso planilha em papel...' }, { ask });

    expect(ask).toHaveBeenCalledTimes(1);
    const [system, messages] = ask.mock.calls[0];
    expect(system).toContain('FATOS');
    expect(messages[0].content).toContain('Como você trabalha?');
    expect(facts).toEqual(['Ela usa planilha em papel', 'Trabalha em três escolas']);
  });

  it('devolve lista vazia quando a extração falha', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const ask = vi.fn().mockRejectedValue(new Error('timeout'));
    await expect(extractFacts({ question: 'Q', answer: 'A' }, { ask })).resolves.toEqual([]);
    expect(info).toHaveBeenCalled();
    info.mockRestore();
  });
});
