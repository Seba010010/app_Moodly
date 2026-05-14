import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../app/ThemeContext';

interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
}

const CATEGORIES: Category[] = [
  { id: 'todos', name: 'Todos', icon: 'grid', color: '#6366F1' },
  { id: 'salud', name: 'Salud', icon: 'heart', color: '#10B981' },
  { id: 'trabajo', name: 'Trabajo', icon: 'briefcase', color: '#F59E0B' },
  { id: 'relaciones', name: 'Relaciones', icon: 'users', color: '#EC4899' },
  { id: 'bienestar', name: 'Bienestar', icon: 'smile', color: '#8B5CF6' },
  { id: 'desarrollo', name: 'Desarrollo', icon: 'book', color: '#3B82F6' },
];

interface CategoryFilterProps {
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
}

export default function CategoryFilter({ selectedCategory, onSelectCategory }: CategoryFilterProps) {
  const { theme } = useTheme();

  return (
    <View style={styles.container}>
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {CATEGORIES.map((category) => {
          const isSelected = selectedCategory === category.id;
          return (
            <TouchableOpacity
              key={category.id}
              style={[
                styles.categoryButton,
                {
                  backgroundColor: isSelected ? category.color : theme.cardBackground,
                  borderColor: isSelected ? category.color : theme.border,
                },
              ]}
              onPress={() => onSelectCategory(category.id)}
            >
              <Feather
                name={category.icon as any}
                size={18}
                color={isSelected ? '#fff' : theme.textSecondary}
              />
              <Text
                style={[
                  styles.categoryText,
                  { color: isSelected ? '#fff' : theme.text },
                ]}
              >
                {category.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function getCategoryColor(tag: string): string {
  const category = CATEGORIES.find((c) => c.id === tag);
  return category?.color || '#6366F1';
}

export function getCategoryIcon(tag: string): string {
  const category = CATEGORIES.find((c) => c.id === tag);
  return category?.icon || 'circle';
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  scrollContent: {
    paddingHorizontal: 4,
    gap: 8,
  },
  categoryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 2,
    gap: 6,
  },
  categoryText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
