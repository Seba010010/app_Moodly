import React, { useState, useEffect } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { ActivityIndicator, View } from 'react-native';
import { useTheme } from './ThemeContext';
import { isLoggedIn } from './api';

import DailyScreen from '../screens/DailyScreen';
import StatsScreen from '../screens/StatsScreen';
import SettingsScreen from '../screens/SettingsScreen';
import AuthScreen from '../screens/AuthScreen';
import MyCardsScreen from '../screens/MyCardsScreen';

const Tab = createBottomTabNavigator();

export default function Navigation() {
  const { theme, isDark } = useTheme();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [showMyCards, setShowMyCards] = useState(false);
  const [showAuthForLink, setShowAuthForLink] = useState(false);

  // Check authentication status on startup
  useEffect(() => {
    checkAuth();
  }, []);

  async function checkAuth() {
    const loggedIn = await isLoggedIn();
    setIsAuthenticated(loggedIn);
  }

  // Show loading while checking auth
  if (isAuthenticated === null) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.background }}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </View>
    );
  }

  // Show auth screen if not authenticated OR if user wants to link account
  if (!isAuthenticated || showAuthForLink) {
    return (
      <AuthScreen
        onAuthSuccess={() => {
          setIsAuthenticated(true);
          setShowAuthForLink(false);
        }}
      />
    );
  }

  // Show My Cards screen as a modal overlay
  if (showMyCards) {
    return (
      <MyCardsScreen onClose={() => setShowMyCards(false)} />
    );
  }

  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarStyle: {
            backgroundColor: theme.cardBackground,
            borderTopColor: isDark ? '#333' : '#e5e5e5',
            elevation: 0,
            shadowOpacity: 0,
            height: 85,
            paddingBottom: 25,
            paddingTop: 8,
          },
          tabBarActiveTintColor: '#4F46E5',
          tabBarInactiveTintColor: 'gray',
          tabBarIcon: ({ focused, color, size }) => {
            let iconName: keyof typeof Feather.glyphMap;

            if (route.name === 'Home') {
              iconName = 'home';
            } else if (route.name === 'Stats') {
              iconName = 'bar-chart-2';
            } else if (route.name === 'Settings') {
              iconName = 'settings';
            } else {
              iconName = 'circle';
            }

            return <Feather name={iconName} size={size} color={color} />;
          },
          tabBarLabelStyle: {
            fontSize: 12,
            fontWeight: '500',
          },
        })}
      >
        <Tab.Screen
          name="Home"
          component={DailyScreen}
          options={{ title: 'Inicio' }}
        />
        <Tab.Screen
          name="Stats"
          component={StatsScreen}
          options={{ title: 'Estadísticas' }}
        />
        <Tab.Screen
          name="Settings"
          options={{ title: 'Ajustes' }}
        >
          {() => (
            <SettingsScreen
              onLoginPress={() => setShowAuthForLink(true)}
              onLogout={() => {
                setIsAuthenticated(false);
              }}
              onMyCardsPress={() => setShowMyCards(true)}
            />
          )}
        </Tab.Screen>
      </Tab.Navigator>
    </NavigationContainer>
  );
}
