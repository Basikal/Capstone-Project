import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  ScrollView, 
  ActivityIndicator, 
  Alert,
  Platform,
  TextInput,
  Modal,
  useWindowDimensions 
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import API from '../../services/api';
import * as DocumentPicker from 'expo-document-picker';

const DAFTAR_PERIODE = [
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

export default function PenggajianScreen() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  const [selectedPeriode, setSelectedPeriode] = useState('Oktober 2026');
  const [periodeModalVisible, setPeriodeModalVisible] = useState(false);

  const [dataGaji, setDataGaji] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [search, setSearch] = useState('');
  const [notif, setNotif] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // State Modal Input Manual Bonus & Kasbon
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [selectedItem, setSelectedItem] = useState<any | null>(null);
  const [inputBonus, setInputBonus] = useState('');
  const [inputKasbon, setInputKasbon] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const showNotif = (type: 'success' | 'error', text: string) => {
    setNotif({ type, text });
  };

  // Ambil data kalkulasi penggajian dari backend Django
  const fetchPenggajian = async () => {
    try {
      setLoading(true);
      const response = await API.get('penggajian/');
      setDataGaji(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error(error);
      showNotif('error', 'Gagal mengambil data penggajian dari server Django.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPenggajian();
  }, []);

  // Buka Modal Input Manual Bonus & Kasbon
  const handleOpenEditModal = (item: any) => {
    setSelectedItem(item);
    setInputBonus(String(Math.round(Number(item.bonus || 0))));
    setInputKasbon(String(Math.round(Number(item.kasbon || 0))));
    setEditModalVisible(true);
  };

  // Simpan Perubahan Manual Bonus & Kasbon ke Backend
  const handleSaveManualBonusKasbon = async () => {
    if (!selectedItem) return;

    const bonusVal = Number(inputBonus.replace(/[^0-9]/g, '')) || 0;
    const kasbonVal = Number(inputKasbon.replace(/[^0-9]/g, '')) || 0;

    try {
      setSavingEdit(true);
      setNotif(null);

      await API.patch(`penggajian/${selectedItem.id}/`, {
        bonus: bonusVal,
        kasbon: kasbonVal,
        is_published: false,
      });

      setEditModalVisible(false);
      await fetchPenggajian();
      showNotif(
        'success',
        `Bonus & Kasbon untuk ${selectedItem.karyawan_nama || selectedItem.nama} (${selectedPeriode}) berhasil diperbarui!`
      );
    } catch (error: any) {
      console.error(error);
      const errMsg = error.response?.data?.error || 'Gagal menyimpan penyesuaian Bonus & Kasbon.';
      Alert.alert('Gagal', errMsg);
    } finally {
      setSavingEdit(false);
    }
  };

  // Handler Upload/Impor File Absensi (Excel/CSV) sesuai Periode Aktif
  const handleUploadAbsensi = async () => {
    try {
      setNotif(null);
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/vnd.ms-excel',
          'text/csv',
        ],
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;

      const file = result.assets[0];
      setUploading(true);

      const formData = new FormData();
      formData.append('periode', selectedPeriode);

      if (file.file) {
        formData.append('file', file.file);
      } else {
        formData.append('file', {
          uri: file.uri,
          name: file.name,
          type: file.mimeType || 'text/csv',
        } as any);
      }

      const response = await API.post('penggajian/upload-absensi/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      await fetchPenggajian();
      const msg = response.data.message || `Data absensi periode ${selectedPeriode} berhasil diimpor!`;
      showNotif('success', msg);
      Alert.alert('Berhasil', msg);
    } catch (error: any) {
      console.error(error);
      const errMsg = error.response?.data?.error || 'Terjadi kesalahan saat mengimpor file absensi.';
      showNotif('error', errMsg);
      Alert.alert('Gagal', errMsg);
    } finally {
      setUploading(false);
    }
  };

  // Filter data sesuai periode yang dipilih & kata kunci pencarian
  const dataPerPeriode = dataGaji.filter(
    (item) => (item.nama_periode || item.periode || 'Oktober 2026') === selectedPeriode
  );

  // Handler Clear / Reset Data Transaksi Penggajian khusus Periode Aktif
  const executeClearData = async () => {
    try {
      setClearing(true);
      setNotif(null);
      const response = await API.post('penggajian/clear-transaksi/', {
        periode: selectedPeriode,
      });
      await fetchPenggajian();
      const msg = response.data.message || `Data transaksi periode ${selectedPeriode} berhasil dikosongkan.`;
      showNotif('success', msg);
    } catch (error: any) {
      console.error(error);
      showNotif('error', error.response?.data?.error || 'Gagal menghapus data transaksi.');
    } finally {
      setClearing(false);
    }
  };

  const handleClearData = () => {
    if (Platform.OS === 'web') {
      const confirmed = window.confirm(`Kosongkan semua data transaksi penggajian periode ${selectedPeriode}?`);
      if (confirmed) executeClearData();
    } else {
      Alert.alert(
        'Konfirmasi Clear Data',
        `Kosongkan semua data transaksi penggajian periode ${selectedPeriode}?`,
        [
          { text: 'Batal', style: 'cancel' },
          { text: 'Ya, Kosongkan', style: 'destructive', onPress: executeClearData },
        ]
      );
    }
  };

  const filteredData = dataPerPeriode.filter(item =>
    (item.karyawan_nama || item.nama || '').toLowerCase().includes(search.toLowerCase()) ||
    (item.jabatan || '').toLowerCase().includes(search.toLowerCase())
  );

  // Kalkulasi Live Preview di dalam Modal Edit
  const previewUpahDasar = selectedItem ? Number(selectedItem.total_upah_harian || 0) : 0;
  const previewLembur = selectedItem ? Number(selectedItem.total_lembur || selectedItem.total_upah_lembur || 0) : 0;
  const previewBonus = Number(inputBonus.replace(/[^0-9]/g, '')) || 0;
  const previewKasbon = Number(inputKasbon.replace(/[^0-9]/g, '')) || 0;
  const previewGajiNeto = previewUpahDasar + previewLembur + previewBonus - previewKasbon;

  return (
    <View style={[styles.container, { padding: isMobile ? 16 : 30 }]}>
      
      {/* Header Halaman & Tombol Aksi */}
      <View style={[styles.headerRow, isMobile && styles.headerRowMobile]}>
        <View>
          <Text style={styles.pageTitle}>Perhitungan Penggajian</Text>
          <View style={styles.periodeBar}>
            <Text style={styles.pageSubtitle}>Periode Aktif:</Text>
            <TouchableOpacity
              style={styles.periodeDropdownBtn}
              onPress={() => setPeriodeModalVisible(true)}
            >
              <Feather name="calendar" size={14} color="#A78BFA" />
              <Text style={styles.periodeDropdownText}>{selectedPeriode}</Text>
              <Feather name="chevron-down" size={16} color="#C4B5FD" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={[styles.actionGroup, isMobile && { width: '100%' }]}>
          <TouchableOpacity 
            style={[
              styles.clearButton, 
              (clearing || dataPerPeriode.length === 0) && { opacity: 0.5 },
              isMobile && { flex: 1, justifyContent: 'center' }
            ]} 
            onPress={handleClearData}
            disabled={clearing || dataPerPeriode.length === 0}
          >
            {clearing ? (
              <ActivityIndicator size="small" color="#FCA5A5" style={{ marginRight: 6 }} />
            ) : (
              <Feather name="trash-2" size={16} color="#FCA5A5" style={{ marginRight: 6 }} />
            )}
            <Text style={styles.clearButtonText}>
              {clearing ? 'Menghapus...' : 'Clear Data'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[
              styles.uploadButton, 
              uploading && { opacity: 0.7 },
              isMobile && { flex: 2, justifyContent: 'center' }
            ]} 
            onPress={handleUploadAbsensi}
            disabled={uploading}
          >
            {uploading ? (
              <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 8 }} />
            ) : (
              <Feather name="upload" size={16} color="#FFFFFF" style={{ marginRight: 8 }} />
            )}
            <Text style={styles.uploadButtonText}>
              {uploading ? 'Memproses...' : 'Impor Absensi (Excel/CSV)'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Banner Notifikasi Sukses / Gagal */}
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
          placeholder={`Cari karyawan pada periode ${selectedPeriode}...`}
          placeholderTextColor="#6B7280"
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {/* Kontainer Tabel Perhitungan Penggajian */}
      <View style={styles.tableCard}>
        {loading ? (
          <ActivityIndicator size="large" color="#7C3AED" style={{ padding: 30 }} />
        ) : (
          <ScrollView horizontal={true}>
            <View>
              {/* Header Tabel */}
              <View style={[styles.tableRow, styles.tableHeader]}>
                <Text style={[styles.th, { width: 40 }]}>No</Text>
                <Text style={[styles.th, { width: 170 }]}>Nama Karyawan</Text>
                <Text style={[styles.th, { width: 130 }]}>Jabatan</Text>
                <Text style={[styles.th, { width: 85 }]}>Tipe Gaji</Text>
                <Text style={[styles.th, { width: 75, textAlign: 'center' }]}>Hari</Text>
                <Text style={[styles.th, { width: 105, textAlign: 'right' }]}>Upah/All In</Text>
                <Text style={[styles.th, { width: 95, textAlign: 'right' }]}>Lembur</Text>
                <Text style={[styles.th, { width: 95, textAlign: 'right' }]}>Bonus</Text>
                <Text style={[styles.th, { width: 95, textAlign: 'right' }]}>Kasbon</Text>
                <Text style={[styles.th, { width: 130, textAlign: 'right' }]}>Sisa Gaji (Neto)</Text>
                <Text style={[styles.th, { width: 95, textAlign: 'center' }]}>Aksi</Text>
              </View>

              {/* Baris Isi Tabel */}
              <ScrollView style={{ maxHeight: 420 }}>
                {filteredData.length === 0 ? (
                  <View style={{ padding: 24, alignItems: 'center' }}>
                    <Text style={{ color: '#9CA3AF' }}>
                      {`Belum ada data transaksi penggajian untuk periode ${selectedPeriode}. Klik "Impor Absensi (Excel/CSV)" untuk mengisi data.`}
                    </Text>
                  </View>
                ) : (
                  filteredData.map((item, index) => (
                    <View key={item.id || index} style={[styles.tableRow, index % 2 === 1 && styles.tableRowEven]}>
                      <Text style={[styles.td, { width: 40 }]}>{index + 1}</Text>
                      <Text style={[styles.td, { width: 170, fontWeight: 'bold' }]}>{item.karyawan_nama || item.nama}</Text>
                      <Text style={[styles.td, { width: 130 }]}>{item.jabatan}</Text>
                      
                      <View style={[styles.td, { width: 85 }]}>
                        <Text style={[
                          styles.tipeBadge, 
                          (item.tipe_gaji || item.tipe) === 'All In' ? styles.badgeAllIn : styles.badgeHarian
                        ]}>
                          {item.tipe_gaji || item.tipe || 'Harian'}
                        </Text>
                      </View>

                      <Text style={[styles.td, { width: 75, textAlign: 'center' }]}>
                        {item.jumlah_hari_kerja ?? item.hari ?? '-'}
                      </Text>

                      <Text style={[styles.td, { width: 105, textAlign: 'right' }]}>
                        {(item.tipe_gaji || item.tipe) === 'All In' 
                          ? 'All In' 
                          : `Rp ${Number(item.upah_per_hari || item.upah || 0).toLocaleString('id-ID')}`}
                      </Text>

                      <Text style={[styles.td, { width: 95, textAlign: 'right' }]}>
                        Rp {Number(item.total_lembur || item.lembur || 0).toLocaleString('id-ID')}
                      </Text>

                      <Text style={[styles.td, { width: 95, textAlign: 'right', color: '#34D399' }]}>
                        Rp {Number(item.bonus || 0).toLocaleString('id-ID')}
                      </Text>

                      <Text style={[styles.td, { width: 95, textAlign: 'right', color: '#EF4444' }]}>
                        Rp {Number(item.kasbon || 0).toLocaleString('id-ID')}
                      </Text>

                      <Text style={[styles.td, { width: 130, textAlign: 'right', fontWeight: 'bold', color: '#7C3AED' }]}>
                        Rp {Number(item.gaji_neto || item.total || 0).toLocaleString('id-ID')}
                      </Text>

                      <View style={[styles.td, { width: 95, alignItems: 'center' }]}>
                        <TouchableOpacity
                          style={styles.editActionBtn}
                          onPress={() => handleOpenEditModal(item)}
                        >
                          <Feather name="edit-2" size={12} color="#C4B5FD" />
                          <Text style={styles.editActionText}>Edit</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))
                )}
              </ScrollView>
            </View>
          </ScrollView>
        )}
      </View>

      {/* Modal Dropdown Pemilihan Periode Bulan */}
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
            <Text style={styles.modalTitle}>Pilih Periode Penggajian</Text>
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

      {/* Modal Input Manual Bonus & Kasbon */}
      <Modal
        visible={editModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Input Bonus & Kasbon</Text>
                <Text style={styles.modalSubtitle}>
                  {selectedItem?.karyawan_nama || selectedItem?.nama} • {selectedPeriode}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setEditModalVisible(false)}>
                <Feather name="x" size={22} color="#9CA3AF" />
              </TouchableOpacity>
            </View>

            {/* Ringkasan Upah Pokok & Lembur */}
            <View style={styles.summaryBox}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Upah Kerja / All In</Text>
                <Text style={styles.summaryValue}>{`Rp ${previewUpahDasar.toLocaleString('id-ID')}`}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Total Upah Lembur</Text>
                <Text style={styles.summaryValue}>{`Rp ${previewLembur.toLocaleString('id-ID')}`}</Text>
              </View>
            </View>

            {/* Input Bonus */}
            <Text style={styles.inputLabel}>Bonus / Insentif Tambahan (Rp)</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="0"
              placeholderTextColor="#6B7280"
              keyboardType="numeric"
              value={inputBonus}
              onChangeText={(txt) => setInputBonus(txt.replace(/[^0-9]/g, ''))}
            />

            {/* Input Kasbon */}
            <Text style={styles.inputLabel}>Potongan Kasbon (Rp)</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="0"
              placeholderTextColor="#6B7280"
              keyboardType="numeric"
              value={inputKasbon}
              onChangeText={(txt) => setInputKasbon(txt.replace(/[^0-9]/g, ''))}
            />

            {/* Pratinjau Sisa Gaji (Neto) */}
            <View style={styles.previewNetoBox}>
              <Text style={styles.previewNetoLabel}>Estimasi Sisa Gaji (Neto)</Text>
              <Text style={[styles.previewNetoValue, previewGajiNeto < 0 && { color: '#EF4444' }]}>
                {`Rp ${previewGajiNeto.toLocaleString('id-ID')}`}
              </Text>
            </View>

            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setEditModalVisible(false)}>
                <Text style={styles.cancelBtnText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, savingEdit && { opacity: 0.7 }]}
                onPress={handleSaveManualBonusKasbon}
                disabled={savingEdit}
              >
                <Text style={styles.saveBtnText}>
                  {savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121214' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  headerRowMobile: { flexDirection: 'column', alignItems: 'flex-start', gap: 14 },
  
  pageTitle: { fontSize: 26, fontWeight: 'bold', color: '#F3F4F6', marginBottom: 6 },
  periodeBar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pageSubtitle: { fontSize: 14, color: '#9CA3AF' },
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

  actionGroup: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  
  clearButton: {
    flexDirection: 'row',
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: '#EF4444',
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  clearButtonText: { color: '#FCA5A5', fontSize: 14, fontWeight: 'bold' },

  uploadButton: { flexDirection: 'row', backgroundColor: '#7C3AED', paddingVertical: 12, paddingHorizontal: 16, borderRadius: 10, alignItems: 'center', elevation: 2 },
  uploadButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: 'bold' },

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
  notifSuccess: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderColor: '#10B981',
  },
  notifError: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderColor: '#EF4444',
  },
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

  tableCard: { backgroundColor: '#1E1E24', borderRadius: 12, borderWidth: 1, borderColor: '#2D2D35', padding: 15, elevation: 2 },
  tableRow: { flexDirection: 'row', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#2D2D35', alignItems: 'center' },
  tableHeader: { backgroundColor: '#7C3AED', borderRadius: 8, paddingVertical: 10 },
  tableRowEven: { backgroundColor: '#18181C' },
  th: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 13, paddingHorizontal: 8, textAlign: 'left' },
  td: { color: '#F3F4F6', fontSize: 13, paddingHorizontal: 8 },
  
  tipeBadge: { fontSize: 11, fontWeight: 'bold', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, textAlign: 'center' },
  badgeHarian: { color: '#60A5FA', backgroundColor: 'rgba(96, 165, 250, 0.15)' },
  badgeAllIn: { color: '#F59E0B', backgroundColor: 'rgba(245, 158, 11, 0.15)' },

  editActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(124, 58, 237, 0.2)',
    borderWidth: 1,
    borderColor: '#7C3AED',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  editActionText: { color: '#E9D5FF', fontSize: 12, fontWeight: 'bold' },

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

  modalCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: '#1E1E24',
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: '#2D2D35',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFFFFF' },
  modalSubtitle: { fontSize: 13, color: '#A78BFA', marginTop: 2, fontWeight: '600' },

  summaryBox: {
    backgroundColor: '#121214',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#2D2D35',
    gap: 6,
    marginBottom: 12,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  summaryLabel: { fontSize: 12, color: '#9CA3AF' },
  summaryValue: { fontSize: 13, fontWeight: 'bold', color: '#F3F4F6' },

  inputLabel: { fontSize: 13, fontWeight: '600', color: '#D1D5DB', marginBottom: 6, marginTop: 10 },
  modalInput: {
    backgroundColor: '#121214',
    borderWidth: 1,
    borderColor: '#2D2D35',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: 'bold',
    outlineStyle: 'none',
  } as any,

  previewNetoBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(124, 58, 237, 0.15)',
    borderWidth: 1,
    borderColor: '#7C3AED',
    borderRadius: 10,
    padding: 14,
    marginTop: 18,
  },
  previewNetoLabel: { fontSize: 13, fontWeight: 'bold', color: '#E9D5FF' },
  previewNetoValue: { fontSize: 17, fontWeight: 'bold', color: '#FFFFFF' },

  modalFooter: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 20 },
  cancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#2D2D35',
  },
  cancelBtnText: { color: '#D1D5DB', fontWeight: '600' },
  saveBtn: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 8,
    backgroundColor: '#7C3AED',
  },
  saveBtnText: { color: '#FFFFFF', fontWeight: 'bold' },
});