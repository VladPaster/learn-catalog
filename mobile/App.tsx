import { useEffect, useMemo, useRef, useState } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  Pressable,
  FlatList,
  Image,
  StyleSheet,
} from 'react-native';
import config from './src/api-config.json';
import { loadCatalog } from './src/lib/api';
import {
  emptySaved,
  readSaved,
  resetSaved,
  withFavorite,
  withNote,
  writeSaved,
} from './src/lib/saved';
import type { SavedData } from './src/lib/saved';
import { loadStudentCode, saveStudentCode } from './src/lib/studentCode';
import type { Resource } from './src/types';
import { initialResources } from './src/data/resources';
import ResourceCard from './src/components/ResourceCard';
import ResourceDetails from './src/components/ResourceDetails';

type Tab = 'catalog' | 'favorites';
type ReadStatus = 'loading' | 'ready' | 'error';

export default function App() {
  // ---- Каталог (ЛР7) ----
  const [resources, setResources] = useState<Resource[]>(initialResources);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [hasLoaded, setHasLoaded] = useState(false);
  // Код студента читаємо синхронно зі sessionStorage (веб): після F5 він на місці.
  const [studentCode, setStudentCode] = useState<string>(() => loadStudentCode());
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [query, setQuery] = useState('');

  // ---- Навігація ----
  const [tab, setTab] = useState<Tab>('catalog');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  // Повернення з деталей веде до того списку, звідки відкрили.
  const [returnTab, setReturnTab] = useState<Tab>('catalog');

  // ---- Збережені дані (ЛР8) ----
  const [saved, setSaved] = useState<SavedData>(emptySaved);
  const [readStatus, setReadStatus] = useState<ReadStatus>('loading');
  const [readError, setReadError] = useState('');
  const [readAttempt, setReadAttempt] = useState(0);
  const [confirmReset, setConfirmReset] = useState(false);
  const [busy, setBusy] = useState(false);
  const [writeError, setWriteError] = useState('');
  // ref потрібен, щоб швидкі дії працювали з найсвіжішим станом
  // і не запускали два записи одночасно.
  const savedRef = useRef<SavedData>(saved);
  const busyRef = useRef(false);

  // read: до завершення читання нічого не записуємо, редагування вимкнене.
  useEffect(() => {
    let cancelled = false;
    setReadStatus('loading');
    setReadError('');
    readSaved()
      .then(data => {
        if (cancelled) return;
        savedRef.current = data;
        setSaved(data);
        setReadStatus('ready');
      })
      .catch(cause => {
        if (cancelled) return;
        setReadError(
          cause instanceof Error ? cause.message : 'Не вдалося прочитати дані.'
        );
        setReadStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [readAttempt]);

  // Запам’ятовуємо код студента (окремо від SavedData), щоб він пережив F5.
  useEffect(() => {
    saveStudentCode(studentCode);
  }, [studentCode]);

  // Якщо код студента відновлено після оновлення сторінки, одразу
  // завантажуємо каталог з ним. Без коду, або коли мережі немає,
  // лишаються локальні дані й повідомлення про помилку.
  const autoLoadedRef = useRef(false);
  useEffect(() => {
    if (autoLoadedRef.current) return;
    autoLoadedRef.current = true;
    if (studentCode.trim() !== '') {
      void refresh();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const editingLocked = readStatus !== 'ready' || busy;

  // edit → write: будуємо новий об’єкт, пишемо, і лише після успіху
  // оновлюємо спільний стан.
  async function persist(update: (current: SavedData) => SavedData): Promise<boolean> {
    if (readStatus !== 'ready' || busyRef.current) {
      return false;
    }
    busyRef.current = true;
    setBusy(true);
    setWriteError('');
    try {
      const next = update(savedRef.current);
      await writeSaved(next);
      savedRef.current = next;
      setSaved(next);
      return true;
    } catch {
      setWriteError('Не вдалося записати на пристрій. Спробуйте ще раз.');
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function toggleFavorite(id: number) {
    const turnOn = saved.favorites[id] !== true;
    void persist(current => withFavorite(current, id, turnOn));
  }

  function saveNote(id: number, text: string) {
    return persist(current => withNote(current, id, text));
  }

  function deleteNote(id: number) {
    return persist(current => withNote(current, id, ''));
  }

  async function handleReset() {
    // Явна дія користувача; видаляється лише власний ключ, не clear().
    try {
      await resetSaved();
      setConfirmReset(false);
      setReadAttempt(n => n + 1);
    } catch {
      setReadError('Не вдалося скинути збережений запис.');
    }
  }

  async function refresh(url = config.success, timeoutMs = 8000) {
    setLoading(true);
    setError('');
    try {
      const next = await loadCatalog(url, studentCode, timeoutMs);
      setResources(next);
      setHasLoaded(true);
    } catch (cause) {
      const message =
        cause instanceof Error && cause.name === 'AbortError'
          ? 'Перевищено час очікування (тайм-аут)'
          : cause instanceof Error
          ? cause.message
          : 'Запит не вдався';
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  function handleClearCode() {
    setStudentCode('');
    setError('');
  }

  function openDetails(id: number, from: Tab) {
    // Деталі відкриваємо лише після читання: інакше чернетка стартує порожньою.
    if (readStatus !== 'ready') return;
    setReturnTab(from);
    setSelectedId(id);
  }

  function closeDetails() {
    setSelectedId(null);
    setTab(returnTab);
  }

  const filteredResources = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return resources;
    return resources.filter(item => item.title.toLowerCase().includes(q));
  }, [resources, query]);

  const favoriteIds = useMemo(
    () =>
      Object.keys(saved.favorites)
        .map(Number)
        .sort((a, b) => a - b),
    [saved.favorites]
  );

  const favoriteResources = useMemo(
    () => resources.filter(item => saved.favorites[item.id] === true),
    [resources, saved.favorites]
  );

  // Обрані id, яких зараз немає в каталозі, — не стираємо, а пояснюємо.
  const missingFavoriteIds = useMemo(
    () => favoriteIds.filter(id => !resources.some(item => item.id === id)),
    [favoriteIds, resources]
  );

  const selected = useMemo(
    () => resources.find(item => item.id === selectedId) ?? null,
    [resources, selectedId]
  );

  // ===== Екран деталей =====
  if (selectedId !== null) {
    if (!selected) {
      return (
        <SafeAreaView style={styles.container}>
          <View style={styles.card}>
            <Text style={styles.title}>Ресурс зараз недоступний</Text>
            <Text style={styles.subtitle}>
              Ресурсу з id {selectedId} немає в поточному каталозі. Збережені
              для нього дані не видалено.
            </Text>
            <Pressable style={styles.button} onPress={closeDetails}>
              <Text style={styles.buttonText}>Назад</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      );
    }

    return (
      <SafeAreaView style={styles.container}>
        {writeError !== '' && <Text style={styles.errorText}>{writeError}</Text>}
        <ResourceDetails
          key={selected.id}
          resource={selected}
          savedNote={saved.notes[selected.id] ?? ''}
          disabled={editingLocked}
          onSave={text => saveNote(selected.id, text)}
          onDelete={() => deleteNote(selected.id)}
          onBack={closeDetails}
        />
      </SafeAreaView>
    );
  }

  // ===== Головні екрани =====
  const isCodeEmpty = !studentCode.trim();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.headerRow}>
        <Image
          source={require('./assets/icon.png')}
          style={styles.avatar}
          accessibilityLabel="Аватар програми"
        />
        <Text style={styles.header}>Каталог навчання (ЛР 8)</Text>
      </View>

      {readStatus === 'loading' && (
        <View style={styles.restoreBox}>
          <Text accessibilityLiveRegion="polite" style={styles.restoreText}>
            Відновлюємо дані…
          </Text>
        </View>
      )}

      {readStatus === 'error' && (
        <View style={styles.problemBox}>
          <Text style={styles.problemTitle}>Не вдалося відновити дані</Text>
          <Text style={styles.problemText}>
            {readError} Збережений запис не змінено й не замінено автоматично.
          </Text>
          <Pressable
            style={styles.button}
            onPress={() => setReadAttempt(n => n + 1)}
          >
            <Text style={styles.buttonText}>Повторити читання</Text>
          </Pressable>
          {!confirmReset ? (
            <Pressable
              style={styles.secondaryBtn}
              onPress={() => setConfirmReset(true)}
            >
              <Text style={styles.secondaryBtnText}>Скинути збережені дані…</Text>
            </Pressable>
          ) : (
            <>
              <Text style={styles.problemText}>
                Буде видалено всі збережені обрані ресурси й примітки цього
                застосунку. Дію не можна скасувати.
              </Text>
              <Pressable style={styles.dangerBtn} onPress={handleReset}>
                <Text style={styles.buttonText}>Так, скинути дані</Text>
              </Pressable>
              <Pressable
                style={styles.secondaryBtn}
                onPress={() => setConfirmReset(false)}
              >
                <Text style={styles.secondaryBtnText}>Скасувати</Text>
              </Pressable>
            </>
          )}
        </View>
      )}

      {writeError !== '' && <Text style={styles.errorText}>{writeError}</Text>}

      {/* Введення коду студента */}
      <View style={styles.authBox}>
        <TextInput
          value={studentCode}
          onChangeText={setStudentCode}
          placeholder="Індивідуальний код студента"
          secureTextEntry
          autoCapitalize="none"
          style={styles.input}
        />
        {studentCode.length > 0 && (
          <Pressable onPress={handleClearCode} style={styles.clearBtn}>
            <Text style={styles.clearBtnText}>Вийти</Text>
          </Pressable>
        )}
      </View>

      {isCodeEmpty && (
        <Text style={styles.hintText}>
          Введіть індивідуальний код від викладача, щоб увімкнути мережеве
          оновлення.
        </Text>
      )}

      {/* Перемикання екранів */}
      <View style={styles.tabs}>
        <Pressable
          onPress={() => setTab('catalog')}
          accessibilityRole="button"
          style={[styles.tab, tab === 'catalog' && styles.tabActive]}
        >
          <Text style={[styles.tabText, tab === 'catalog' && styles.tabTextActive]}>
            Каталог
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setTab('favorites')}
          accessibilityRole="button"
          style={[styles.tab, tab === 'favorites' && styles.tabActive]}
        >
          <Text
            style={[styles.tabText, tab === 'favorites' && styles.tabTextActive]}
          >
            Обране ({favoriteIds.length})
          </Text>
        </Pressable>
      </View>

      {tab === 'favorites' ? (
        <FlatList
          data={favoriteResources}
          keyExtractor={item => String(item.id)}
          ItemSeparatorComponent={() => <View style={styles.gap} />}
          ListEmptyComponent={
            missingFavoriteIds.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyTitle}>Обране порожнє</Text>
                <Text style={styles.infoText}>
                  Щоб додати ресурс, відкрийте вкладку «Каталог» і натисніть
                  «Додати в обране» на потрібній картці.
                </Text>
              </View>
            ) : null
          }
          renderItem={({ item }) => (
            <ResourceCard
              resource={item}
              isFavorite
              note={saved.notes[item.id]}
              disabled={editingLocked}
              onToggle={() => toggleFavorite(item.id)}
              onOpen={() => openDetails(item.id, 'favorites')}
            />
          )}
          ListFooterComponent={
            <View>
              {missingFavoriteIds.map(id => (
                <View key={id} style={[styles.missingCard, { marginTop: 10 }]}>
                  <Text style={styles.missingTitle}>Ресурс {id}</Text>
                  <Text style={styles.missingText}>
                    Ресурс зараз недоступний. Він є в обраному, але його немає в
                    поточному каталозі; збережені дані не видалено.
                  </Text>
                  {saved.notes[id] ? (
                    <Text style={styles.missingText}>
                      Примітка: {saved.notes[id]}
                    </Text>
                  ) : null}
                  <Pressable
                    style={[styles.secondaryBtn, { marginTop: 10 }]}
                    disabled={editingLocked}
                    onPress={() => toggleFavorite(id)}
                  >
                    <Text style={styles.secondaryBtnText}>Прибрати з обраного</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          }
        />
      ) : (
        <>
          {/* Кнопка оновлення та стани запиту */}
          <Pressable
            onPress={() => refresh()}
            disabled={loading || isCodeEmpty}
            style={[
              styles.button,
              (loading || isCodeEmpty) && styles.buttonDisabled,
            ]}
          >
            <Text style={styles.buttonText}>Оновити каталог</Text>
          </Pressable>

          {loading && (
            <Text accessibilityLiveRegion="polite" style={styles.statusText}>
              Завантаження даних із сервера...
            </Text>
          )}

          {!hasLoaded && !loading && (
            <Text style={styles.infoText}>
              Показано локальні запасні дані (до першого успішного
              завантаження).
            </Text>
          )}

          {error !== '' && (
            <Text style={styles.errorText}>
              Помилка: {error}. Попередні дані збережено ({resources.length} зап.).
            </Text>
          )}

          {/* Перемикач діагностики для тестування сценаріїв */}
          <Pressable
            onPress={() => setShowDiagnostics(v => !v)}
            style={styles.diagToggle}
          >
            <Text style={styles.diagToggleText}>
              {showDiagnostics ? 'Сховати діагностику' : 'Показати діагностику API'}
            </Text>
          </Pressable>

          {showDiagnostics && (
            <View style={styles.diagRow}>
              <Pressable
                style={styles.diagBtn}
                onPress={() => refresh(config.empty)}
                disabled={loading || isCodeEmpty}
              >
                <Text style={styles.diagBtnText}>/empty</Text>
              </Pressable>
              <Pressable
                style={styles.diagBtn}
                onPress={() => refresh(config.invalid)}
                disabled={loading || isCodeEmpty}
              >
                <Text style={styles.diagBtnText}>/invalid</Text>
              </Pressable>
              <Pressable
                style={styles.diagBtn}
                onPress={() => refresh(config.error)}
                disabled={loading || isCodeEmpty}
              >
                <Text style={styles.diagBtnText}>/error</Text>
              </Pressable>
              <Pressable
                style={styles.diagBtn}
                onPress={() => refresh(config.slow, 500)}
                disabled={loading || isCodeEmpty}
              >
                <Text style={styles.diagBtnText}>/slow (500ms)</Text>
              </Pressable>
            </View>
          )}

          {/* Поле пошуку */}
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Пошук за назвою..."
            style={styles.searchInput}
          />

          {/* Повідомлення про порожній список */}
          {hasLoaded && resources.length === 0 && !loading ? (
            <Text style={styles.emptyText}>
              Сервер повернув порожній каталог (0 записів).
            </Text>
          ) : filteredResources.length === 0 ? (
            <Text style={styles.emptyText}>
              За пошуковим запитом «{query}» збігів не знайдено.
            </Text>
          ) : (
            <FlatList
              data={filteredResources}
              keyExtractor={item => String(item.id)}
              ItemSeparatorComponent={() => <View style={styles.gap} />}
              renderItem={({ item }) => (
                <ResourceCard
                  resource={item}
                  isFavorite={saved.favorites[item.id] === true}
                  note={saved.notes[item.id]}
                  disabled={editingLocked}
                  onToggle={() => toggleFavorite(item.id)}
                  onOpen={() => openDetails(item.id, 'catalog')}
                />
              )}
            />
          )}
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f6fa',
    padding: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 10,
  },
  header: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1e272e',
  },
  authBox: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 6,
  },
  input: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#dcdde1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  clearBtn: {
    backgroundColor: '#e84118',
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  clearBtnText: {
    color: '#fff',
    fontWeight: '600',
  },
  hintText: {
    fontSize: 12,
    color: '#718093',
    marginBottom: 8,
  },
  button: {
    backgroundColor: '#273c75',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 8,
  },
  buttonDisabled: {
    backgroundColor: '#a4b0be',
  },
  buttonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 15,
  },
  statusText: {
    color: '#0097e6',
    fontWeight: '600',
    marginBottom: 6,
  },
  infoText: {
    color: '#57606f',
    fontSize: 13,
    marginBottom: 6,
  },
  errorText: {
    color: '#c23616',
    backgroundColor: '#ffeaa7',
    padding: 8,
    borderRadius: 6,
    fontSize: 13,
    marginBottom: 8,
  },
  diagToggle: {
    alignSelf: 'flex-start',
    marginBottom: 8,
  },
  diagToggleText: {
    color: '#40739e',
    fontSize: 12,
    textDecorationLine: 'underline',
  },
  diagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  diagBtn: {
    backgroundColor: '#dcdde1',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  diagBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2f3640',
  },
  searchInput: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#dcdde1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
  },
  emptyText: {
    textAlign: 'center',
    color: '#718093',
    marginTop: 20,
    fontSize: 15,
  },
  listItem: {
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e1e2e6',
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#2f3640',
    flex: 1,
    marginRight: 8,
  },
  itemMeta: {
    fontSize: 13,
    color: '#718093',
  },
  card: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#dcdde1',
  },
  badge: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0097e6',
    marginBottom: 4,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1e272e',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 15,
    color: '#57606f',
    marginBottom: 16,
  },
  favActive: {
    backgroundColor: '#e1b12c',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 12,
    marginBottom: 6,
    color: '#2f3640',
  },
  noteInput: {
    backgroundColor: '#f5f6fa',
    borderWidth: 1,
    borderColor: '#dcdde1',
    borderRadius: 8,
    padding: 10,
    minHeight: 80,
    textAlignVertical: 'top',
    marginBottom: 16,
  },
  secondaryBtn: {
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#273c75',
  },
  secondaryBtnText: {
    color: '#273c75',
    fontWeight: '600',
  },
  tabs: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  tab: {
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#273c75',
    backgroundColor: '#fff',
  },
  tabActive: {
    backgroundColor: '#273c75',
  },
  tabText: {
    color: '#273c75',
    fontWeight: '600',
  },
  tabTextActive: {
    color: '#fff',
  },
  restoreBox: {
    backgroundColor: '#dff3ff',
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
  },
  restoreText: {
    color: '#0c5a86',
    fontWeight: '600',
  },
  problemBox: {
    backgroundColor: '#ffeaa7',
    borderRadius: 8,
    padding: 12,
    marginBottom: 10,
  },
  problemTitle: {
    color: '#c23616',
    fontWeight: '700',
    marginBottom: 4,
  },
  problemText: {
    color: '#2f3640',
    marginBottom: 8,
  },
  dangerBtn: {
    backgroundColor: '#c23616',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 8,
  },
  gap: {
    height: 10,
  },
  missingCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e1b12c',
  },
  missingTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
  },
  missingText: {
    fontSize: 15,
    color: '#4B5563',
    marginTop: 4,
  },
  emptyBox: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginTop: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 6,
  },
});
