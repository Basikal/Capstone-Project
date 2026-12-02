import React from 'react';
import { Stack } from 'expo-router';

export default function RootLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false, // Sembunyikan header bawaan
        contentStyle: { backgroundColor: '#121214' }, // Latar Hitam Obsidian
      }}
    >
      {/* Halaman Login */}
      <Stack.Screen name="index" />
      {/* Group Admin */}
      <Stack.Screen name="(admin)" />
      {/* Halaman Karyawan */}
      <Stack.Screen name="karyawan-dashboard" />
    </Stack>
  );
}