import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, useWindowDimensions, Modal } from 'react-native';
import { Slot, useRouter, usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function AdminLayout() {
  const { width } = useWindowDimensions();
  const router = useRouter();
  const pathname = usePathname();

  // State untuk buka/tutup sidebar di mobile
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Layar mobile jika lebar di bawah 768px
  const isMobile = width < 768;

  // Urutan Menu
const menuItems = [
  { name: 'Dashboard', route: '/(admin)/dashboard', icon: 'grid-outline' },
  { name: 'Penggajian', route: '/(admin)/penggajian', icon: 'cash-outline' },
  { name: 'Slip Gaji', route: '/(admin)/slip-gaji', icon: 'document-text-outline' },
  { name: 'Riwayat Penggajian', route: '/(admin)/riwayat-penggajian', icon: 'time-outline' }, // <-- Modul UAT-5
  { name: 'Laporan', route: '/(admin)/laporan', icon: 'bar-chart-outline' },
  { name: 'Kelola User', route: '/(admin)/users', icon: 'people-outline' },
];

  const handleLogout = async () => {
    await AsyncStorage.clear();
    router.replace('/');
  };

  const handleNavigate = (route: string) => {
    router.push(route as any);
    if (isMobile) {
      setIsSidebarOpen(false); // Otomatis tutup sidebar setelah menu diklik
    }
  };

  // Komponen Menu Sidebar (Dipakai di Desktop & Mobile Drawer)
  const SidebarContent = () => (
    <View style={styles.sidebarInner}>
      <View style={styles.sidebarTop}>
        <View style={styles.brandHeader}>
          <View style={styles.brandContainer}>
            <Ionicons name="layers-outline" size={26} color="#7C3AED" />
            <Text style={styles.brandTitle}>PAYROLL FTB</Text>
          </View>
          
          {/* Tombol Tutup (X) hanya di Mobile */}
          {isMobile && (
            <TouchableOpacity onPress={() => setIsSidebarOpen(false)} style={styles.closeButton}>
              <Ionicons name="close-outline" size={26} color="#9CA3AF" />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.menuContainer}>
          {menuItems.map((item) => {
            const isActive = pathname === item.route;
            return (
              <TouchableOpacity
                key={item.route}
                style={[styles.menuButton, isActive && styles.menuButtonActive]}
                onPress={() => handleNavigate(item.route)}
              >
                <Ionicons name={item.icon as any} size={20} color={isActive ? '#FFFFFF' : '#9CA3AF'} />
                <Text style={[styles.menuText, isActive && styles.menuTextActive]}>{item.name}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={20} color="#EF4444" />
        <Text style={styles.logoutText}>Keluar</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* 1. SIDEBAR DESKTOP (Permanent) */}
      {!isMobile && (
        <View style={styles.sidebarDesktop}>
          <SidebarContent />
        </View>
      )}

      {/* 2. SIDEBAR MOBILE (Overlay Modal saat Tombol Garis 3 Diklik) */}
      {isMobile && (
        <Modal
          visible={isSidebarOpen}
          animationType="fade"
          transparent={true}
          onRequestClose={() => setIsSidebarOpen(false)}
        >
          <View style={styles.modalOverlay}>
            {/* Area luar klik untuk tutup */}
            <TouchableOpacity 
              style={styles.modalBackdrop} 
              activeOpacity={1} 
              onPress={() => setIsSidebarOpen(false)} 
            />
            {/* Isi Drawer Sidebar */}
            <View style={styles.sidebarMobile}>
              <SidebarContent />
            </View>
          </View>
        </Modal>
      )}

      {/* 3. AREA KONTEN UTAMA */}
      <View style={styles.mainContent}>
        {/* Top Header Mobile dengan Tombol Garis 3 */}
        {isMobile && (
          <View style={styles.mobileHeader}>
            <TouchableOpacity 
              style={styles.hamburgerButton} 
              onPress={() => setIsSidebarOpen(true)}
            >
              <Ionicons name="menu-outline" size={28} color="#FFFFFF" />
            </TouchableOpacity>
            <Text style={styles.mobileHeaderTitle}>PAYROLL FTB</Text>
            <View style={{ width: 28 }} /> {/* Spacer penyeimbang */}
          </View>
        )}

        <View style={styles.slotContainer}>
          <Slot />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#121214',
  },
  // Sidebar Desktop
  sidebarDesktop: {
    width: 240,
    backgroundColor: '#1E1E24',
    borderRightWidth: 1,
    borderRightColor: '#2D2D35',
  },
  sidebarInner: {
    flex: 1,
    padding: 20,
    justifyContent: 'space-between',
  },
  sidebarTop: {
    flex: 1,
  },
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 35,
  },
  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  closeButton: {
    padding: 4,
  },
  menuContainer: {
    gap: 8,
  },
  menuButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    gap: 12,
  },
  menuButtonActive: {
    backgroundColor: '#7C3AED',
  },
  menuText: {
    color: '#9CA3AF',
    fontSize: 14,
    fontWeight: '500',
  },
  menuTextActive: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#2A1A1A',
    borderRadius: 10,
    gap: 12,
  },
  logoutText: {
    color: '#EF4444',
    fontWeight: 'bold',
    fontSize: 14,
  },
  // Sidebar Mobile Modal
  modalOverlay: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(0, 0, 0, 0.6)', // Efek bayangan latar
  },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  },
  sidebarMobile: {
    width: 280,
    height: '100%',
    backgroundColor: '#1E1E24',
    borderRightWidth: 1,
    borderRightColor: '#2D2D35',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 2, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 5,
  },
  // Konten Utama & Header Mobile
  mainContent: {
    flex: 1,
    backgroundColor: '#121214',
  },
  mobileHeader: {
    height: 60,
    backgroundColor: '#1E1E24',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#2D2D35',
  },
  hamburgerButton: {
    padding: 4,
  },
  mobileHeaderTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#7C3AED',
  },
  slotContainer: {
    flex: 1,
  },
});