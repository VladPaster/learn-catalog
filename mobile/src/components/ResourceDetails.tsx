import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
} from 'react-native';
import { validateNote } from '../lib/note';
import type { Resource } from '../types';

type ResourceDetailsProps = {
  resource: Resource;
  savedNote: string;
  disabled: boolean; // триває читання або запис
  onSave: (text: string) => Promise<boolean>;
  onDelete: () => Promise<boolean>;
  onBack: () => void;
};

export default function ResourceDetails(props: ResourceDetailsProps) {
  // Чернетка живе лише в цьому компоненті; збережена примітка — у стані App
  // і в AsyncStorage.
  const [draft, setDraft] = useState(props.savedNote);
  const [message, setMessage] = useState('');

  async function handleSave() {
    // Правило примітки живе в одному місці — validateNote (src/lib/note.ts).
    let cleaned: string;
    try {
      cleaned = validateNote(draft);
    } catch (cause) {
      // Помилка правила: показуємо повідомлення і НЕ викликаємо onSave.
      setMessage(
        cause instanceof Error ? cause.message : 'Некоректна примітка.'
      );
      return;
    }
    const ok = await props.onSave(cleaned);
    if (ok) {
      setDraft(cleaned);
      setMessage('Збережено на пристрої');
    } else {
      setMessage('Не вдалося зберегти. Чернетку залишено, спробуйте ще раз.');
    }
  }

  async function handleDelete() {
    const ok = await props.onDelete();
    if (ok) {
      setDraft('');
      setMessage('Примітку видалено з пристрою');
    } else {
      setMessage('Не вдалося видалити. Спробуйте ще раз.');
    }
  }

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.container}
    >
      <Pressable
        onPress={props.onBack}
        style={styles.backButton}
        accessibilityRole="button"
      >
        <Text style={styles.backText}>Назад</Text>
      </Pressable>

      <Text style={styles.title}>{props.resource.title}</Text>
      <Text style={styles.meta}>{props.resource.minutes} хв</Text>

      <Text style={styles.label}>Власна примітка (1–120 символів)</Text>
      <TextInput
        value={draft}
        onChangeText={text => {
          setDraft(text);
          setMessage('');
        }}
        editable={!props.disabled}
        multiline
        accessibilityLabel="Власна примітка"
        style={[styles.input, props.disabled && styles.disabled]}
      />

      <Pressable
        onPress={handleSave}
        disabled={props.disabled}
        style={[styles.saveButton, props.disabled && styles.disabled]}
        accessibilityRole="button"
      >
        <Text style={styles.saveText}>Зберегти примітку</Text>
      </Pressable>

      {props.savedNote !== '' && (
        <Pressable
          onPress={handleDelete}
          disabled={props.disabled}
          style={[styles.deleteButton, props.disabled && styles.disabled]}
          accessibilityRole="button"
        >
          <Text style={styles.deleteText}>Видалити примітку</Text>
        </Pressable>
      )}

      <Text accessibilityLiveRegion="polite" style={styles.message}>
        {message}
      </Text>

      <Text style={styles.label}>Збережена примітка:</Text>
      <Text style={styles.saved}>
        {props.savedNote === '' ? 'Ще немає примітки' : props.savedNote}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingBottom: 24 },
  backButton: {
    minHeight: 48,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignSelf: 'flex-start',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#4F46E5',
    marginBottom: 16,
  },
  backText: { fontSize: 16, color: '#4F46E5' },
  title: { fontSize: 26, fontWeight: '700', color: '#1F2937' },
  meta: { fontSize: 18, color: '#4B5563', marginTop: 4, marginBottom: 16 },
  label: { fontSize: 16, color: '#1F2937', marginBottom: 6, marginTop: 8 },
  input: {
    borderWidth: 1,
    borderColor: '#6B7280',
    borderRadius: 8,
    padding: 10,
    fontSize: 16,
    minHeight: 100,
    textAlignVertical: 'top',
    backgroundColor: '#FFFFFF',
    color: '#111827',
  },
  disabled: { opacity: 0.4 },
  saveButton: {
    backgroundColor: '#4F46E5',
    minHeight: 48,
    marginTop: 12,
    justifyContent: 'center',
    borderRadius: 8,
  },
  saveText: { fontSize: 16, color: '#FFFFFF', textAlign: 'center' },
  deleteButton: {
    minHeight: 48,
    marginTop: 8,
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#B91C1C',
  },
  deleteText: { fontSize: 16, color: '#B91C1C', textAlign: 'center' },
  message: { fontSize: 16, color: '#1F2937', marginTop: 10 },
  saved: { fontSize: 16, color: '#4B5563' },
});
