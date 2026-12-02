import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import API from '../services/api';

export default function LoginScreen() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(''); // State untuk pesan error visual

  const handleLogin = async () => {
    // Reset pesan error setiap kali tombol MASUK ditekan
    setErrorMessage('');

    if (!username.trim() || !password.trim()) {
      const msg = 'Username dan password wajib diisi.';
      setErrorMessage(msg);
      Alert.alert('Peringatan', msg);
      return;
    }

    try {
      setLoading(true);
      // Sesuaikan jika di file lamamu menggunakan 'token/' atau 'api/token/'
      const response = await API.post('token/', { username, password });
      const { access, refresh, role } = response.data;

      await AsyncStorage.setItem('access_token', access);
      await AsyncStorage.setItem('refresh_token', refresh);
      await AsyncStorage.setItem('user_role', role || '');

      const userRole = String(role || '').toLowerCase();

      if (userRole === 'karyawan') {
        router.replace('/karyawan-dashboard');
      } else {
        router.replace('/(admin)/dashboard');
      }
    } catch (error: any) {
      let msg = 'Terjadi kesalahan saat menghubungi server.';
      if (error.response && error.response.status === 401) {
        msg = 'Login gagal! Username atau password salah.';
      } else if (error.response && error.response.data?.detail) {
        msg = error.response.data.detail;
      }

      setErrorMessage(msg);
      Alert.alert('Login Gagal', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.loginCard}>
        <Text style={styles.brandTitle}>Payroll FTB</Text>
        <Text style={styles.brandSubtitle}>Sistem Penggajian & Slip Gaji</Text>

        {/* Kotak Notifikasi Peringatan Saat Login Gagal */}
        {errorMessage !== '' && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        )}

        {/* Input Username */}
        <View style={styles.inputContainer}>
          <Text style={styles.label}>Username</Text>
          <TextInput
            style={styles.input}
            placeholder="Masukkan username..."
            placeholderTextColor="#888"
            value={username}
            onChangeText={(text) => {
              setUsername(text);
              if (errorMessage) setErrorMessage('');
            }}
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect={false}
          />
        </View>

        {/* Input Password */}
        <View style={styles.inputContainer}>
          <Text style={styles.label}>Password</Text>
          <TextInput
            style={styles.input}
            placeholder="Masukkan password..."
            placeholderTextColor="#888"
            secureTextEntry={true}
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              if (errorMessage) setErrorMessage('');
            }}
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect={false}
          />
        </View>

        {/* Tombol Login */}
        <TouchableOpacity style={styles.loginButton} onPress={handleLogin} disabled={loading}>
          <Text style={styles.loginButtonText}>
            {loading ? 'MEMPROSES...' : 'MASUK'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121214',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loginCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#1E1E24',
    borderRadius: 16,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2D2D35',
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#7C3AED',
    marginBottom: 5,
  },
  brandSubtitle: {
    fontSize: 14,
    color: '#9CA3AF',
    marginBottom: 24,
  },
  errorBox: {
    width: '100%',
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: '#EF4444',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 16,
  },
  errorText: {
    color: '#FCA5A5',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  inputContainer: {
    width: '100%',
    marginBottom: 15,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#F3F4F6',
    marginBottom: 6,
  },
  input: {
    width: '100%',
    backgroundColor: '#121214',
    borderWidth: 1,
    borderColor: '#2D2D35',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 14,
    color: '#F3F4F6',
    outlineStyle: 'none',
  } as any,
  loginButton: {
    width: '100%',
    backgroundColor: '#7C3AED',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 15,
  },
  loginButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
});