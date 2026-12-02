import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  ScrollView, 
  ActivityIndicator, 
  Alert,
  useWindowDimensions,
  Linking,
  Modal
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import API from '../../services/api';

const BULAN_LIST = [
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

const getBulanIndex = (label: string) => {
  const idx = BULAN_LIST.indexOf(label);
  return idx === -1 ? 9 : idx; // Default Oktober 2026
};

export default function LaporanScreen() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  const [dariBulan, setDariBulan] = useState('Juli 2026');
  const [sampaiBulan, setSampaiBulan] = useState('Oktober 2026');
  const [pickerTarget, setPickerTarget] = useState<'dari' | 'sampai' | null>(null);

  const [loadingRekap, setLoadingRekap] = useState(false);

  // State Rekapitulasi Laporan - Real-time sesuai rentang bulan
  const [rekapData, setRekapData] = useState({
    totalTransaksi: 0,
    totalPengeluaran: 'Rp 0',
    totalLembur: 'Rp 0',
    totalKasbon: 'Rp 0',
  });

  // Load & Hitung Ringkasan Rekap Laporan berdasarkan rentang bulan
  const fetchRekapLaporan = async () => {
    try {
      setLoadingRekap(true);
      const response = await API.get('penggajian/');
      const allData = Array.isArray(response.data) ? response.data : [];

      const idxDari = getBulanIndex(dariBulan);
      const idxSampai = getBulanIndex(sampaiBulan);
      const minIdx = Math.min(idxDari, idxSampai);
      const maxIdx = Math.max(idxDari, idxSampai);

      const filtered = allData.filter((item: any) => {
        const namaPeriode = item.nama_periode || item.periode || 'Oktober 2026';
        const idxItem = BULAN_LIST.indexOf(namaPeriode);
        if (idxItem === -1) return false;
        return idxItem >= minIdx && idxItem <= maxIdx;
      });

      const totalTransaksi = filtered.length;
      const sumNetto = filtered.reduce((acc: number, item: any) => acc + Number(item.gaji_neto || item.gaji_diterima || 0), 0);
      const sumLembur = filtered.reduce((acc: number, item: any) => acc + Number(item.total_lembur || item.total_upah_lembur || 0), 0);
      const sumKasbon = filtered.reduce((acc: number, item: any) => acc + Number(item.kasbon || 0), 0);

      setRekapData({
        totalTransaksi,
        totalPengeluaran: `Rp ${sumNetto.toLocaleString('id-ID')}`,
        totalLembur: `Rp ${sumLembur.toLocaleString('id-ID')}`,
        totalKasbon: `Rp ${sumKasbon.toLocaleString('id-ID')}`,
      });
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Gagal memuat rekapitulasi laporan dari server.');
    } finally {
      setLoadingRekap(false);
    }
  };

  useEffect(() => {
    fetchRekapLaporan();
  }, [dariBulan, sampaiBulan]);

  // Ekspor Rekap Penggajian Rentang Bulan ke Excel (.xlsx)
  const handleExportExcel = () => {
    const baseUrl = API.defaults.baseURL || 'http://127.0.0.1:8000/api/';
    const url = `${baseUrl}penggajian/export-laporan-excel/?dari=${encodeURIComponent(dariBulan)}&sampai=${encodeURIComponent(sampaiBulan)}`;
    Linking.openURL(url);
  };

  // Ekspor Rekap Laporan & Ringkasan Potongan Rentang Bulan ke PDF
  const handleExportPDF = () => {
    const baseUrl = API.defaults.baseURL || 'http://127.0.0.1:8000/api/';
    const url = `${baseUrl}penggajian/export-laporan-pdf/?dari=${encodeURIComponent(dariBulan)}&sampai=${encodeURIComponent(sampaiBulan)}`;
    Linking.openURL(url);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={[styles.contentContainer, { padding: isMobile ? 16 : 30 }]}>
      {/* Header Halaman */}
      <View style={styles.header}>
        <Text style={styles.title}>Laporan Penggajian</Text>
        <Text style={styles.subtitle}>Rekapitulasi dan ekspor data penggajian PT FTB berdasarkan rentang bulan</Text>
      </View>

      {/* Modal Pilihan Bulan (Dari / Sampai) */}
      <Modal
        visible={pickerTarget !== null}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setPickerTarget(null)}
      >
        <TouchableOpacity 
          style={styles.modalOverlay} 
          activeOpacity={1} 
          onPress={() => setPickerTarget(null)}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              {pickerTarget === 'dari' ? 'Pilih Bulan Awal' : 'Pilih Bulan Akhir'}
            </Text>
            <ScrollView style={{ maxHeight: 340 }}>
              {BULAN_LIST.map((item) => {
                const isSelected = pickerTarget === 'dari' ? dariBulan === item : sampaiBulan === item;
                return (
                  <TouchableOpacity
                    key={item}
                    style={[styles.modalItem, isSelected && styles.modalItemActive]}
                    onPress={() => {
                      if (pickerTarget === 'dari') {
                        setDariBulan(item);
                      } else {
                        setSampaiBulan(item);
                      }
                      setPickerTarget(null);
                    }}
                  >
                    <Text style={[styles.modalItemText, isSelected && styles.modalItemTextActive]}>
                      {item}
                    </Text>
                    {isSelected && <Feather name="check" size={18} color="#7C3AED" />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Kartu Filter Rentang Bulan & Ringkasan Rekapitulasi */}
      <View style={styles.rekapCard}>
        <View style={[styles.rekapHeader, isMobile && { flexDirection: 'column', alignItems: 'flex-start', gap: 14 }]}>
          <View style={[styles.rangeRow, isMobile && { flexDirection: 'column', width: '100%' }]}>
            <View>
              <Text style={styles.rekapLabel}>Dari Bulan</Text>
              <TouchableOpacity style={styles.periodeSelector} onPress={() => setPickerTarget('dari')}>
                <Feather name="calendar" size={16} color="#7C3AED" />
                <Text style={styles.rekapPeriodeText}>{dariBulan}</Text>
                <Feather name="chevron-down" size={18} color="#9CA3AF" />
              </TouchableOpacity>
            </View>

            {!isMobile && (
              <Text style={styles.rangeSeparator}>s/d</Text>
            )}

            <View>
              <Text style={styles.rekapLabel}>Sampai Bulan</Text>
              <TouchableOpacity style={styles.periodeSelector} onPress={() => setPickerTarget('sampai')}>
                <Feather name="calendar" size={16} color="#7C3AED" />
                <Text style={styles.rekapPeriodeText}>{sampaiBulan}</Text>
                <Feather name="chevron-down" size={18} color="#9CA3AF" />
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity style={styles.filterBtn} onPress={fetchRekapLaporan}>
            <Feather name="refresh-cw" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
            <Text style={styles.filterBtnText}>Refresh Data</Text>
          </TouchableOpacity>
        </View>

        {loadingRekap ? (
          <ActivityIndicator size="small" color="#7C3AED" style={{ padding: 20 }} />
        ) : (
          <View style={[styles.rekapGrid, isMobile && styles.rekapGridMobile]}>
            <View style={styles.rekapItem}>
              <Text style={styles.rekapItemTitle}>Total Slip / Transaksi</Text>
              <Text style={styles.rekapItemValue}>{`${rekapData.totalTransaksi} Data`}</Text>
            </View>
            <View style={styles.rekapItem}>
              <Text style={styles.rekapItemTitle}>Total Gaji Netto</Text>
              <Text style={[styles.rekapItemValue, { color: '#7C3AED' }]}>{rekapData.totalPengeluaran}</Text>
            </View>
            <View style={styles.rekapItem}>
              <Text style={styles.rekapItemTitle}>Total Biaya Lembur</Text>
              <Text style={styles.rekapItemValue}>{rekapData.totalLembur}</Text>
            </View>
            <View style={styles.rekapItem}>
              <Text style={styles.rekapItemTitle}>Total Potongan Kasbon</Text>
              <Text style={[styles.rekapItemValue, { color: '#EF4444' }]}>{rekapData.totalKasbon}</Text>
            </View>
          </View>
        )}
      </View>

      {/* Opsi Ekspor Dokumen */}
      <View style={[styles.gridContainer, isMobile && styles.gridContainerMobile]}>
        
        {/* Kartu Ekspor Excel */}
        <View style={styles.card}>
          <View style={styles.iconContainer}>
            <Feather name="file-text" size={32} color="#7C3AED" />
          </View>
          <Text style={styles.cardTitle}>Ekspor Excel (.xlsx)</Text>
          <Text style={styles.cardDesc}>
            Unduh rincian upah harian, lembur, potongan kasbon, dan gaji bersih periode {dariBulan} s/d {sampaiBulan}.
          </Text>
          <TouchableOpacity style={styles.btn} onPress={handleExportExcel}>
            <Feather name="download" size={16} color="#FFFFFF" style={{ marginRight: 8 }} />
            <Text style={styles.btnText}>Unduh Excel (.xlsx)</Text>
          </TouchableOpacity>
        </View>

        {/* Kartu Ekspor PDF */}
        <View style={styles.card}>
          <View style={styles.iconContainer}>
            <Feather name="pie-chart" size={32} color="#7C3AED" />
          </View>
          <Text style={styles.cardTitle}>Ekspor Rekap PDF</Text>
          <Text style={styles.cardDesc}>
            Unduh berkas cetak resmi rekapitulasi penggajian perusahaan periode {dariBulan} s/d {sampaiBulan}.
          </Text>
          <TouchableOpacity style={styles.btn} onPress={handleExportPDF}>
            <Feather name="download" size={16} color="#FFFFFF" style={{ marginRight: 8 }} />
            <Text style={styles.btnText}>Unduh Dokumen PDF</Text>
          </TouchableOpacity>
        </View>

      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121214' },
  contentContainer: { padding: 30 },
  header: { marginBottom: 20 },
  title: { fontSize: 26, fontWeight: 'bold', color: '#F3F4F6', marginBottom: 4 },
  subtitle: { fontSize: 14, color: '#9CA3AF' },
  
  rekapCard: {
    backgroundColor: '#1E1E24',
    borderRadius: 14,
    padding: 20,
    borderWidth: 1,
    borderColor: '#2D2D35',
    marginBottom: 20,
  },
  rekapHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#2D2D35',
    marginBottom: 16,
  },
  rangeRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
  },
  rangeSeparator: {
    color: '#9CA3AF',
    fontWeight: 'bold',
    fontSize: 14,
    paddingBottom: 10,
  },
  rekapLabel: { fontSize: 12, color: '#9CA3AF', marginBottom: 6 },
  periodeSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#121214',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2D2D35',
  },
  rekapPeriodeText: { fontSize: 15, fontWeight: 'bold', color: '#FFFFFF' },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(124, 58, 237, 0.2)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#7C3AED',
  },
  filterBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: 'bold' },
  rekapGrid: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  rekapGridMobile: { flexDirection: 'column', gap: 14 },
  rekapItem: { gap: 4 },
  rekapItemTitle: { fontSize: 12, color: '#9CA3AF' },
  rekapItemValue: { fontSize: 16, fontWeight: 'bold', color: '#FFFFFF' },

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

  gridContainer: { flexDirection: 'row', gap: 20 },
  gridContainerMobile: { flexDirection: 'column' },
  card: {
    flex: 1,
    backgroundColor: '#1E1E24',
    padding: 24,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#2D2D35',
    justifyContent: 'space-between',
    gap: 12,
  },
  iconContainer: {
    width: 50,
    height: 50,
    borderRadius: 12,
    backgroundColor: 'rgba(124, 58, 237, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardTitle: { fontSize: 17, fontWeight: 'bold', color: '#FFFFFF' },
  cardDesc: { fontSize: 13, color: '#9CA3AF', lineHeight: 20 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#7C3AED',
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 10,
  },
  btnText: { color: '#FFFFFF', fontSize: 14, fontWeight: 'bold' },
});