// Правило примітки до ресурсу (ЛР9): окрема чиста функція без React,
// мережі й сховища, тому її можна перевірити безпосереднім викликом.
//
// Повертає очищений (trim) текст 1–120 символів або кидає Error
// зі зрозумілим повідомленням.
export function validateNote(text: string): string {
  const cleaned = text.trim();

  if (cleaned.length === 0) {
    throw new Error('Введіть текст примітки.');
  }

  if (cleaned.length > 120) {
    throw new Error('Примітка задовга: скоротіть текст до 120 символів.');
  }

  return cleaned;
}
