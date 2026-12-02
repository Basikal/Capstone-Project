from rest_framework import serializers
from .models import User, Karyawan, PeriodePenggajian, TransaksiPenggajian
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer


# 1. Penerjemah Data Akun (User)
class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'role']


# 2. Penerjemah Data Karyawan
class KaryawanSerializer(serializers.ModelSerializer):
    class Meta:
        model = Karyawan
        fields = '__all__'


# 3. Penerjemah Data Periode
class PeriodePenggajianSerializer(serializers.ModelSerializer):
    class Meta:
        model = PeriodePenggajian
        fields = '__all__'


# 4. Penerjemah Data Transaksi (Slip Gaji)
class TransaksiPenggajianSerializer(serializers.ModelSerializer):
    karyawan = KaryawanSerializer(read_only=True)
    periode_detail = PeriodePenggajianSerializer(source='periode', read_only=True)

    # Sesuaikan persis dengan nama properti di penggajian.tsx & riwayat-penggajian.tsx
    karyawan_nama = serializers.CharField(source='karyawan.nama_karyawan', read_only=True)
    nama_karyawan = serializers.CharField(source='karyawan.nama_karyawan', read_only=True)
    jabatan = serializers.CharField(source='karyawan.jabatan', read_only=True)
    tipe_gaji = serializers.SerializerMethodField()
    periode = serializers.CharField(source='periode.nama_periode', read_only=True)
    nama_periode = serializers.CharField(source='periode.nama_periode', read_only=True)

    # Hasil kalkulasi sesuai nama variabel di frontend
    total_lembur = serializers.DecimalField(source='total_upah_lembur', max_digits=12, decimal_places=2, read_only=True)
    gaji_neto = serializers.DecimalField(source='gaji_diterima', max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = TransaksiPenggajian
        fields = '__all__'

    def get_tipe_gaji(self, obj):
        return 'All In' if obj.karyawan.tipe_gaji == 'all_in' else 'Harian'
    
    def get_status(self, obj):
        return 'Diterbitkan' if obj.is_published else 'Draft'


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)
        user_role = getattr(self.user, 'role', 'karyawan')
        data['role'] = str(user_role).lower()
        data['username'] = self.user.username
        return data