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
  Linking,
  Modal
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import API from '../../services/api';

const DAFTAR_PERIODE = [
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

export default function SlipGajiScreen() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  const [selectedPeriode, setSelectedPeriode] = useState('Oktober 2026');
  const [periodeModalVisible, setPeriodeModalVisible] = useState(false);

  const [search, setSearch] = useState('');
  const [dataSlip, setDataSlip] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [notif, setNotif] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchSlipGaji = async () => {
    try {
      setLoading(true);
      const response = await API.get('penggajian/slip-list/');
      setDataSlip(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error(error);
      setNotif({ type: 'error', text: 'Gagal mengambil data slip gaji dari server Django.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSlipGaji();
  }, []);

  // Filter data berdasarkan periode yang dipilih di dropdown
  const slipPerPeriode = dataSlip.filter(item => {
    if (selectedPeriode === 'Semua Periode') return true;
    const periodeItem = item.nama_periode || item.periode || 'Oktober 2026';
    return periodeItem === selectedPeriode;
  });

  // Handler Generate / Terbitkan Slip Gaji Massal sesuai Periode Aktif
  const handleGenerateSlip = async () => {
    try {
      setGenerating(true);
      setNotif(null);
      const response = await API.post('penggajian/generate-slip/', {
        periode: selectedPeriode,
      });
      const msg = response.data?.message || `Slip gaji digital (${selectedPeriode}) berhasil diterbitkan!`;
      setNotif({ type: 'success', text: msg });
      Alert.alert('Sukses', msg);
      await fetchSlipGaji();
    } catch (error) {
      console.error(error);
      setNotif({ type: 'error', text: 'Terjadi kesalahan saat menerbitkan slip gaji.' });
      Alert.alert('Gagal', 'Terjadi kesalahan saat menerbitkan slip gaji.');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadPDF = (id: number) => {
    const baseUrl = API.defaults.baseURL || 'http://127.0.0.1:8000/api/';
    const pdfUrl = `${baseUrl}penggajian/slip/${id}/pdf/`;
    Linking.openURL(pdfUrl);
  };

  const filteredData = slipPerPeriode.filter(item => 
    (item.nama_karyawan || item.nama || '').toLowerCase().includes(search.toLowerCase()) ||
    (item.jabatan || '').toLowerCase().includes(search.toLowerCase())
  );

  const draftCount = slipPerPeriode.filter(item => !item.is_published).length;

  return (
    <ScrollView style={styles.container} contentContainerStyle={[styles.contentContainer, { padding: isMobile ? 16 : 30 }]}>
      
      {/* Header Halaman, Dropdown Periode & Tombol Generate */}
      <View style={[styles.headerRow, isMobile && styles.headerRowMobile]}>
        <View>
          <Text style={styles.title}>Slip Gaji Karyawan</Text>
          <View style={styles.periodeBar}>
            <Text style={styles.subtitle}>Periode:</Text>
            <TouchableOpacity
              style={styles.periodeDropdownBtn}
              onPress={() => setPeriodeModalVisible(true)}
            >
              <Feather name="calendar" size={14} color="#A78BFA" />
              <Text style={styles.periodeDropdownText}>{selectedPeriode}</Text>
              <Feather name="chevron-down" size={16} color="#C4B5FD" />
            </TouchableOpacity>
          </View>
          <Text style={[styles.subtitle, { marginTop: 6 }]}>
            {draftCount > 0 
              ? `${draftCount} slip masih berstatus Draft (belum tampil di aplikasi karyawan)` 
              : 'Kelola dan terbitkan slip gaji digital karyawan PT FTB'}
          </Text>
        </View>

        <TouchableOpacity 
          style={[
            styles.generateButton, 
            (generating || slipPerPeriode.length === 0) && { opacity: 0.6 }, 
            isMobile && { width: '100%', justifyContent: 'center' }
          ]} 
          onPress={handleGenerateSlip}
          disabled={generating || slipPerPeriode.length === 0}
        >
          {generating ? (
            <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 8 }} />
          ) : (
            <Feather name="send" size={16} color="#FFFFFF" style={{ marginRight: 8 }} />
          )}
          <Text style={styles.generateButtonText}>
            {generating ? 'Menerbitkan...' : 'Generate & Terbitkan Slip'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Banner Notifikasi */}
      {notif && (
        <View style={[styles.notifBox, notif.type === 'success' ? styles.notifSuccess : styles.notifError]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, gap: 8 }}>
            <Feather
              name={notif.type === 'success' ? 'check-circle' : 'alert-circle'}
              size={18}
              color={notif.type === 'success' ? '#34D399' : '#FCA5A5'}
            />
            <Text style={[styles.notifText, { color: notif.type === 'success' ? '#A7F3D0' : '#FECACA' }]}>
              {notif.text}
            </Text>
          </View>
          <TouchableOpacity onPress={() => setNotif(null)}>
            <Feather name="x" size={18} color="#9CA3AF" />
          </TouchableOpacity>
        </View>
      )}

      {/* Bar Pencarian Karyawan */}
      <View style={styles.searchContainer}>
        <Feather name="search" size={18} color="#9CA3AF" />
        <TextInput
          style={styles.searchInput}
          placeholder={`Cari nama karyawan atau jabatan (${selectedPeriode})...`}
          placeholderTextColor="#6B7280"
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {/* Daftar Slip Gaji */}
      {loading ? (
        <ActivityIndicator size="large" color="#7C3AED" style={{ padding: 40 }} />
      ) : (
        <View style={styles.listContainer}>
          {filteredData.length === 0 ? (
            <View style={{ padding: 30, alignItems: 'center' }}>
              <Text style={{ color: '#9CA3AF', textAlign: 'center' }}>
                {`Belum ada data slip gaji untuk ${selectedPeriode}. Silakan pilih periode lain atau impor absensi terlebih dahulu.`}
              </Text>
            </View>
          ) : (
            filteredData.map((item, index) => {
              const isPublished = Boolean(item.is_published);
              return (
                <View key={item.id || index} style={[styles.card, isMobile && styles.cardMobile]}>
                  
                  {/* Informasi Karyawan & Nominal */}
                  <View style={styles.cardInfo}>
                    <View style={styles.avatar}>
                      <Feather name="file-text" size={22} color="#7C3AED" />
                    </View>
                    <View>
                      <Text style={styles.employeeName}>{item.nama_karyawan || item.nama}</Text>
                      <Text style={styles.employeeRole}>
                        {item.jabatan || 'Karyawan'} • {item.nama_periode || item.periode || 'Oktober 2026'}
                      </Text>
                      <Text style={styles.salaryText}>
                        Rp {Number(item.gaji_neto || item.totalGaji || 0).toLocaleString('id-ID')}
                      </Text>
                    </View>
                  </View>

                  {/* Status Badge (Draft vs Diterbitkan) & Tombol Unduh PDF */}
                  <View style={[styles.actionWrapper, isMobile && { width: '100%', justifyContent: 'space-between' }]}>
                    <View style={[
                      styles.statusBadge, 
                      isPublished ? styles.statusPublished : styles.statusDraft
                    ]}>
                      <Text style={[
                        styles.statusText, 
                        { color: isPublished ? '#4ADE80' : '#FBBF24' }
                      ]}>
                        {isPublished ? 'Diterbitkan' : 'Draft'}
                      </Text>
                    </View>

                    <TouchableOpacity 
                      style={[styles.downloadButton, !isPublished && { opacity: 0.4 }]}
                      onPress={() => handleDownloadPDF(item.id)}
                      disabled={!isPublished}
                    >
                      <Feather name="download" size={16} color="#FFFFFF" />
                      <Text style={styles.downloadText}>Unduh PDF</Text>
                    </TouchableOpacity>
                  </View>

                </View>
              );
            })
          )}
        </View>
      )}

      {/* Modal Dropdown Pemilihan Periode */}
      <Modal
        visible={periodeModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPeriodeModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setPeriodeModalVisible(false)}
        >
          <View style={styles.periodeModalCard}>
            <Text style={styles.modalTitle}>Pilih Periode Slip Gaji</Text>
            <ScrollView style={{ maxHeight: 340, marginTop: 10 }}>
              {DAFTAR_PERIODE.map((bln) => {
                const active = bln === selectedPeriode;
                return (
                  <TouchableOpacity
                    key={bln}
                    style={[styles.periodeOptionItem, active && styles.periodeOptionActive]}
                    onPress={() => {
                      setSelectedPeriode(bln);
                      setPeriodeModalVisible(false);
                      setNotif(null);
                    }}
                  >
                    <Text style={[styles.periodeOptionText, active && styles.periodeOptionTextActive]}>
                      {bln}
                    </Text>
                    {active && <Feather name="check" size={18} color="#7C3AED" />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121214' },
  contentContainer: { padding: 30 },
  
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  headerRowMobile: { flexDirection: 'column', alignItems: 'flex-start', gap: 14 },
  
  title: { fontSize: 26, fontWeight: 'bold', color: '#FFFFFF', marginBottom: 6 },
  periodeBar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  subtitle: { fontSize: 14, color: '#9CA3AF' },
  periodeDropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1E1E24',
    borderWidth: 1,
    borderColor: '#7C3AED',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  periodeDropdownText: { color: '#FFFFFF', fontSize: 13, fontWeight: 'bold' },
  
  generateButton: { flexDirection: 'row', backgroundColor: '#7C3AED', paddingVertical: 12, paddingHorizontal: 16, borderRadius: 10, alignItems: 'center' },
  generateButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: 'bold' },

  notifBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 16,
  },
  notifSuccess: { backgroundColor: 'rgba(16, 185, 129, 0.15)', borderColor: '#10B981' },
  notifError: { backgroundColor: 'rgba(239, 68, 68, 0.15)', borderColor: '#EF4444' },
  notifText: { fontSize: 13, fontWeight: '600', flex: 1 },
  
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E1E24',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#2D2D35',
    marginBottom: 20,
    gap: 10,
  },
  searchInput: { flex: 1, color: '#FFFFFF', fontSize: 14, outlineStyle: 'none' } as any,
  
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
  salaryText: { fontSize: 15, fontWeight: '600', color: '#7C3AED', marginTop: 4 },
  
  actionWrapper: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  statusBadge: { 
    paddingHorizontal: 10, 
    paddingVertical: 6, 
    borderRadius: 6,
    borderWidth: 1,
  },
  statusPublished: {
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    borderColor: 'rgba(34, 197, 94, 0.35)',
  },
  statusDraft: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderColor: 'rgba(245, 158, 11, 0.4)',
  },
  statusText: { fontSize: 12, fontWeight: 'bold' },
  
  downloadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#7C3AED',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 8,
  },
  downloadText: { color: '#FFFFFF', fontSize: 13, fontWeight: 'bold' },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  periodeModalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#1E1E24',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#2D2D35',
  },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFFFFF' },
  periodeOptionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  periodeOptionActive: { backgroundColor: 'rgba(124, 58, 237, 0.15)' },
  periodeOptionText: { fontSize: 14, color: '#9CA3AF' },
  periodeOptionTextActive: { color: '#7C3AED', fontWeight: 'bold' },
});