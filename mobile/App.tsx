import React, { useState, useMemo } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  Pressable,
  FlatList,
  StyleSheet,
} from 'react-native';
import config from './src/api-config.json';
import { loadCatalog } from './src/lib/api';
import type { Resource } from './src/types';
import { initialResources } from './src/data/resources';

export default function App() {
  const [resources, setResources] = useState<Resource[]>(initialResources);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [hasLoaded, setHasLoaded] = useState(false);
  const [studentCode, setStudentCode] = useState('');
  const [showDiagnostics, setShowDiagnostics] = useState(false);

  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [notes, setNotes] = useState<Record<number, string>>({});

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

  function toggleFavorite(id: number) {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function updateNote(id: number, text: string) {
    setNotes((prev) => ({ ...prev, [id]: text }));
  }

  const filteredResources = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return resources;
    return resources.filter((item) => item.title.toLowerCase().includes(q));
  }, [resources, query]);

  const selected = useMemo(
    () => resources.find((item) => item.id === selectedId) ?? null,
    [resources, selectedId]
  );

  // Екран деталей
  if (selectedId !== null) {
    if (!selected) {
      return (
        <SafeAreaView style={styles.container}>
          <View style={styles.card}>
            <Text style={styles.title}>Ресурс не знайдено</Text>
            <Text style={styles.subtitle}>
              Вибраний ресурс відсутній у поточному списку каталогу.
            </Text>
            <Pressable style={styles.button} onPress={() => setSelectedId(null)}>
              <Text style={styles.buttonText}>Назад до каталогу</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      );
    }

    const isFav = favorites.includes(selected.id);
    const currentNote = notes[selected.id] ?? '';

    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.card}>
          <Text style={styles.badge}>ID: {selected.id}</Text>
          <Text style={styles.title}>{selected.title}</Text>
          <Text style={styles.subtitle}>Тривалість: {selected.minutes} хв</Text>

          <Pressable
            style={[styles.button, isFav && styles.favActive]}
            onPress={() => toggleFavorite(selected.id)}
          >
            <Text style={styles.buttonText}>
              {isFav ? '★ В обраному' : '☆ Додати в обране'}
            </Text>
          </Pressable>

          <Text style={styles.label}>Примітка до ресурсу:</Text>
          <TextInput
            style={styles.noteInput}
            value={currentNote}
            onChangeText={(text) => updateNote(selected.id, text)}
            placeholder="Введіть власну примітку..."
            multiline
          />

          <Pressable style={styles.secondaryBtn} onPress={() => setSelectedId(null)}>
            <Text style={styles.secondaryBtnText}>← Назад до списку</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  // Головний екран каталогу
  const isCodeEmpty = !studentCode.trim();

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.header}>Каталог навчання (ЛР 7)</Text>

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
          Введіть індивідуальний код від викладача, щоб увімкнути мережеве оновлення.
        </Text>
      )}

      {/* Кнопка оновлення та стани запиту */}
      <Pressable
        onPress={() => refresh()}
        disabled={loading || isCodeEmpty}
        style={[styles.button, (loading || isCodeEmpty) && styles.buttonDisabled]}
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
          Показано локальні запасні дані (до першого успішного завантаження).
        </Text>
      )}

      {error !== '' && (
        <Text style={styles.errorText}>
          Помилка: {error}. Попередні дані збережено ({resources.length} зап.).
        </Text>
      )}

      {/* Перемикач діагностики для тестування сценаріїв */}
      <Pressable
        onPress={() => setShowDiagnostics((v) => !v)}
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
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => {
            const isFav = favorites.includes(item.id);
            const hasNote = Boolean(notes[item.id]?.trim());
            return (
              <Pressable
                style={styles.listItem}
                onPress={() => setSelectedId(item.id)}
              >
                <View style={styles.itemHeader}>
                  <Text style={styles.itemTitle}>
                    #{item.id} {item.title}
                  </Text>
                  <Text style={styles.itemMeta}>
                    {isFav ? '★ ' : ''}
                    {hasNote ? '📝 ' : ''}
                    {item.minutes} хв
                  </Text>
                </View>
              </Pressable>
            );
          }}
        />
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
  header: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 12,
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
});
