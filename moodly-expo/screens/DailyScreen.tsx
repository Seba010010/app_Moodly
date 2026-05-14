import React, { useState, useRef, useEffect } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Animated,
  Modal,
  FlatList,
  ActivityIndicator,
  ScrollView,
  Dimensions,
} from 'react-native';
import { useToast } from '../app/components/Toast';
import { Feather } from '@expo/vector-icons';
import SwipeCard, { SwipeCardHandle } from '../components/SwipeCard';
import { ensureAuth, postEntry, getCards, flushQueue, getEntriesForUser, Card, clearAuth } from '../app/api';
import { useTheme } from '../app/ThemeContext';
import CategoryFilter, { getCategoryColor } from '../components/CategoryFilter';

const { width, height } = Dimensions.get('window');

const demoCards = [
  'Me sentí productivo',
  'Hice ejercicio',
  'Comí sano',
  'Me sentí ansioso',
  'Tuve una buena noche de sueño',
];

// Celebration confetti colors
const CONFETTI_COLORS = ['#4F46E5', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];

export default function DailyScreen() {
  const [cards, setCards] = useState<string[]>(demoCards);
  const [yesCount, setYesCount] = useState<number>(0);
  const cardRef = useRef<SwipeCardHandle | null>(null);
  const [lastSwipe, setLastSwipe] = useState<null | { card: string; index: number; direction: 'left' | 'right' }>(null);
  const [showUndo, setShowUndo] = useState(false);
  const undoTimerRef = useRef<number | null>(null);

  // animated scales for action buttons (pulse)
  const leftScale = useRef(new Animated.Value(1)).current;
  const rightScale = useRef(new Animated.Value(1)).current;
  const stackAnim = useRef(new Animated.Value(1)).current;

  const cardMapRef = useRef<Card[]>([]); // keep server card objects (id,text)

  // History modal state
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState<any[] | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [selectedHistoryDate, setSelectedHistoryDate] = useState<string | null>(null);

  // Stats screen state
  const [selectedCategory, setSelectedCategory] = useState('todos');
  const [filteredCards, setFilteredCards] = useState<string[]>(demoCards);

  // Celebration animation
  const [showCelebration, setShowCelebration] = useState(false);
  const confettiAnims = useRef(
    Array(20).fill(null).map(() => ({
      x: new Animated.Value(Math.random() * width),
      y: new Animated.Value(-50),
      rotate: new Animated.Value(0),
      scale: new Animated.Value(1),
    }))
  ).current;

  const { theme, isDark } = useTheme();

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    };
  }, []);

  // animate stack when cards change
  useEffect(() => {
    stackAnim.setValue(0);
    Animated.timing(stackAnim, { toValue: 1, duration: 300, useNativeDriver: true }).start();
  }, [cards.length]);

  // mount: ensure auth and load cards
  useEffect(() => {
    (async () => {
      try {
        await ensureAuth();
      } catch (e) {
        console.warn('auth error', e);
      }

      try {
        const serverCards = await getCards();
        if (serverCards && serverCards.length) {
          cardMapRef.current = serverCards;
          setCards(serverCards.map((c) => c.text));
          setFilteredCards(serverCards.map((c) => c.text));
        }
      } catch (e) {
        console.warn('failed load cards', e);
      }
    })();
  }, []);

  // Filter cards when category changes
  useEffect(() => {
    console.log('Filtering by category:', selectedCategory);
    console.log('Available cards:', cardMapRef.current.length);
    console.log('Cards with tags:', cardMapRef.current.map(c => ({ text: c.text.substring(0, 20), tag: c.tag })));

    if (selectedCategory === 'todos') {
      setFilteredCards(cards);
      console.log('Showing all cards:', cards.length);
    } else {
      const filtered = cardMapRef.current
        .filter((c) => c.tag === selectedCategory)
        .map((c) => c.text);
      setFilteredCards(filtered);
      console.log('Filtered cards for', selectedCategory, ':', filtered.length);
    }
  }, [selectedCategory, cards]);

  function pressIn(anim: Animated.Value) {
    Animated.spring(anim, { toValue: 0.92, useNativeDriver: true }).start();
  }

  function pressOut(anim: Animated.Value) {
    Animated.spring(anim, { toValue: 1, useNativeDriver: true }).start();
  }

  function reset() {
    setCards(demoCards);
    setYesCount(0);
    setLastSwipe(null);
    setShowUndo(false);
    setShowCelebration(false);
    cardMapRef.current = [];
  }

  function triggerCelebration() {
    setShowCelebration(true);

    // Reset all confetti positions
    confettiAnims.forEach((anim) => {
      anim.x.setValue(Math.random() * width);
      anim.y.setValue(-50);
      anim.rotate.setValue(0);
      anim.scale.setValue(0.5 + Math.random() * 0.5);
    });

    // Animate confetti falling
    Animated.parallel(
      confettiAnims.map((anim, index) =>
        Animated.parallel([
          Animated.timing(anim.y, {
            toValue: height + 50,
            duration: 2000 + Math.random() * 1000,
            delay: index * 50,
            useNativeDriver: true,
          }),
          Animated.timing(anim.rotate, {
            toValue: 360 * (2 + Math.random() * 3),
            duration: 2500 + Math.random() * 1000,
            delay: index * 50,
            useNativeDriver: true,
          }),
        ])
      )
    ).start(() => {
      setTimeout(() => setShowCelebration(false), 500);
    });
  }

  function undo() {
    if (lastSwipe) {
      setCards((prev) => [lastSwipe.card, ...prev]);
      setFilteredCards((prev) => [lastSwipe.card, ...prev]);
      if (lastSwipe.direction === 'right') setYesCount((c) => Math.max(0, c - 1));
      setLastSwipe(null);
      setShowUndo(false);
      if (undoTimerRef.current) {
        clearTimeout(undoTimerRef.current);
        undoTimerRef.current = null;
      }
    }
  }
  const toast = useToast();

  async function openHistory() {
    setShowHistory(true);
    setLoadingHistory(true);
    try {
      const [entries, allCards] = await Promise.all([
        getEntriesForUser(),
        getCards(),
      ]);
      // Create a map of card_id -> card text
      const cardMap = new Map(allCards.map(c => [c.id, c.text]));

      // Group entries by date and merge answers
      const entriesByDate = new Map<string, any>();

      entries.forEach((entry: any) => {
        const date = entry.date;
        if (!entriesByDate.has(date)) {
          entriesByDate.set(date, {
            id: entry.id,
            date: entry.date,
            answers: [],
            notes: entry.notes || '',
            score: 0,
          });
        }

        const dayEntry = entriesByDate.get(date);
        // Merge answers from this entry
        if (entry.answers) {
          dayEntry.answers.push(...entry.answers);
        }
        // Concatenate notes if any
        if (entry.notes && !dayEntry.notes.includes(entry.notes)) {
          dayEntry.notes = dayEntry.notes ? `${dayEntry.notes}\n${entry.notes}` : entry.notes;
        }
      });

      // Calculate score for each day (% of positive answers)
      const enrichedEntries = Array.from(entriesByDate.values()).map((dayEntry) => {
        const totalAnswers = dayEntry.answers.length;
        const positiveAnswers = dayEntry.answers.filter((a: any) => a.value).length;
        const score = totalAnswers > 0 ? positiveAnswers / totalAnswers : 0;

        return {
          ...dayEntry,
          score,
          answersWithNames: dayEntry.answers.map((ans: any) => ({
            ...ans,
            cardText: cardMap.get(ans.card_id) || 'Tarjeta desconocida',
          })),
        };
      }).sort((a, b) => b.date.localeCompare(a.date)); // Sort by date descending

      setHistory(enrichedEntries);
      // Auto-select the most recent date
      if (enrichedEntries.length > 0) {
        setSelectedHistoryDate(enrichedEntries[0].date);
      }
    } catch (e) {
      console.warn('getEntries failed', e);
      toast.show('No se pudo obtener el historial.');
    } finally {
      setLoadingHistory(false);
    }
  }

  async function handleFlush() {
    try {
      const r = await flushQueue();
      toast.show(`Elementos enviados: ${r.flushed}`);
    } catch (e) {
      console.warn('flush failed', e);
      toast.show('No se pudo forzar el envío.');
    }
  }

  async function handleReAuth() {
    try {
      await clearAuth();
      await ensureAuth();
      toast.show('Autenticación renovada exitosamente');
    } catch (e) {
      console.warn('reauth failed', e);
      toast.show('Error al renovar autenticación');
    }
  }

  function handleSwipe(direction: 'left' | 'right') {
    if (!filteredCards.length) return;

    // Find the card object from cardMapRef that matches the first filteredCard
    const currentCardText = filteredCards[0];
    const cardIndex = cardMapRef.current.findIndex(c => c.text === currentCardText);
    const removedObj = cardIndex >= 0 ? cardMapRef.current[cardIndex] : null;
    const cardIdForApi = removedObj ? removedObj.id : 1;

    // Remove from both cards and filteredCards
    setCards((prev) => {
      const newCards = prev.filter(c => c !== currentCardText);
      return newCards;
    });

    setFilteredCards((prev) => {
      const removed = prev[0];
      const rest = prev.slice(1);
      setLastSwipe({ card: removed, index: 0, direction });
      setShowUndo(true);
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      undoTimerRef.current = window.setTimeout(() => {
        setShowUndo(false);
        undoTimerRef.current = null;
        setLastSwipe(null);
      }, 3000);
      if (direction === 'right') setYesCount((c) => c + 1);

      // Remove from cardMapRef as well
      if (cardIndex >= 0) {
        cardMapRef.current = [
          ...cardMapRef.current.slice(0, cardIndex),
          ...cardMapRef.current.slice(cardIndex + 1)
        ];
      }

      // Trigger celebration when completing all cards
      if (rest.length === 0) {
        setTimeout(() => triggerCelebration(), 300);
      }

      return rest;
    });

    (async () => {
      try {
        const res = await postEntry({
          date: new Date().toISOString().slice(0, 10),
          answers: [{ card_id: cardIdForApi, value: direction === 'right' }],
        });
        if (res && (res as any).queued) {
          toast.show('Guardado localmente — se enviará cuando haya conexión.');
        } else {
          toast.show('Enviado — tu respuesta se guardó correctamente.');
        }
      } catch (e) {
        console.warn('postEntry failed', e);
        toast.show('No se pudo enviar la respuesta. Se intentará luego.');
      }
    })();
  }



  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.headerContainer}>
        <Text style={[styles.header, { color: theme.text }]}>Moodly</Text>
      </View>

      {showUndo && (
        <View
          style={[styles.undoBannerInline, { backgroundColor: isDark ? '#1E293B' : '#111827' }]}
        >
          <Text style={styles.undoText}>Acción realizada</Text>
          <TouchableOpacity style={styles.undoButton} onPress={undo}>
            <Text style={styles.undoButtonText}>Deshacer</Text>
          </TouchableOpacity>
        </View>
      )}

      <CategoryFilter
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
      />

      <View style={styles.cardContainer}>
        {filteredCards.length > 1 && (
          <Animated.View
            style={{
              position: 'absolute',
              width: '96%',
              transform: [
                { scale: stackAnim.interpolate({ inputRange: [0, 1], outputRange: [0.94, 0.98] }) },
                { translateY: stackAnim.interpolate({ inputRange: [0, 1], outputRange: [12, 4] }) },
                { rotate: stackAnim.interpolate({ inputRange: [0, 1], outputRange: ['-6deg', '-2deg'] }) },
              ],
              opacity: stackAnim.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0.98] }),
            }}
          >
            <SwipeCard text={filteredCards[1]} interactive={false} cardStyle={{ width: '100%' }} />
          </Animated.View>
        )}

        {filteredCards.length > 0 ? (
          <SwipeCard key={filteredCards[0]} ref={cardRef} text={filteredCards[0]} onSwipe={handleSwipe} cardStyle={{ width: '96%' }} />
        ) : (
          <View style={[styles.empty, { backgroundColor: theme.cardBackground }]}>
            <View style={styles.celebrationIcon}>
              <Feather name="check-circle" size={64} color="#10B981" />
            </View>
            <Text style={[styles.emptyText, { color: theme.text }]}>¡Listo por hoy! 🎉</Text>
            <Text style={[styles.subText, { color: theme.textSecondary }]}>
              {yesCount > 0
                ? `${yesCount} respuestas positivas`
                : 'Has completado todas las tarjetas'
              }
            </Text>
          </View>
        )}

        {/* Confetti particles */}
        {showCelebration && confettiAnims.map((anim, index) => (
          <Animated.View
            key={index}
            pointerEvents="none"
            style={{
              position: 'absolute',
              width: 12,
              height: 12,
              borderRadius: index % 2 === 0 ? 6 : 2,
              backgroundColor: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
              transform: [
                { translateX: anim.x },
                { translateY: anim.y },
                {
                  rotate: anim.rotate.interpolate({
                    inputRange: [0, 360],
                    outputRange: ['0deg', '360deg'],
                  })
                },
                { scale: anim.scale },
              ],
            }}
          />
        ))}
      </View>

      <View style={styles.actionRow}>
        <Animated.View style={{ transform: [{ scale: leftScale }] }}>
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: theme.cardBackground, shadowColor: theme.shadow }]}
            onPressIn={() => pressIn(leftScale)}
            onPressOut={() => pressOut(leftScale)}
            onPress={() => cardRef.current && cardRef.current.swipeLeft()}
          >
            <Feather name="x" size={28} color="#EF4444" />
          </TouchableOpacity>
        </Animated.View>

        <Animated.View style={{ transform: [{ scale: rightScale }] }}>
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: theme.cardBackground, shadowColor: theme.shadow }]}
            onPressIn={() => pressIn(rightScale)}
            onPressOut={() => pressOut(rightScale)}
            onPress={() => cardRef.current && cardRef.current.swipeRight()}
          >
            <Feather name="heart" size={26} color="#7C3AED" />
          </TouchableOpacity>
        </Animated.View>
      </View>

      <View style={styles.controls}>


        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <TouchableOpacity style={[styles.resetButton, { backgroundColor: '#10B981', flex: 1 }]} onPress={openHistory}>
            <Text style={styles.resetText}>Historial</Text>
          </TouchableOpacity>
        </View>



        <Text style={styles.progress}>{`${cards.length} tarjetas restantes`}</Text>
      </View>

      <Modal visible={showHistory} animationType="slide" onRequestClose={() => setShowHistory(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#F8F9FF' }}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Historial</Text>
            <TouchableOpacity onPress={() => setShowHistory(false)}>
              <Feather name="x" size={24} color="#333" />
            </TouchableOpacity>
          </View>

          {loadingHistory ? (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
              <ActivityIndicator size="large" color="#4F46E5" />
            </View>
          ) : history && history.length > 0 ? (
            <ScrollView contentContainerStyle={{ padding: 16 }}>
              {/* Date selector grid */}
              <Text style={styles.sectionTitle}>Selecciona un día</Text>
              <View style={styles.dateGrid}>
                {history.map((item: any) => {
                  const isSelected = selectedHistoryDate === item.date;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[styles.dateButton, isSelected && styles.dateButtonSelected]}
                      onPress={() => setSelectedHistoryDate(item.date)}
                    >
                      <Text style={[styles.dateButtonDay, isSelected && styles.dateButtonDaySelected]}>
                        {new Date(item.date + 'T00:00:00').getDate()}
                      </Text>
                      <Text style={[styles.dateButtonMonth, isSelected && styles.dateButtonMonthSelected]}>
                        {new Date(item.date + 'T00:00:00').toLocaleDateString('es', { month: 'short' })}
                      </Text>
                      {item.score !== undefined && (
                        <View style={[styles.dateBadge, { backgroundColor: item.score >= 0.5 ? '#10B981' : '#F59E0B' }]} />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Selected day detail */}
              {selectedHistoryDate && (() => {
                const selectedEntry = history.find((h: any) => h.date === selectedHistoryDate);
                if (!selectedEntry) return null;

                return (
                  <View style={styles.selectedEntryCard}>
                    <View style={styles.historyHeader}>
                      <Text style={styles.historyDate}>
                        {new Date(selectedEntry.date + 'T00:00:00').toLocaleDateString('es', {
                          weekday: 'long',
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric'
                        })}
                      </Text>
                      {selectedEntry.score !== undefined && (
                        <View style={styles.scoreTag}>
                          <Text style={styles.scoreText}>{Math.round(selectedEntry.score * 100)}%</Text>
                        </View>
                      )}
                    </View>

                    {selectedEntry.answersWithNames && selectedEntry.answersWithNames.length > 0 ? (
                      <View style={styles.answersContainer}>
                        {selectedEntry.answersWithNames.map((ans: any, idx: number) => (
                          <View key={idx} style={styles.answerRow}>
                            <View style={[styles.answerIcon, ans.value ? styles.positiveIcon : styles.negativeIcon]}>
                              <Feather name={ans.value ? "check" : "x"} size={14} color="#fff" />
                            </View>
                            <Text style={styles.answerText}>{ans.cardText}</Text>
                          </View>
                        ))}
                      </View>
                    ) : (
                      <Text style={styles.noAnswers}>Sin respuestas registradas</Text>
                    )}

                    {selectedEntry.notes ? (
                      <View style={styles.notesContainer}>
                        <Feather name="edit-3" size={14} color="#666" />
                        <Text style={styles.notesText}>{selectedEntry.notes}</Text>
                      </View>
                    ) : null}
                  </View>
                );
              })()}
            </ScrollView>
          ) : (
            <View style={styles.emptyHistory}>
              <Feather name="calendar" size={48} color="#ccc" />
              <Text style={styles.emptyHistoryText}>Aún no tienes entradas</Text>
              <Text style={styles.emptyHistorySubtext}>Completa tu primera tarjeta para comenzar</Text>
            </View>
          )}
        </SafeAreaView>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
  },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  header: {
    fontSize: 24,
    fontWeight: '700',
  },
  settingsButton: {
    padding: 8,
  },
  cardContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  empty: {
    width: '100%',
    padding: 28,
    borderRadius: 12,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '700',
  },
  subText: {
    marginTop: 8,
  },
  celebrationIcon: {
    marginBottom: 16,
  },
  controls: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  resetButton: {
    backgroundColor: '#4F46E5',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    marginBottom: 8,
  },
  resetText: {
    color: '#fff',
    fontWeight: '600',
  },
  progress: {
    color: '#333',
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    paddingVertical: 12,
  },
  actionButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  actionText: {
    fontSize: 28,
  },
  undoBanner: {
    position: 'absolute',
    bottom: 110,
    left: 20,
    right: 20,
    backgroundColor: '#111827',
    padding: 12,
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  undoText: {
    color: '#fff',
  },
  undoButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#fff',
    borderRadius: 6,
    marginLeft: 10,
  },
  undoButtonText: {
    color: '#111827',
    fontWeight: '600',
  },
  undoBannerInline: {
    marginBottom: 12,
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#333',
  },
  historyCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  historyDate: {
    fontSize: 16,
    fontWeight: '700',
    color: '#333',
  },
  scoreTag: {
    backgroundColor: '#4F46E5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  scoreText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  answersContainer: {
    gap: 8,
  },
  answerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  answerIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  positiveIcon: {
    backgroundColor: '#10B981',
  },
  negativeIcon: {
    backgroundColor: '#EF4444',
  },
  answerText: {
    flex: 1,
    fontSize: 14,
    color: '#333',
  },
  noAnswers: {
    fontSize: 14,
    color: '#999',
    fontStyle: 'italic',
  },
  notesContainer: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  notesText: {
    flex: 1,
    fontSize: 13,
    color: '#666',
    lineHeight: 18,
  },
  emptyHistory: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyHistoryText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginTop: 16,
  },
  emptyHistorySubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#666',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  dateGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  dateButton: {
    width: 70,
    height: 70,
    backgroundColor: '#fff',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#E5E7EB',
    position: 'relative',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  dateButtonSelected: {
    backgroundColor: '#4F46E5',
    borderColor: '#4F46E5',
  },
  dateButtonDay: {
    fontSize: 24,
    fontWeight: '700',
    color: '#333',
  },
  dateButtonDaySelected: {
    color: '#fff',
  },
  dateButtonMonth: {
    fontSize: 11,
    color: '#666',
    textTransform: 'capitalize',
    marginTop: 2,
  },
  dateButtonMonthSelected: {
    color: '#E0E7FF',
  },
  dateBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  selectedEntryCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
});
