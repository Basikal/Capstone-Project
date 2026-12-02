from decimal import Decimal
from django.db import models
from django.contrib.auth.models import AbstractUser

# 1. Tabel User (Hak Akses)
class User(AbstractUser):
    ROLE_CHOICES = (
        ('admin', 'Admin Penggajian'),
        ('karyawan', 'Karyawan'),
    )
    role = models.CharField(max_length=10, choices=ROLE_CHOICES, default='karyawan')

    def is_admin_role(self):
        return self.role == 'admin' or self.is_superuser

# 2. Tabel Data Karyawan
class Karyawan(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profil_karyawan', blank=True, null=True)
    nama_karyawan = models.CharField(max_length=100) 
    jabatan = models.CharField(max_length=100)
    
    # Tambahan: Tipe Gaji untuk mengakomodasi "All In"
    TIPE_GAJI_CHOICES = (
        ('harian', 'Gaji Harian'),
        ('all_in', 'Gaji All In'),
    )
    tipe_gaji = models.CharField(max_length=10, choices=TIPE_GAJI_CHOICES, default='harian')
    
    upah_per_hari = models.DecimalField(max_digits=12, decimal_places=2, default=0, help_text="Untuk All In, isikan nominal total All In")
    upah_lembur_per_jam = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    def __str__(self):
        return f"{self.nama_karyawan} ({self.jabatan})"

# 3. Tabel Periode Penggajian
class PeriodePenggajian(models.Model):
    nama_periode = models.CharField(max_length=100) # Cth: Agustus 2026
    tanggal_mulai = models.DateField()
    tanggal_selesai = models.DateField()
    is_closed = models.BooleanField(default=False)

    def __str__(self):
        return self.nama_periode

# 4. Tabel Transaksi & Hitung Gaji Karyawan (Sesuai Kolom Sheet MASTER)
class TransaksiPenggajian(models.Model):
    karyawan = models.ForeignKey(Karyawan, on_delete=models.CASCADE, related_name='transaksi_gaji')
    periode = models.ForeignKey(PeriodePenggajian, on_delete=models.CASCADE, related_name='transaksi_gaji')
    
    # PERUBAHAN PENTING: Hari kerja dijadikan desimal agar bisa input 28.5
    jumlah_hari_kerja = models.DecimalField(max_digits=5, decimal_places=2, default=0) 
    upah_per_hari = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    
    jumlah_jam_lembur = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    upah_lembur_per_jam = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    
    bonus = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    kasbon = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    
    # Field Hasil Kalkulasi (Sesuai Kolom Excel)
    total_upah_harian = models.DecimalField(max_digits=12, decimal_places=2, default=0, editable=False) # Excel: JML UPAH/GAJI
    total_upah_lembur = models.DecimalField(max_digits=12, decimal_places=2, default=0, editable=False) # Excel: JML UPAH/GAJI LEMBUR
    total_penerimaan = models.DecimalField(max_digits=12, decimal_places=2, default=0, editable=False)  # Excel: TOTAL GAJI
    gaji_diterima = models.DecimalField(max_digits=12, decimal_places=2, default=0, editable=False)     # Excel: SISA GAJI
    
    is_published = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        unique_together = ('karyawan', 'periode')

    def save(self, *args, **kwargs):
        if self.karyawan.tipe_gaji == 'all_in':
            self.total_upah_harian = self.upah_per_hari
            self.upah_lembur_per_jam = Decimal('0')
        else:
            self.total_upah_harian = self.jumlah_hari_kerja * self.upah_per_hari
            # Tarif lembur otomatis dihitung dari upah per hari dibagi 8 jam kerja (08.00 - 16.00)
            self.upah_lembur_per_jam = self.upah_per_hari / Decimal('8')

        self.total_upah_lembur = self.jumlah_jam_lembur * self.upah_lembur_per_jam
        self.total_penerimaan = self.total_upah_harian + self.total_upah_lembur + self.bonus
        self.gaji_diterima = self.total_penerimaan - self.kasbon
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.karyawan.nama_karyawan} - {self.periode.nama_periode}"