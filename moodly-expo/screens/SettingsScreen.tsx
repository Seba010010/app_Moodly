import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, SafeAreaView, Alert, ScrollView } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../app/ThemeContext';
import { getProfile, logout, UserProfile } from '../app/api';
import { useToast } from '../app/components/Toast';
import { useFocusEffect } from '@react-navigation/native';

interface SettingsScreenProps {
  onLogout?: () => void;
  onLoginPress?: () => void;
  onMyCardsPress?: () => void;
}

export default function SettingsScreen({ onLogout, onLoginPress, onMyCardsPress }: SettingsScreenProps) {
  const { theme, themeMode, setThemeMode, isDark } = useTheme();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const toast = useToast();

  // Reload profile when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [])
  );

  async function loadProfile() {
    setIsLoading(true);
    try {
      const p = await getProfile();
      console.log('Profile loaded:', p);
      setProfile(p);
    } catch (e) {
      console.warn('Failed to load profile:', e);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleLogout() {
    Alert.alert(
      'Cerrar sesión',
      '¿Estás seguro de que quieres cerrar sesión?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Cerrar sesión',
          style: 'destructive',
          onPress: async () => {
            await logout();
            setProfile(null);
            toast.show('Sesión cerrada');
            onLogout?.();
          },
        },
      ]
    );
  }

  // Determine if user is anonymous (no email or explicitly anonymous)
  const isAnonymous = !profile || profile.anonymous === true || !profile.email;

  const themeOptions: Array<{ mode: 'light' | 'dark' | 'auto'; label: string; icon: string }> = [
    { mode: 'light', label: 'Claro', icon: 'sun' },
    { mode: 'dark', label: 'Oscuro', icon: 'moon' },
    { mode: 'auto', label: 'Auto', icon: 'smartphone' },
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={[styles.header, { backgroundColor: theme.cardBackground, borderBottomColor: theme.border, justifyContent: 'center' }]}>
        <Text style={[styles.headerTitle, { color: theme.text }]}>Configuración</Text>
      </View>

      <View style={styles.content}>
        {/* Account Section */}
        <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>Cuenta</Text>

        <View style={[styles.card, { backgroundColor: theme.cardBackground }]}>
          <View style={styles.accountHeader}>
            <View style={[styles.avatarContainer, { backgroundColor: isAnonymous ? '#F59E0B' : '#10B981' }]}>
              <Feather name={isAnonymous ? 'user' : 'check'} size={24} color="#fff" />
            </View>
            <View style={styles.accountInfo}>
              <Text style={[styles.accountEmail, { color: theme.text }]}>
                {profile?.email || 'Usuario anónimo'}
              </Text>
              <Text style={[styles.accountStatus, { color: theme.textSecondary }]}>
                {isAnonymous ? 'Sin cuenta vinculada' : 'Cuenta verificada'}
              </Text>
            </View>
          </View>

          {isAnonymous ? (
            <TouchableOpacity
              style={[styles.accountButton, { backgroundColor: '#4F46E5' }]}
              onPress={onLoginPress}
            >
              <Feather name="link" size={18} color="#fff" />
              <Text style={styles.accountButtonText}>Vincular cuenta</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.accountButton, { backgroundColor: '#EF4444' }]}
              onPress={handleLogout}
            >
              <Feather name="log-out" size={18} color="#fff" />
              <Text style={styles.accountButtonText}>Cerrar sesión</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Personalization Section */}
        <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>Personalización</Text>

        <View style={[styles.card, { backgroundColor: theme.cardBackground }]}>
          <TouchableOpacity style={styles.menuItem} onPress={onMyCardsPress}>
            <View style={styles.menuItemLeft}>
              <View style={[styles.menuIcon, { backgroundColor: '#4F46E510' }]}>
                <Feather name="layers" size={20} color="#4F46E5" />
              </View>
              <View>
                <Text style={[styles.menuItemTitle, { color: theme.text }]}>Mis tarjetas</Text>
                <Text style={[styles.menuItemSubtitle, { color: theme.textSecondary }]}>
                  Crea tus propias preguntas
                </Text>
              </View>
            </View>
            <Feather name="chevron-right" size={20} color={theme.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* Appearance Section */}
        <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>Apariencia</Text>

        <View style={[styles.card, { backgroundColor: theme.cardBackground }]}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>Tema</Text>
          <Text style={[styles.cardSubtitle, { color: theme.textSecondary }]}>
            Elige cómo quieres ver la aplicación
          </Text>

          <View style={styles.themeOptions}>
            {themeOptions.map((option) => (
              <TouchableOpacity
                key={option.mode}
                style={[
                  styles.themeOption,
                  {
                    borderColor: themeMode === option.mode ? theme.primary : theme.border,
                    backgroundColor: themeMode === option.mode ? theme.primaryLight : 'transparent',
                  }
                ]}
                onPress={() => setThemeMode(option.mode)}
              >
                <Feather
                  name={option.icon as any}
                  size={24}
                  color={themeMode === option.mode ? theme.primary : theme.textSecondary}
                />
                <Text style={[
                  styles.themeOptionText,
                  { color: themeMode === option.mode ? theme.primary : theme.text }
                ]}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: theme.cardBackground }]}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>Acerca de</Text>
          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>Versión</Text>
            <Text style={[styles.infoValue, { color: theme.text }]}>1.0.0 MVP</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>Desarrollado con</Text>
            <Text style={[styles.infoValue, { color: theme.text }]}>❤️ y Expo</Text>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  card: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 13,
    marginBottom: 16,
  },
  themeOptions: {
    flexDirection: 'row',
    gap: 12,
  },
  themeOption: {
    flex: 1,
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
  },
  themeOptionText: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '600',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  infoLabel: {
    fontSize: 14,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  accountHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountInfo: {
    marginLeft: 12,
    flex: 1,
  },
  accountEmail: {
    fontSize: 16,
    fontWeight: '600',
  },
  accountStatus: {
    fontSize: 13,
    marginTop: 2,
  },
  accountButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  accountButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuItemTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  menuItemSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
});
