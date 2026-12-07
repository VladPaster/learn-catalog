import { validateNote } from '../../src/lib/note';

// Тестується справжня функція із застосунку (той самий файл, що й у
// ResourceDetails), без екрана, мережі та сховища.

test('одна літера після trim', () => {
  expect(validateNote(' а ')).toBe('а');
});

test('порожній рядок відхиляється', () => {
  expect(() => validateNote('')).toThrow();
});

test('самі пробіли відхиляються', () => {
  expect(() => validateNote('     ')).toThrow();
});

test('межа: 120 літер приймається', () => {
  const text = 'а'.repeat(120);
  expect(validateNote(text)).toBe(text);
});

test('межа: 121 літера відхиляється', () => {
  expect(() => validateNote('а'.repeat(121))).toThrow();
});
