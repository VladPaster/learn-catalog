import type { Resource } from '../types';

export function parseResources(value: unknown): Resource[] {
  if (!Array.isArray(value)) {
    throw new Error('Очікувався масив ресурсів.');
  }

  const result: Resource[] = [];
  const seen = new Set<number>();

  for (const item of value) {
    if (typeof item !== 'object' || item === null) {
      throw new Error('Очікувався обʼєкт.');
    }

    const r = item as Record<string, unknown>;

    if (typeof r.title !== 'string' || !r.title.trim()) {
      throw new Error('Потрібна непорожня назва.');
    }

    if (typeof r.id !== 'number' || !Number.isSafeInteger(r.id) || r.id <= 0) {
      throw new Error('Некоректний id ресурсу.');
    }

    if (typeof r.minutes !== 'number' || !Number.isSafeInteger(r.minutes) || r.minutes <= 0) {
      throw new Error('Некоректна тривалість у хвилинах.');
    }

    if (seen.has(r.id)) {
      throw new Error(`Повторний id: ${r.id}`);
    }

    seen.add(r.id);
    result.push({
      id: r.id,
      title: r.title.trim(),
      minutes: r.minutes,
    });
  }

  return result;
}
