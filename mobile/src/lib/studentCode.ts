// Індивідуальний код студента для вебверсії.
//
// Свідомо НЕ зберігається в AsyncStorage і не потрапляє в SavedData
// (за вимогою ЛР8: «не зберігайте тут індивідуальний код доступу»).
// Окремий ключ у sessionStorage: код переживає оновлення сторінки (F5),
// але зникає після закриття вкладки. На Android/iOS sessionStorage немає,
// тому там код живе лише в пам’яті застосунку.

const CODE_KEY = 'learn-catalog:student-code';

function getStore(): Storage | null {
  try {
    if (typeof sessionStorage === 'undefined') {
      return null;
    }
    return sessionStorage;
  } catch {
    // Доступ до sessionStorage може бути заборонений налаштуваннями браузера.
    return null;
  }
}

export function loadStudentCode(): string {
  try {
    return getStore()?.getItem(CODE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveStudentCode(code: string): void {
  try {
    const store = getStore();
    if (!store) return;
    if (code === '') {
      store.removeItem(CODE_KEY);
    } else {
      store.setItem(CODE_KEY, code);
    }
  } catch {
    // Не вдалося запам’ятати код — застосунок працює далі, просто без цього.
  }
}
