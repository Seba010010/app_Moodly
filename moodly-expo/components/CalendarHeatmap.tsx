import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';

interface HeatmapData {
  date: string; // YYYY-MM-DD
  count: number; // number of entries or mood score
}

interface CalendarHeatmapProps {
  data: HeatmapData[];
  startDate?: Date;
  endDate?: Date;
  colorScale?: string[];
}

export default function CalendarHeatmap({
  data,
  startDate = new Date(new Date().setMonth(new Date().getMonth() - 3)),
  endDate = new Date(),
  colorScale = ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39'],
}: CalendarHeatmapProps) {
  // Create a map for quick lookup
  const dataMap = new Map(data.map((d) => [d.date, d.count]));

  // Generate all days between start and end
  const days: Date[] = [];
  const current = new Date(startDate);
  while (current <= endDate) {
    days.push(new Date(current));
    current.setDate(current.getDate() + 1);
  }

  // Group by weeks
  const weeks: Date[][] = [];
  let currentWeek: Date[] = [];

  // Fill initial empty days to start on Sunday
  const firstDay = days[0].getDay();
  for (let i = 0; i < firstDay; i++) {
    currentWeek.push(null as any);
  }

  days.forEach((day) => {
    currentWeek.push(day);
    if (day.getDay() === 6) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
  });

  if (currentWeek.length > 0) {
    // Fill remaining days
    while (currentWeek.length < 7) {
      currentWeek.push(null as any);
    }
    weeks.push(currentWeek);
  }

  const getColor = (day: Date | null) => {
    if (!day) return 'transparent';
    const dateStr = day.toISOString().split('T')[0];
    const count = dataMap.get(dateStr) || 0;
    if (count === 0) return colorScale[0];
    if (count <= 2) return colorScale[1];
    if (count <= 4) return colorScale[2];
    if (count <= 6) return colorScale[3];
    return colorScale[4];
  };

  const cellSize = 12;
  const cellGap = 2;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Actividad de los últimos 3 meses</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.heatmap}>
          {/* Day labels */}
          <View style={styles.dayLabels}>
            <Text style={styles.dayLabel}>D</Text>
            <Text style={styles.dayLabel}>L</Text>
            <Text style={styles.dayLabel}>M</Text>
            <Text style={styles.dayLabel}>M</Text>
            <Text style={styles.dayLabel}>J</Text>
            <Text style={styles.dayLabel}>V</Text>
            <Text style={styles.dayLabel}>S</Text>
          </View>

          {/* Grid */}
          <View style={styles.grid}>
            {weeks.map((week, weekIndex) => (
              <View key={weekIndex} style={styles.week}>
                {week.map((day, dayIndex) => (
                  <View
                    key={dayIndex}
                    style={[
                      styles.cell,
                      {
                        width: cellSize,
                        height: cellSize,
                        backgroundColor: getColor(day),
                        marginRight: cellGap,
                        marginBottom: cellGap,
                      },
                    ]}
                  />
                ))}
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* Legend */}
      <View style={styles.legend}>
        <Text style={styles.legendText}>Menos</Text>
        {colorScale.map((color, index) => (
          <View
            key={index}
            style={[
              styles.legendCell,
              {
                backgroundColor: color,
                width: cellSize,
                height: cellSize,
              },
            ]}
          />
        ))}
        <Text style={styles.legendText}>Más</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    backgroundColor: '#fff',
    borderRadius: 12,
    marginVertical: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  heatmap: {
    flexDirection: 'row',
  },
  dayLabels: {
    marginRight: 8,
    justifyContent: 'space-around',
  },
  dayLabel: {
    fontSize: 10,
    color: '#666',
    height: 14,
    textAlign: 'center',
  },
  grid: {
    flexDirection: 'row',
  },
  week: {
    flexDirection: 'column',
  },
  cell: {
    borderRadius: 2,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 12,
    gap: 4,
  },
  legendText: {
    fontSize: 11,
    color: '#666',
    marginHorizontal: 4,
  },
  legendCell: {
    borderRadius: 2,
  },
});
