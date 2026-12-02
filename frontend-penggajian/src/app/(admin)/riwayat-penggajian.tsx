import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TextInput, 
  TouchableOpacity, 
  useWindowDimensions, 
  ActivityIndicator, 
  Alert,
  Modal
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import API from '../../services/api';

export default function RiwayatPenggajianScreen() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [dataRiwayat, setDataRiwayat] = useState<any[]>([]);

  // State Modal & Pilihan Periode
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedPeriode, setSelectedPeriode] = useState('Semua Periode');

  const daftarPeriode = [
    'Semua Periode',
    'Januari 2026',
    'Februari 2026',
    'Maret 2026',
    'April 2026',
    'Mei 2026',
    'Juni 2026',
    'Juli 2026',
    'Agustus 2026',
    'September 2026',
    'Oktober 2026',
    'November 2026',
    'Desember 2026',
  ];

  // Fetch data riwayat dari backend Django
  const fetchRiwayat = async () => {
    try {
      setLoading(true);
      const response = await API.get('penggajian/riwayat/');
      setDataRiwayat(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Gagal mengambil data riwayat penggajian dari server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRiwayat();
  }, []);

  // Filter pencarian berdasarkan Nama & Periode Dropdown
  const filteredData = dataRiwayat.filter(item => {
    const matchNama = (item.nama_karyawan || item.nama || '').toLowerCase().includes(search.toLowerCase());
    const periodeItem = item.nama_periode || item.periode || 'Oktober 2026';
    const matchPeriode = selectedPeriode === 'Semua Periode' || periodeItem === selectedPeriode;
    return matchNama && matchPeriode;
  });

  return (
    <ScrollView style={styles.container} contentContainerStyle={[styles.contentContainer, { padding: isMobile ? 16 : 30 }]}>
      
      {/* Header Halaman */}
      <View style={styles.header}>
        <Text style={styles.title}>Riwayat Penggajian</Text>
        <Text style={styles.subtitle}>Arsip dan rekam jejak transaksi pembayaran gaji karyawan PT FTB</Text>
      </View>

      {/* Bar Pencarian Nama & 1 Tombol Dropdown Periode */}
      <View style={[styles.filterRow, isMobile && styles.filterRowMobile]}>
        
        {/* Input Cari Nama */}
        <View style={styles.searchContainer}>
          <Ionicons name="search-outline" size={20} color="#9CA3AF" />
          <TextInput
            style={styles.searchInput}
            placeholder="Cari berdasarkan nama karyawan..."
            placeholderTextColor="#6B7280"
            value={search}
            onChangeText={setSearch}
          />
        </View>

        {/* 1 Tombol Dropdown Periode */}
        <TouchableOpacity 
          style={styles.dropdownBtn}
          onPress={() => setModalVisible(true)}
        >
          <Ionicons name="calendar-outline" size={18} color="#7C3AED" />
          <Text style={styles.dropdownBtnText}>{selectedPeriode}</Text>
          <Ionicons name="chevron-down-outline" size={18} color="#9CA3AF" />
        </TouchableOpacity>

      </View>

      {/* Modal Popup Pilihan Periode Bulan (Scrollable) */}
      <Modal
        visible={modalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <TouchableOpacity 
          style={styles.modalOverlay} 
          activeOpacity={1} 
          onPress={() => setModalVisible(false)}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Pilih Periode Bulan</Text>
            <ScrollView style={{ maxHeight: 340 }}>
              {daftarPeriode.map((periode) => (
                <TouchableOpacity
                  key={periode}
                  style={[
                    styles.modalItem,
                    selectedPeriode === periode && styles.modalItemActive
                  ]}
                  onPress={() => {
                    setSelectedPeriode(periode);
                    setModalVisible(false);
                  }}
                >
                  <Text style={[
                    styles.modalItemText,
                    selectedPeriode === periode && styles.modalItemTextActive
                  ]}>
                    {periode}
                  </Text>
                  {selectedPeriode === periode && (
                    <Ionicons name="checkmark" size={18} color="#7C3AED" />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* List Cards Riwayat Penggajian */}
      {loading ? (
        <ActivityIndicator size="large" color="#7C3AED" style={{ padding: 40 }} />
      ) : (
        <View style={styles.listContainer}>
          {filteredData.length === 0 ? (
            <View style={{ padding: 30, alignItems: 'center' }}>
              <Text style={{ color: '#9CA3AF' }}>Belum ada arsip riwayat penggajian untuk periode ini.</Text>
            </View>
          ) : (
            filteredData.map((item, index) => (
              <View key={item.id || index} style={[styles.card, isMobile && styles.cardMobile]}>
                
                <View style={styles.cardInfo}>
                  <View style={styles.avatar}>
                    <Ionicons name="time-outline" size={24} color="#7C3AED" />
                  </View>
                  <View>
                    <Text style={styles.employeeName}>{item.nama_karyawan || item.nama}</Text>
                    <Text style={styles.employeeRole}>
                      {`Periode: ${item.nama_periode || item.periode || 'Oktober 2026'} • Tanggal Bayar: ${item.tanggal_pembayaran || '01 Nov 2026'}`}
                    </Text>
                    <Text style={styles.salaryText}>
                      {`Total Diterima: Rp ${Number(item.gaji_neto || item.totalGaji || 0).toLocaleString('id-ID')}`}
                    </Text>
                  </View>
                </View>

                <View style={styles.statusBadge}>
                  <Text style={styles.statusText}>{item.status || 'Selesai Dibayar'}</Text>
                </View>

              </View>
            ))
          )}
        </View>
      )}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121214' },
  contentContainer: { padding: 30 },
  
  header: { marginBottom: 20 },
  title: { fontSize: 26, fontWeight: 'bold', color: '#FFFFFF', marginBottom: 4 },
  subtitle: { fontSize: 14, color: '#9CA3AF' },

  filterRow: { flexDirection: 'row', gap: 12, marginBottom: 20, alignItems: 'center' },
  filterRowMobile: { flexDirection: 'column', alignItems: 'stretch' },
  
  searchContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E1E24',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#2D2D35',
    gap: 10,
  },
  searchInput: { flex: 1, color: '#FFFFFF', fontSize: 14, outlineStyle: 'none' } as any,

  dropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E1E24',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2D2D35',
    gap: 10,
    justifyContent: 'space-between',
  },
  dropdownBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: 'bold' },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#1E1E24',
    borderRadius: 14,
    padding: 20,
    borderWidth: 1,
    borderColor: '#2D2D35',
  },
  modalTitle: { fontSize: 16, fontWeight: 'bold', color: '#FFFFFF', marginBottom: 14 },
  modalItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  modalItemActive: { backgroundColor: 'rgba(124, 58, 237, 0.15)' },
  modalItemText: { fontSize: 14, color: '#9CA3AF' },
  modalItemTextActive: { color: '#7C3AED', fontWeight: 'bold' },

  listContainer: { gap: 12 },
  card: {
    backgroundColor: '#1E1E24',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#2D2D35',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardMobile: { flexDirection: 'column', alignItems: 'flex-start', gap: 14 },
  cardInfo: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: 'rgba(124, 58, 237, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  employeeName: { fontSize: 16, fontWeight: 'bold', color: '#FFFFFF' },
  employeeRole: { fontSize: 13, color: '#9CA3AF', marginTop: 2 },
  salaryText: { fontSize: 14, fontWeight: '600', color: '#7C3AED', marginTop: 4 },
  
  statusBadge: { 
    backgroundColor: 'rgba(34, 197, 94, 0.15)', 
    paddingHorizontal: 12, 
    paddingVertical: 6, 
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.3)'
  },
  statusText: { color: '#4ADE80', fontSize: 12, fontWeight: 'bold' },
});