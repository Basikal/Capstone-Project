import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  useWindowDimensions, 
  ActivityIndicator,
  TouchableOpacity,
  Modal
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import API from '../../services/api';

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

export default function DashboardScreen() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  const [selectedPeriode, setSelectedPeriode] = useState('Oktober 2026');
  const [periodeModalVisible, setPeriodeModalVisible] = useState(false);

  const [loading, setLoading] = useState(true);
  const [totalKaryawan, setTotalKaryawan] = useState(0);
  const [allTransaksi, setAllTransaksi] = useState<any[]>([]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [resKaryawan, resPenggajian] = await Promise.all([
        API.get('karyawan/'),
        API.get('penggajian/'),
      ]);

      const dataKaryawan = Array.isArray(resKaryawan.data) ? resKaryawan.data : [];
      const dataPenggajian = Array.isArray(resPenggajian.data) ? resPenggajian.data : [];

      setTotalKaryawan(dataKaryawan.length);
      setAllTransaksi(dataPenggajian);
    } catch (error) {
      console.error('Gagal memuat data dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // Filter transaksi khusus untuk periode bulan yang dipilih
  const listTransaksi = allTransaksi
    .filter((item) => (item.nama_periode || item.periode || 'Oktober 2026') === selectedPeriode)
    .sort(
      (a, b) =>
        Number(b.gaji_neto || b.gaji_diterima || 0) -
        Number(a.gaji_neto || a.gaji_diterima || 0)
    );

  const totalGajiBulanIni = listTransaksi.reduce(
    (acc: number, item: any) => acc + Number(item.gaji_neto || item.gaji_diterima || 0),
    0
  );

  const jumlahTransaksi = listTransaksi.length;

  const maxGaji = listTransaksi.reduce(
    (max, item) => Math.max(max, Number(item.gaji_neto || item.gaji_diterima || 0)),
    1
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={[styles.contentContainer, { padding: isMobile ? 16 : 30 }]}>
      {/* Header + Dropdown Periode + Refresh */}
      <View style={[styles.headerRow, isMobile && styles.headerRowMobile]}>
        <View>
          <Text style={styles.title}>Dashboard</Text>
          <Text style={styles.subtitle}>Selamat datang, Admin • Ringkasan Real-Time PT FTB</Text>
        </View>

        <View style={[styles.headerActions, isMobile && { width: '100%' }]}>
          <TouchableOpacity
            style={[styles.periodeBtn, isMobile && { flex: 1, justifyContent: 'space-between' }]}
            onPress={() => setPeriodeModalVisible(true)}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="calendar-outline" size={16} color="#A78BFA" />
              <Text style={styles.periodeBtnText}>{selectedPeriode}</Text>
            </View>
            <Ionicons name="chevron-down" size={16} color="#C4B5FD" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.refreshBtn} onPress={fetchDashboardData}>
            <Ionicons name="refresh-outline" size={18} color="#FFFFFF" />
            <Text style={styles.refreshBtnText}>Refresh</Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#7C3AED" style={{ padding: 40 }} />
      ) : (
        <>
          {/* Grid Card Statistik */}
          <View style={[styles.cardGrid, isMobile && styles.cardGridMobile]}>
            {/* Card 1 */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Total Karyawan</Text>
                <View style={styles.iconWrapper}>
                  <Ionicons name="people-outline" size={20} color="#7C3AED" />
                </View>
              </View>
              <Text style={styles.cardValue}>{`${totalKaryawan} Orang`}</Text>
            </View>

            {/* Card 2 */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Total Gaji Neto</Text>
                <View style={styles.iconWrapper}>
                  <Ionicons name="cash-outline" size={20} color="#7C3AED" />
                </View>
              </View>
              <Text style={styles.cardValue}>{`Rp ${totalGajiBulanIni.toLocaleString('id-ID')}`}</Text>
            </View>

            {/* Card 3 */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Penggajian Selesai</Text>
                <View style={styles.iconWrapper}>
                  <Ionicons name="checkmark-done-outline" size={20} color="#7C3AED" />
                </View>
              </View>
              <Text style={styles.cardValue}>{`${jumlahTransaksi} / ${totalKaryawan}`}</Text>
            </View>
          </View>

          {/* Area Rekap/Grafik Real-Time */}
          <View style={styles.chartCard}>
            <View style={[styles.chartHeader, isMobile && { flexDirection: 'column', alignItems: 'flex-start' }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Ionicons name="bar-chart-outline" size={24} color="#7C3AED" />
                <Text style={styles.chartTitle}>Distribusi Gaji Neto Karyawan</Text>
              </View>
              <View style={styles.chartBadge}>
                <Text style={styles.chartBadgeText}>{selectedPeriode}</Text>
              </View>
            </View>

            {listTransaksi.length === 0 ? (
              <View style={styles.chartPlaceholder}>
                <Ionicons name="stats-chart" size={48} color="#7C3AED" style={{ opacity: 0.5 }} />
                <Text style={styles.chartPlaceholderText}>
                  {`Belum ada data transaksi penggajian untuk periode ${selectedPeriode}.`}
                </Text>
              </View>
            ) : (
              <View style={styles.chartList}>
                {listTransaksi.map((item, idx) => {
                  const nama = item.karyawan_nama || item.nama_karyawan || `Karyawan ${idx + 1}`;
                  const jabatan = item.jabatan || 'Karyawan';
                  const gaji = Number(item.gaji_neto || item.gaji_diterima || 0);
                  const persentase = Math.max(8, Math.round((gaji / maxGaji) * 100));

                  return (
                    <View key={item.id || idx} style={styles.barRow}>
                      <View style={styles.barLabelRow}>
                        <View style={styles.barLeftInfo}>
                          <Text style={styles.barName}>{nama}</Text>
                          <Text style={styles.barRole}>{`• ${jabatan}`}</Text>
                        </View>

                        <Text style={styles.barAmount}>{`Rp ${gaji.toLocaleString('id-ID')}`}</Text>
                      </View>

                      <View style={styles.barTrack}>
                        <View style={[styles.barFill, { width: `${persentase}%` }]} />
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </>
      )}

      {/* Modal Pilihan Periode */}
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
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Pilih Periode Dashboard</Text>
            <ScrollView style={{ maxHeight: 340, marginTop: 10 }}>
              {DAFTAR_PERIODE.map((bln) => {
                const active = bln === selectedPeriode;
                return (
                  <TouchableOpacity
                    key={bln}
                    style={[styles.modalOptionItem, active && styles.modalOptionActive]}
                    onPress={() => {
                      setSelectedPeriode(bln);
                      setPeriodeModalVisible(false);
                    }}
                  >
                    <Text style={[styles.modalOptionText, active && styles.modalOptionTextActive]}>
                      {bln}
                    </Text>
                    {active && <Ionicons name="checkmark" size={18} color="#7C3AED" />}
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
  container: {
    flex: 1,
    backgroundColor: '#121214',
  },
  contentContainer: {
    padding: 30,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 25,
  },
  headerRowMobile: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 14,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  periodeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#1E1E24',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#7C3AED',
  },
  periodeBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: 'bold',
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1E1E24',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2D2D35',
  },
  refreshBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  cardGrid: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 25,
  },
  cardGridMobile: {
    flexDirection: 'column',
  },
  card: {
    flex: 1,
    backgroundColor: '#1E1E24',
    padding: 20,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#2D2D35',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#9CA3AF',
  },
  iconWrapper: {
    backgroundColor: 'rgba(124, 58, 237, 0.15)',
    padding: 8,
    borderRadius: 10,
  },
  cardValue: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  chartCard: {
    backgroundColor: '#1E1E24',
    borderRadius: 14,
    padding: 20,
    borderWidth: 1,
    borderColor: '#2D2D35',
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginBottom: 20,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  chartBadge: {
    backgroundColor: 'rgba(124, 58, 237, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(124, 58, 237, 0.4)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  chartBadgeText: {
    color: '#C4B5FD',
    fontSize: 12,
    fontWeight: 'bold',
  },
  chartPlaceholder: {
    height: 220,
    backgroundColor: '#121214',
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#2D2D35',
    borderStyle: 'dashed',
  },
  chartPlaceholderText: {
    color: '#6B7280',
    fontSize: 13,
    textAlign: 'center',
  },
  chartList: {
    gap: 16,
  },
  barRow: {
    gap: 7,
  },
  barLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  barLeftInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  barName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F3F4F6',
  },
  barRole: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  barAmount: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#A78BFA',
  },
  barTrack: {
    height: 10,
    backgroundColor: '#121214',
    borderRadius: 6,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    backgroundColor: '#7C3AED',
    borderRadius: 6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#1E1E24',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#2D2D35',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  modalOptionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  modalOptionActive: {
    backgroundColor: 'rgba(124, 58, 237, 0.15)',
  },
  modalOptionText: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  modalOptionTextActive: {
    color: '#7C3AED',
    fontWeight: 'bold',
  },
});