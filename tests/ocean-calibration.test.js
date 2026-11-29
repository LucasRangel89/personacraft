import { describe, it, expect, vi } from 'vitest';
import { calibrateOceanWithMiniIPIP } from '../src/core/ocean-calibration.js';
import { MINI_IPIP_ITEMS } from '../src/utils/mini-ipip.js';

const persona = {
  name: 'Marina Alves',
  profession: 'Professora',
  bio: 'Dá aulas em três escolas e vive apagando incêndio.',
  pains: ['Falta de tempo'],
  ocean: { openness: 20, conscientiousness: 20, extraversion: 20, agreeableness: 20, neuroticism: 20 },
};

const answersMax = MINI_IPIP_ITEMS.map(item => (item.reverse ? 1 : 5));

describe('calibrateOceanWithMiniIPIP', () => {
  it('substitui o OCEAN pelo escore do inventário e registra o método', async () => {
    const ask = vi.fn().mockResolvedValue({ answers: answersMax });
    const result = await calibrateOceanWithMiniIPIP(persona, { ask });

    expect(ask).toHaveBeenCalledTimes(1);
    expect(result.ocean).toEqual({ openness: 100, conscientiousness: 100, extraversion: 100, agreeableness: 100, neuroticism: 100 });
    expect(result.ocean_method).toBe('mini-ipip');
    expect(result.name).toBe('Marina Alves');
  });

  it('passa o prompt com os 20 itens e não pede para copiar o OCEAN atual', async () => {
    const ask = vi.fn().mockResolvedValue({ answers: Array(20).fill(3) });
    await calibrateOceanWithMiniIPIP(persona, { ask });

    const [system, messages] = ask.mock.calls[0];
    expect(system).toContain('Mini-IPIP');
    expect(system).toContain('circular');
    const user = messages[0].content;
    expect(user).toContain('1. Sou a alma da festa.');
    expect(user).toContain('20.');
    expect(user).toContain('Marina Alves');
  });

  it('mantém o OCEAN estimado quando a segunda chamada falha', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ask = vi.fn().mockRejectedValue(new Error('timeout'));

    const result = await calibrateOceanWithMiniIPIP(persona, { ask });
    expect(result.ocean).toEqual(persona.ocean);
    expect(result.ocean_method).toBe('estimado');
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('não rebaixa um OCEAN declarado pelo usuário quando a calibração falha', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const declared = { ...persona, ocean_method: 'declarado' };
    const ask = vi.fn().mockRejectedValue(new Error('sem rede'));

    const result = await calibrateOceanWithMiniIPIP(declared, { ask });
    expect(result.ocean_method).toBe('declarado');
    warn.mockRestore();
  });
});
