import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  ScrollView, 
  ActivityIndicator, 
  useWindowDimensions,
  Linking
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import API from '../services/api';

export default function KaryawanDashboardScreen() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  const [loading, setLoading] = useState(true);
  const [profilKaryawan, setProfilKaryawan] = useState({
    nama: '-',
    jabatan: '-',
    nik: '-',
    tipe_gaji: '-',
  });

  const [riwayatSlip, setRiwayatSlip] = useState<any[]>([]);

  // Ambil profil & slip gaji khusus akun yang sedang login dari backend (/api/karyawan/me/)
  const fetchDataKaryawan = async () => {
    try {
      setLoading(true);
      const token = await AsyncStorage.getItem('access_token') || await AsyncStorage.getItem('token');
      const response = await API.get('karyawan/me/', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      if (response.data?.profil) {
        setProfilKaryawan(response.data.profil);
      }
      setRiwayatSlip(response.data?.riwayat_slip || []);
    } catch (error) {
      console.error('Gagal mengambil data portal karyawan:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDataKaryawan();
  }, []);

  const handleLogout = async () => {
    await AsyncStorage.clear();
    router.replace('/');
  };

  const handleDownloadSlip = (id: number) => {
    const baseUrl = API.defaults.baseURL || 'http://127.0.0.1:8000/api/';
    const pdfUrl = `${baseUrl}penggajian/slip/${id}/pdf/`;
    Linking.openURL(pdfUrl);
  };

  return (
    <View style={styles.container}>
      
      {/* Topbar / Header Portal Karyawan */}
      <View style={[styles.topbar, isMobile && styles.topbarMobile]}>
        <View style={styles.brandRow}>
          <View style={styles.brandIcon}>
            <Feather name="file-text" size={20} color="#FFFFFF" />
          </View>
          <Text style={styles.brandTitle}>Portal Karyawan • PT FTB</Text>
        </View>
        
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Feather name="log-out" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
          <Text style={styles.logoutText}>Keluar</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={[styles.contentContainer, { padding: isMobile ? 16 : 30 }]}>
        
        {loading ? (
          <ActivityIndicator size="large" color="#7C3AED" style={{ padding: 40 }} />
        ) : (
          <>
            {/* Kartu Profil Karyawan */}
            <View style={[styles.profileCard, isMobile && styles.profileCardMobile]}>
              <View style={styles.avatarCircle}>
                <Feather name="user" size={30} color="#7C3AED" />
              </View>
              <View style={styles.profileInfo}>
                <Text style={styles.profileName}>{profilKaryawan.nama}</Text>
                <Text style={styles.profileRole}>{profilKaryawan.jabatan}</Text>
                <View style={styles.badgeRow}>
                  <Text style={styles.profileNik}>{`NIK: ${profilKaryawan.nik}`}</Text>
                  <View style={styles.tipeBadge}>
                    <Text style={styles.tipeBadgeText}>{profilKaryawan.tipe_gaji}</Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Ringkasan Gaji Terakhir Diterima */}
            {riwayatSlip.length > 0 && (
              <View style={styles.latestCard}>
                <View style={styles.latestHeader}>
                  <Text style={styles.latestTitle}>Gaji Terakhir Diterima</Text>
                  <View style={styles.latestBadge}>
                    <Text style={styles.latestBadgeText}>{riwayatSlip[0].periode}</Text>
                  </View>
                </View>
                
                <Text style={styles.latestAmount}>
                  {`Rp ${Number(riwayatSlip[0].penerimaan || 0).toLocaleString('id-ID')}`}
                </Text>

                <TouchableOpacity 
                  style={styles.downloadPrimaryBtn}
                  onPress={() => handleDownloadSlip(riwayatSlip[0].id)}
                >
                  <Feather name="download" size={16} color="#FFFFFF" style={{ marginRight: 8 }} />
                  <Text style={styles.downloadPrimaryText}>Unduh Slip Gaji Terbaru (PDF)</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Daftar Riwayat Slip Gaji Digital */}
            <Text style={styles.sectionTitle}>Riwayat Slip Gaji Digital</Text>
            <View style={styles.listCard}>
              {riwayatSlip.length === 0 ? (
                <View style={{ paddingVertical: 24, alignItems: 'center' }}>
                  <Text style={{ color: '#9CA3AF' }}>Belum ada slip gaji yang diterbitkan untuk akun Anda.</Text>
                </View>
              ) : (
                riwayatSlip.map((item, index) => (
                  <View 
                    key={item.id || index} 
                    style={[
                      styles.historyRow, 
                      isMobile && styles.historyRowMobile,
                      index !== riwayatSlip.length - 1 && styles.rowBorder
                    ]}
                  >
                    <View>
                      <Text style={styles.historyPeriode}>{item.periode}</Text>
                      <Text style={styles.historyAmount}>
                        {`Rp ${Number(item.penerimaan || 0).toLocaleString('id-ID')}`}
                      </Text>
                    </View>
                    
                    <TouchableOpacity 
                      style={[styles.downloadSecondaryBtn, isMobile && { width: '100%', justifyContent: 'center' }]}
                      onPress={() => handleDownloadSlip(item.id)}
                    >
                      <Feather name="download" size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                      <Text style={styles.downloadSecondaryText}>Unduh PDF</Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </View>
          </>
        )}

      </ScrollView>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121214' },
  
  topbar: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingHorizontal: 30, 
    paddingVertical: 18, 
    backgroundColor: '#1E1E24',
    borderBottomWidth: 1,
    borderBottomColor: '#2D2D35'
  },
  topbarMobile: { paddingHorizontal: 16 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandIcon: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#7C3AED',
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: 'bold' },
  logoutBtn: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: 'rgba(239, 68, 68, 0.15)', 
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
    paddingVertical: 8, 
    paddingHorizontal: 12, 
    borderRadius: 8 
  },
  logoutText: { color: '#EF4444', fontSize: 13, fontWeight: 'bold' },
  
  contentContainer: { maxWidth: 820, alignSelf: 'center', width: '100%' },

  profileCard: { 
    flexDirection: 'row', 
    backgroundColor: '#1E1E24', 
    borderRadius: 14, 
    padding: 20, 
    alignItems: 'center', 
    borderWidth: 1,
    borderColor: '#2D2D35',
    marginBottom: 20 
  },
  profileCardMobile: { flexDirection: 'column', alignItems: 'flex-start', gap: 14 },
  avatarCircle: { 
    width: 60, 
    height: 60, 
    borderRadius: 30, 
    backgroundColor: 'rgba(124, 58, 237, 0.15)', 
    justifyContent: 'center', 
    alignItems: 'center', 
    marginRight: 16 
  },
  profileInfo: { flex: 1 },
  profileName: { fontSize: 19, fontWeight: 'bold', color: '#FFFFFF' },
  profileRole: { fontSize: 13, color: '#9CA3AF', marginTop: 2, fontWeight: '600' },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  profileNik: { fontSize: 12, color: '#9CA3AF' },
  tipeBadge: { 
    backgroundColor: 'rgba(96, 165, 250, 0.15)', 
    paddingHorizontal: 8, 
    paddingVertical: 2, 
    borderRadius: 6 
  },
  tipeBadgeText: { color: '#60A5FA', fontSize: 11, fontWeight: 'bold' },

  latestCard: { 
    backgroundColor: '#1E1E24', 
    borderRadius: 14, 
    padding: 24, 
    borderWidth: 1, 
    borderColor: '#7C3AED', 
    marginBottom: 25 
  },
  latestHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  latestTitle: { color: '#9CA3AF', fontSize: 14, fontWeight: '600' },
  latestBadge: { 
    backgroundColor: 'rgba(124, 58, 237, 0.2)', 
    paddingVertical: 4, 
    paddingHorizontal: 10, 
    borderRadius: 8 
  },
  latestBadgeText: { color: '#7C3AED', fontSize: 12, fontWeight: 'bold' },
  latestAmount: { color: '#FFFFFF', fontSize: 30, fontWeight: 'bold', marginBottom: 18 },
  
  downloadPrimaryBtn: { 
    flexDirection: 'row', 
    backgroundColor: '#7C3AED', 
    paddingVertical: 13, 
    borderRadius: 10, 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  downloadPrimaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: 'bold' },

  sectionTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: 'bold', marginBottom: 12 },
  
  listCard: { 
    backgroundColor: '#1E1E24', 
    borderRadius: 14, 
    paddingHorizontal: 20, 
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#2D2D35',
  },
  historyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 16 },
  historyRowMobile: { flexDirection: 'column', alignItems: 'flex-start', gap: 12 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: '#2D2D35' },
  historyPeriode: { fontSize: 15, fontWeight: 'bold', color: '#FFFFFF' },
  historyAmount: { fontSize: 14, color: '#7C3AED', fontWeight: '600', marginTop: 2 },
  
  downloadSecondaryBtn: { 
    flexDirection: 'row', 
    backgroundColor: 'rgba(124, 58, 237, 0.2)', 
    borderWidth: 1,
    borderColor: '#7C3AED',
    paddingVertical: 8, 
    paddingHorizontal: 14, 
    borderRadius: 8, 
    alignItems: 'center' 
  },
  downloadSecondaryText: { color: '#FFFFFF', fontSize: 13, fontWeight: 'bold' }
});