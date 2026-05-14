import React, { useEffect } from 'react';
import { View } from 'react-native';
import Navigation from './app/Navigation';
import ToastProvider from './app/components/Toast';
import { ThemeProvider } from './app/ThemeContext';
import { startBackgroundSync, stopBackgroundSync } from './app/api';

export default function App() {
  useEffect(() => {
    // start a light background sync (tries auth + flush every 30s)
    startBackgroundSync(30_000);
    return () => {
      stopBackgroundSync();
    };
  }, []);

  return (
    <ThemeProvider>
      <ToastProvider>
        <View style={{ flex: 1 }}>
          <Navigation />
        </View>
      </ToastProvider>
    </ThemeProvider>
  );
}
