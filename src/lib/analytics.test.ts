import { describe, expect, it } from 'vitest';
import { timeRange } from './analytics';

describe('timeRange', () => {
  it('buckets seconds', () => {
    expect(timeRange(3)).toBe('0–10s');
    expect(timeRange(10)).toBe('10–30s');
    expect(timeRange(45)).toBe('30s–1m');
    expect(timeRange(120)).toBe('1–3m');
    expect(timeRange(300)).toBe('3–10m');
    expect(timeRange(1800)).toBe('10m+');
  });
});
