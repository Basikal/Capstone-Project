import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
  Modal,
  useWindowDimensions,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import API from '../../services/api';

export default function KelolaUserScreen() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [notif, setNotif] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // State Form Tambah User & Profil Karyawan
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'karyawan' | 'admin'>('karyawan');
  const [namaKaryawan, setNamaKaryawan] = useState('');
  const [jabatan, setJabatan] = useState('');
  const [tipeGaji, setTipeGaji] = useState<'harian' | 'all_in'>('harian');
  const [upahPerHari, setUpahPerHari] = useState('');

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const response = await API.get('users/');
      setUsers(response.data);
    } catch (error) {
      console.error(error);
      setNotif({ type: 'error', text: 'Gagal mengambil daftar akun pengguna dari server.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const resetForm = () => {
    setUsername('');
    setPassword('');
    setRole('karyawan');
    setNamaKaryawan('');
    setJabatan('');
    setTipeGaji('harian');
    setUpahPerHari('');
  };

  const handleTambahUser = async () => {
    if (!username.trim() || !password.trim()) {
      Alert.alert('Peringatan', 'Username dan password wajib diisi.');
      return;
    }

    try {
      setSaving(true);
      setNotif(null);
      const response = await API.post('users/', {
        username: username.trim(),
        password: password.trim(),
        role,
        nama_karyawan: namaKaryawan.trim() || username.trim(),
        jabatan: jabatan.trim() || 'Karyawan',
        tipe_gaji: tipeGaji,
        upah_per_hari: Number(upahPerHari) || 0,
      });

      setModalVisible(false);
      resetForm();
      await fetchUsers();
      setNotif({ type: 'success', text: response.data?.message || 'Akun berhasil ditambahkan!' });
    } catch (error: any) {
      const msg = error.response?.data?.error || 'Gagal membuat akun baru.';
      Alert.alert('Gagal', msg);
    } finally {
      setSaving(false);
    }
  };

  const executeToggleStatus = async (id: number) => {
    try {
      setNotif(null);
      const response = await API.post(`users/${id}/toggle-status/`);
      await fetchUsers();
      setNotif({ type: 'success', text: response.data?.message || 'Status akun diperbarui.' });
    } catch (error: any) {
      setNotif({ type: 'error', text: error.response?.data?.error || 'Gagal mengubah status akun.' });
    }
  };

  const handleToggleStatus = (item: any) => {
    const aksi = item.is_active ? 'Nonaktifkan' : 'Aktifkan kembali';
    const pesan = item.is_active
      ? `Nonaktifkan akun "${item.username}"? Pengguna tidak akan bisa login, namun seluruh data riwayat penggajian tetap tersimpan.`
      : `Aktifkan kembali akun "${item.username}" agar dapat login ke sistem?`;

    if (Platform.OS === 'web') {
      if (window.confirm(pesan)) {
        executeToggleStatus(item.id);
      }
    } else {
      Alert.alert(`Konfirmasi ${aksi}`, pesan, [
        { text: 'Batal', style: 'cancel' },
        { text: aksi, onPress: () => executeToggleStatus(item.id) },
      ]);
    }
  };

  const filteredUsers = users.filter(
    (u) =>
      (u.username || '').toLowerCase().includes(search.toLowerCase()) ||
      (u.nama_karyawan || '').toLowerCase().includes(search.toLowerCase()) ||
      (u.jabatan || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <View style={[styles.container, { padding: isMobile ? 16 : 30 }]}>
      {/* Header Halaman */}
      <View style={[styles.headerRow, isMobile && styles.headerRowMobile]}>
        <View>
          <Text style={styles.pageTitle}>Kelola User & Karyawan</Text>
          <Text style={styles.pageSubtitle}>Manajemen akun login Admin, Karyawan, serta status keaktifan</Text>
        </View>

        <TouchableOpacity
          style={[styles.addButton, isMobile && { width: '100%', justifyContent: 'center' }]}
          onPress={() => setModalVisible(true)}
        >
          <Feather name="user-plus" size={16} color="#FFFFFF" style={{ marginRight: 8 }} />
          <Text style={styles.addButtonText}>Tambah User / Karyawan</Text>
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

      {/* Pencarian */}
      <View style={styles.searchContainer}>
        <Feather name="search" size={18} color="#9CA3AF" />
        <TextInput
          style={styles.searchInput}
          placeholder="Cari username, nama karyawan, atau jabatan..."
          placeholderTextColor="#6B7280"
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {/* Tabel Daftar User */}
      <View style={styles.tableCard}>
        {loading ? (
          <ActivityIndicator size="large" color="#7C3AED" style={{ padding: 30 }} />
        ) : (
          <ScrollView horizontal={true}>
            <View>
              <View style={[styles.tableRow, styles.tableHeader]}>
                <Text style={[styles.th, { width: 45 }]}>No</Text>
                <Text style={[styles.th, { width: 120 }]}>Username</Text>
                <Text style={[styles.th, { width: 170 }]}>Nama Lengkap</Text>
                <Text style={[styles.th, { width: 130 }]}>Jabatan</Text>
                <Text style={[styles.th, { width: 90 }]}>Role</Text>
                <Text style={[styles.th, { width: 95, textAlign: 'center' }]}>Status</Text>
                <Text style={[styles.th, { width: 120, textAlign: 'right' }]}>Tarif Dasar</Text>
                <Text style={[styles.th, { width: 135, textAlign: 'center' }]}>Aksi</Text>
              </View>

              <ScrollView style={{ maxHeight: 420 }}>
                {filteredUsers.map((item, index) => {
                  const isActive = item.is_active !== false;
                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.tableRow,
                        index % 2 === 1 && styles.tableRowEven,
                        !isActive && { opacity: 0.65 },
                      ]}
                    >
                      <Text style={[styles.td, { width: 45 }]}>{index + 1}</Text>
                      <Text style={[styles.td, { width: 120, fontWeight: 'bold', color: '#A78BFA' }]}>
                        {item.username}
                      </Text>
                      <Text style={[styles.td, { width: 170 }]}>{item.nama_karyawan}</Text>
                      <Text style={[styles.td, { width: 130 }]}>{item.jabatan}</Text>
                      <View style={[styles.td, { width: 90 }]}>
                        <Text
                          style={[
                            styles.roleBadge,
                            item.role === 'admin' || item.is_superuser ? styles.badgeAdmin : styles.badgeKaryawan,
                          ]}
                        >
                          {item.role === 'admin' || item.is_superuser ? 'Admin' : 'Karyawan'}
                        </Text>
                      </View>
                      <View style={[styles.td, { width: 95, alignItems: 'center' }]}>
                        <Text style={[styles.statusBadge, isActive ? styles.statusAktif : styles.statusNonaktif]}>
                          {isActive ? 'Aktif' : 'Nonaktif'}
                        </Text>
                      </View>
                      <Text style={[styles.td, { width: 120, textAlign: 'right' }]}>
                        {item.upah_per_hari > 0
                          ? `Rp ${Number(item.upah_per_hari).toLocaleString('id-ID')}`
                          : '-'}
                      </Text>
                      <View style={[styles.td, { width: 135, alignItems: 'center' }]}>
                        {item.username !== 'admin' && !item.is_superuser ? (
                          <TouchableOpacity
                            style={[styles.toggleActionBtn, isActive ? styles.btnDeactivate : styles.btnActivate]}
                            onPress={() => handleToggleStatus(item)}
                          >
                            <Feather
                              name={isActive ? 'user-x' : 'user-check'}
                              size={13}
                              color={isActive ? '#FCA5A5' : '#6EE7B7'}
                            />
                            <Text style={[styles.toggleActionText, { color: isActive ? '#FCA5A5' : '#6EE7B7' }]}>
                              {isActive ? 'Nonaktifkan' : 'Aktifkan'}
                            </Text>
                          </TouchableOpacity>
                        ) : (
                          <Text style={{ color: '#6B7280', fontSize: 12 }}>Utama</Text>
                        )}
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            </View>
          </ScrollView>
        )}
      </View>

      {/* Modal Tambah User Baru */}
      <Modal visible={modalVisible} transparent animationType="fade" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Tambah Akun Baru</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Feather name="x" size={22} color="#9CA3AF" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 460 }}>
              <Text style={styles.label}>Hak Akses (Role)</Text>
              <View style={styles.toggleRow}>
                <TouchableOpacity
                  style={[styles.toggleBtn, role === 'karyawan' && styles.toggleBtnActive]}
                  onPress={() => setRole('karyawan')}
                >
                  <Text style={[styles.toggleText, role === 'karyawan' && styles.toggleTextActive]}>Karyawan</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.toggleBtn, role === 'admin' && styles.toggleBtnActive]}
                  onPress={() => setRole('admin')}
                >
                  <Text style={[styles.toggleText, role === 'admin' && styles.toggleTextActive]}>Admin</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.label}>Username Login *</Text>
              <TextInput
                style={styles.input}
                placeholder="Contoh: rina"
                placeholderTextColor="#6B7280"
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
              />

              <Text style={styles.label}>Password *</Text>
              <TextInput
                style={styles.input}
                placeholder="Masukkan password..."
                placeholderTextColor="#6B7280"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />

              {role === 'karyawan' && (
                <>
                  <Text style={styles.label}>Nama Lengkap Karyawan (Sesuai Absensi)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Contoh: Rina Marlina"
                    placeholderTextColor="#6B7280"
                    value={namaKaryawan}
                    onChangeText={setNamaKaryawan}
                  />

                  <Text style={styles.label}>Jabatan</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Contoh: Staff Keuangan / Welder"
                    placeholderTextColor="#6B7280"
                    value={jabatan}
                    onChangeText={setJabatan}
                  />

                  <Text style={styles.label}>Tipe Pengupahan</Text>
                  <View style={styles.toggleRow}>
                    <TouchableOpacity
                      style={[styles.toggleBtn, tipeGaji === 'harian' && styles.toggleBtnActive]}
                      onPress={() => setTipeGaji('harian')}
                    >
                      <Text style={[styles.toggleText, tipeGaji === 'harian' && styles.toggleTextActive]}>
                        Gaji Harian
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.toggleBtn, tipeGaji === 'all_in' && styles.toggleBtnActive]}
                      onPress={() => setTipeGaji('all_in')}
                    >
                      <Text style={[styles.toggleText, tipeGaji === 'all_in' && styles.toggleTextActive]}>
                        All In
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.label}>
                    {tipeGaji === 'all_in' ? 'Nominal Gaji All In (Rp)' : 'Tarif Upah Per Hari (Rp)'}
                  </Text>
                  <TextInput
                    style={styles.input}
                    placeholder={tipeGaji === 'all_in' ? 'Contoh: 5000000' : 'Contoh: 110000'}
                    placeholderTextColor="#6B7280"
                    keyboardType="numeric"
                    value={upahPerHari}
                    onChangeText={setUpahPerHari}
                  />
                </>
              )}
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelBtnText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleTambahUser} disabled={saving}>
                <Text style={styles.saveBtnText}>{saving ? 'Menyimpan...' : 'Simpan Akun'}</Text>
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
  pageTitle: { fontSize: 26, fontWeight: 'bold', color: '#F3F4F6', marginBottom: 4 },
  pageSubtitle: { fontSize: 14, color: '#9CA3AF' },

  addButton: {
    flexDirection: 'row',
    backgroundColor: '#7C3AED',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
  },
  addButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: 'bold' },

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

  tableCard: { backgroundColor: '#1E1E24', borderRadius: 12, borderWidth: 1, borderColor: '#2D2D35', padding: 15 },
  tableRow: { flexDirection: 'row', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#2D2D35', alignItems: 'center' },
  tableHeader: { backgroundColor: '#7C3AED', borderRadius: 8, paddingVertical: 10 },
  tableRowEven: { backgroundColor: '#18181C' },
  th: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 13, paddingHorizontal: 8 },
  td: { color: '#F3F4F6', fontSize: 13, paddingHorizontal: 8 },

  roleBadge: { fontSize: 11, fontWeight: 'bold', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, textAlign: 'center' },
  badgeAdmin: { color: '#F59E0B', backgroundColor: 'rgba(245, 158, 11, 0.15)' },
  badgeKaryawan: { color: '#60A5FA', backgroundColor: 'rgba(96, 165, 250, 0.15)' },

  statusBadge: { fontSize: 11, fontWeight: 'bold', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, textAlign: 'center' },
  statusAktif: { color: '#34D399', backgroundColor: 'rgba(16, 185, 129, 0.15)' },
  statusNonaktif: { color: '#F87171', backgroundColor: 'rgba(239, 68, 68, 0.15)' },

  toggleActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
  },
  btnDeactivate: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderColor: 'rgba(239, 68, 68, 0.4)',
  },
  btnActivate: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderColor: 'rgba(16, 185, 129, 0.4)',
  },
  toggleActionText: { fontSize: 11, fontWeight: 'bold' },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: '#1E1E24',
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: '#2D2D35',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFFFFF' },
  label: { fontSize: 13, fontWeight: '600', color: '#D1D5DB', marginBottom: 6, marginTop: 10 },
  input: {
    backgroundColor: '#121214',
    borderWidth: 1,
    borderColor: '#2D2D35',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontSize: 14,
    outlineStyle: 'none',
  } as any,
  toggleRow: { flexDirection: 'row', gap: 10 },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2D2D35',
    backgroundColor: '#121214',
    alignItems: 'center',
  },
  toggleBtnActive: {
    borderColor: '#7C3AED',
    backgroundColor: 'rgba(124, 58, 237, 0.2)',
  },
  toggleText: { color: '#9CA3AF', fontWeight: '600', fontSize: 13 },
  toggleTextActive: { color: '#FFFFFF', fontWeight: 'bold' },

  modalFooter: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 22 },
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