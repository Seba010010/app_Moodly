import React, { useState, useEffect } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  View,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import CalendarHeatmap from '../components/CalendarHeatmap';
import { getEntriesForUser } from '../app/api';

interface StatsData {
  totalEntries: number;
  currentStreak: number;
  longestStreak: number;
  averageScore: number;
  mostActiveDay: string;
}

export default function StatsScreen() {
  const [loading, setLoading] = useState(true);
  const [heatmapData, setHeatmapData] = useState<Array<{ date: string; count: number }>>([]);
  const [stats, setStats] = useState<StatsData>({
    totalEntries: 0,
    currentStreak: 0,
    longestStreak: 0,
    averageScore: 0,
    mostActiveDay: 'N/A',
  });

  useEffect(() => {
    loadStats();
  }, []);

  async function loadStats() {
    try {
      const entries = await getEntriesForUser();

      // Process entries for heatmap
      const dateCount = new Map<string, number>();
      entries.forEach((entry: any) => {
        const count = dateCount.get(entry.date) || 0;
        dateCount.set(entry.date, count + 1);
      });

      const heatData = Array.from(dateCount.entries()).map(([date, count]) => ({
        date,
        count,
      }));

      setHeatmapData(heatData);

      // Calculate stats
      const totalEntries = entries.length;

      // Calculate streaks
      const sortedDates = Array.from(new Set(entries.map((e: any) => e.date))).sort() as string[];
      let currentStreak = 0;
      let longestStreak = 0;
      let tempStreak = 0;

      const today = new Date().toISOString().split('T')[0];
      const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

      for (let i = sortedDates.length - 1; i >= 0; i--) {
        if (i === sortedDates.length - 1) {
          if (sortedDates[i] === today || sortedDates[i] === yesterday) {
            tempStreak = 1;
            currentStreak = 1;
          }
        } else {
          const current = new Date(sortedDates[i + 1] as string);
          const prev = new Date(sortedDates[i] as string);
          const diff = Math.floor((current.getTime() - prev.getTime()) / 86400000);

          if (diff === 1) {
            tempStreak++;
            if (i === sortedDates.length - 2 || currentStreak > 0) {
              currentStreak = tempStreak;
            }
          } else {
            if (tempStreak > longestStreak) {
              longestStreak = tempStreak;
            }
            tempStreak = 1;
          }
        }
      }

      if (tempStreak > longestStreak) {
        longestStreak = tempStreak;
      }

      // Most active day
      let maxCount = 0;
      let mostActiveDay = 'N/A';
      dateCount.forEach((count, date) => {
        if (count > maxCount) {
          maxCount = count;
          mostActiveDay = date;
        }
      });

      // Average score (if you have score in entries)
      const averageScore = entries.reduce((sum: number, e: any) => sum + (e.score || 0), 0) / (entries.length || 1);

      setStats({
        totalEntries,
        currentStreak,
        longestStreak,
        averageScore: Math.round(averageScore * 10) / 10,
        mostActiveDay,
      });
    } catch (e) {
      console.warn('loadStats failed', e);
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={[styles.header, { justifyContent: 'center' }]}>
        <Text style={styles.headerTitle}>Estadísticas</Text>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4F46E5" />
        </View>
      ) : (
        <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
          {/* Stats Cards */}
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{stats.totalEntries}</Text>
              <Text style={styles.statLabel}>Total entradas</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={[styles.statValue, { color: '#F59E0B' }]}>{stats.currentStreak}</Text>
              <Text style={styles.statLabel}>Racha actual</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={[styles.statValue, { color: '#10B981' }]}>{stats.longestStreak}</Text>
              <Text style={styles.statLabel}>Mejor racha</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={[styles.statValue, { color: '#7C3AED' }]}>
                {stats.averageScore.toFixed(1)}
              </Text>
              <Text style={styles.statLabel}>Promedio</Text>
            </View>
          </View>

          {/* Most Active Day */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Día más activo</Text>
            <Text style={styles.cardValue}>{stats.mostActiveDay}</Text>
          </View>

          {/* Calendar Heatmap */}
          <CalendarHeatmap data={heatmapData} />

          {/* Insights */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>💡 Insights</Text>
            {stats.currentStreak >= 7 && (
              <Text style={styles.insight}>🔥 ¡Llevas {stats.currentStreak} días seguidos! Increíble.</Text>
            )}
            {stats.currentStreak === 0 && (
              <Text style={styles.insight}>📅 Completa una entrada hoy para comenzar una racha.</Text>
            )}
            {stats.totalEntries >= 30 && (
              <Text style={styles.insight}>⭐ Has completado {stats.totalEntries} entradas. ¡Sigue así!</Text>
            )}
            {stats.totalEntries < 7 && (
              <Text style={styles.insight}>🌱 Recién comienzas. Intenta completar al menos 7 días para ver patrones.</Text>
            )}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#333',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
    padding: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  statValue: {
    fontSize: 32,
    fontWeight: '700',
    color: '#4F46E5',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 13,
    color: '#666',
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
    color: '#333',
  },
  cardValue: {
    fontSize: 20,
    fontWeight: '600',
    color: '#4F46E5',
  },
  insight: {
    fontSize: 14,
    color: '#555',
    marginTop: 4,
    lineHeight: 20,
  },
});
