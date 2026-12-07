import { parseResources } from '../../src/lib/catalog';

// Перенесення підходу на інше чисте правило каталогу — parseResources.

// Дефект, який виявляє тест: зникла перевірка унікальності id
// (два ресурси з id 3 мовчки потрапляють у каталог, а обране й примітки,
// що зберігаються за id, стають неоднозначними).
test('повторний id відхиляється', () => {
  const data = [
    { id: 3, title: 'Перший', minutes: 20 },
    { id: 5, title: 'Другий', minutes: 30 },
    { id: 3, title: 'Знову третій', minutes: 40 },
  ];

  expect(() => parseResources(data)).toThrow('Повторний id: 3');
});

// Дефект, який виявляє тест: назва зберігається без trim
// («  Основи  » у картці, пошук і порівняння за назвою працюють хибно).
test('назва очищається від крайніх пробілів', () => {
  const result = parseResources([
    { id: 7, title: '  Основи TypeScript  ', minutes: 45 },
  ]);

  expect(result).toEqual([{ id: 7, title: 'Основи TypeScript', minutes: 45 }]);
});
