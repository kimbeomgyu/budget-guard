import { describe, expect, it } from 'vitest';
import { cost } from '../src/cost';
import { PRICES } from '../src/pricing';

describe('PRICES table', () => {
  it('모든 행이 숫자 in/out을 갖고, 선택 필드(cachedIn/retiresOn)도 올바른 타입이다', () => {
    for (const [model, p] of Object.entries(PRICES)) {
      expect(typeof p.in, `${model}.in`).toBe('number');
      expect(typeof p.out, `${model}.out`).toBe('number');
      if (p.cachedIn !== undefined) expect(typeof p.cachedIn).toBe('number');
      if (p.retiresOn !== undefined) expect(typeof p.retiresOn).toBe('string');
      if (p.longContext !== undefined) {
        // 장문 요율은 기본보다 싸지 않고, 기본에 캐시 요율이 있으면 장문에도 있어야 한다(안 그러면 기본 캐시 요율이 섞임)
        expect(p.longContext.in, `${model}.longContext.in`).toBeGreaterThanOrEqual(p.in);
        expect(p.longContext.out, `${model}.longContext.out`).toBeGreaterThanOrEqual(p.out);
        if (p.cachedIn !== undefined) expect(typeof p.longContext.cachedIn).toBe('number');
      }
    }
  });
});

describe('다른 모델 요율로 청구되는 폐기 모델', () => {
  it('gemini-2.5-pro는 3.8-flash 요율보다 싸게 계상하지 않는다 (2026-12-01부터 그 요율로 청구)', () => {
    const old = PRICES['gemini-2.5-pro'];
    const billedAs = PRICES['gemini-3.8-flash'];
    expect(old.in).toBeGreaterThanOrEqual(billedAs.in);
    expect(old.out).toBeGreaterThanOrEqual(billedAs.out);
    expect(old.cachedIn).toBeGreaterThanOrEqual(billedAs.cachedIn as number);
  });
});

describe('2026년 12월에 나온 모델', () => {
  // 공식 가격표(USD/1M 토큰)를 그대로 적은 값: [입력, 출력, 캐시 읽기]
  it.each([
    ['claude-opus-5-6', 4, 20, 0.2],
    ['claude-sonnet-5-6', 2, 10, 0.1],
    ['gpt-6.3-astra', 8, 40, 0.4],
    ['gemini-helium', 1.5, 7.5, 0.075],
  ])('%s를 공식 요율로 계상한다', (model, input, output, cachedInput) => {
    // 10만 토큰이면 어느 모델의 장문 문턱도 넘지 않는다
    expect(cost(model, { input: 100_000, output: 0 })).toBeCloseTo(input / 10, 10);
    expect(cost(model, { input: 0, output: 100_000 })).toBeCloseTo(output / 10, 10);
    expect(cost(model, { input: 100_000, output: 0, cachedInput: 100_000 })).toBeCloseTo(
      cachedInput / 10,
      10,
    );
  });

  it('gpt-6.3-astra는 입력 272K를 넘으면 요청 전체가 장문 요율이다', () => {
    const usage = { input: 300_000, output: 100_000, cachedInput: 100_000 };
    expect(cost('gpt-6.3-astra', usage)).toBeCloseTo(0.2 * 16 + 0.1 * 0.8 + 0.1 * 60, 10);
  });

  it('gemini-helium은 thinking 토큰을 출력 요율로 더한다', () => {
    expect(cost('gemini-helium', { input: 0, output: 0, reasoning: 100_000 })).toBeCloseTo(
      0.75,
      10,
    );
  });
});
