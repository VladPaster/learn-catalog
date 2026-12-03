import type { Resource } from '../types';
import { parseResources } from './catalog';

export async function loadCatalog(
  url: string,
  studentCode: string,
  timeoutMs = 8000
): Promise<Resource[]> {
  const code = studentCode.trim();
  if (!code) {
    throw new Error('Введіть індивідуальний код студента.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'X-Student-Code': code,
      },
    });

    if (!response.ok) {
      throw new Error('HTTP ' + response.status);
    }

    const value: unknown = await response.json();
    return parseResources(value);
  } finally {
    clearTimeout(timer);
  }
}
