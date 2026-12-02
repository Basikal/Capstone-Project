import calendar
import io
from datetime import date
from decimal import Decimal
import pandas as pd

from django.db.models import Case, When, Value, IntegerField
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework import viewsets, status
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from reportlab.lib.pagesizes import A4, landscape
from reportlab.pdfgen import canvas
from reportlab.lib import colors

from .models import User, Karyawan, PeriodePenggajian, TransaksiPenggajian
from .serializers import KaryawanSerializer, PeriodePenggajianSerializer, TransaksiPenggajianSerializer


# ==========================================
# HELPER KONVERSI PERIODE BULAN & TAHUN
# ==========================================
BULAN_MAP = {
    'januari': 1, 'februari': 2, 'maret': 3, 'april': 4,
    'mei': 5, 'juni': 6, 'juli': 7, 'agustus': 8,
    'september': 9, 'oktober': 10, 'november': 11, 'desember': 12,
}


def _periode_to_ym(nama_periode: str):
    parts = str(nama_periode or '').strip().lower().split()
    if len(parts) >= 2 and parts[0] in BULAN_MAP and parts[1].isdigit():
        return (int(parts[1]), BULAN_MAP[parts[0]])
    return None


# ==========================================
# 1. VIEWSETS UTAMA (CRUD API)
# ==========================================
class KaryawanViewSet(viewsets.ModelViewSet):
    queryset = Karyawan.objects.all()
    serializer_class = KaryawanSerializer


class PeriodePenggajianViewSet(viewsets.ModelViewSet):
    queryset = PeriodePenggajian.objects.all()
    serializer_class = PeriodePenggajianSerializer


class TransaksiPenggajianViewSet(viewsets.ModelViewSet):
    queryset = TransaksiPenggajian.objects.select_related('karyawan', 'periode').all()
    serializer_class = TransaksiPenggajianSerializer


# ==========================================
# 2. UAT-3: IMPOR ABSENSI EXCEL / CSV & CLEAR DATA
# ==========================================
@api_view(['POST'])
@parser_classes([MultiPartParser, FormParser])
def upload_absensi(request):
    file_obj = request.FILES.get('file') or request.FILES.get('absensi') or next(iter(request.FILES.values()), None)
    periode_nama = request.data.get('periode', 'Oktober 2026')

    if not file_obj:
        return Response({'error': 'File absensi (.xlsx / .csv) tidak ditemukan.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        if file_obj.name.endswith('.csv'):
            df = pd.read_csv(file_obj)
        else:
            df = pd.read_excel(file_obj)

        df.columns = [str(col).strip().lower() for col in df.columns]

        # Deteksi kolom log harian PT (misal: '01', '02', ..., '31') dan lembur harian ('lbr_01', ...)
        day_cols = [c for c in df.columns if c.isdigit() and 1 <= int(c) <= 31]
        lbr_cols = [c for c in df.columns if c.startswith('lbr_')]
        is_daily_log = len(day_cols) > 0

        # Tentukan tanggal mulai & selesai otomatis sesuai periode bulan/tahun yang dipilih
        ym = _periode_to_ym(periode_nama)
        if ym:
            tahun, bulan = ym
            last_day = calendar.monthrange(tahun, bulan)[1]
            tgl_mulai = date(tahun, bulan, 1)
            tgl_selesai = date(tahun, bulan, last_day)
        else:
            tgl_mulai = date(2026, 10, 1)
            tgl_selesai = date(2026, 10, 31)

        periode_obj, _ = PeriodePenggajian.objects.get_or_create(
            nama_periode=periode_nama,
            defaults={
                'tanggal_mulai': tgl_mulai,
                'tanggal_selesai': tgl_selesai,
                'is_closed': False,
            }
        )

        berhasil = 0
        for _, row in df.iterrows():
            nama = str(row.get('nama karyawan', row.get('nama', ''))).strip()
            if not nama or nama.lower() == 'nan':
                continue

            jabatan = str(row.get('jabatan', 'Karyawan')).strip() if pd.notna(row.get('jabatan')) else 'Karyawan'
            tipe_raw = str(row.get('tipe gaji', row.get('upah / gaji (hari)', 'harian'))).strip().lower()
            is_all_in_file = 'all' in tipe_raw

            upah_file = Decimal(str(row.get('upah per hari', 0) or 0))
            upah_lembur_file = Decimal('0') if is_all_in_file else (upah_file / Decimal('8'))

            karyawan, _ = Karyawan.objects.get_or_create(
                nama_karyawan__iexact=nama,
                defaults={
                    'nama_karyawan': nama,
                    'jabatan': jabatan,
                    'tipe_gaji': 'all_in' if is_all_in_file else 'harian',
                    'upah_per_hari': upah_file,
                    'upah_lembur_per_jam': upah_lembur_file,
                }
            )

            # Hitung jumlah hari kerja & jam lembur
            if is_daily_log:
                jml_hari = Decimal('0')
                for col in day_cols:
                    val = str(row.get(col, '')).strip().lower()
                    if val == '.':
                        jml_hari += Decimal('1.0')
                    elif val in ('1/2', '0.5', '0,5'):
                        jml_hari += Decimal('0.5')

                jam_lembur = Decimal('0')
                for col in lbr_cols:
                    val = str(row.get(col, '')).strip().lower()
                    if val not in ('', 'nan', 'none', 'x', '-'):
                        try:
                            jam_lembur += Decimal(val.replace(',', '.'))
                        except Exception:
                            pass
            else:
                jml_hari = Decimal(str(row.get('jml hari', row.get('jumlah hari kerja', 0)) or 0))
                jam_lembur = Decimal(str(row.get('lembur (jam)', row.get('jam lembur', 0)) or 0))

            # Gunakan tarif dari file jika diisi, jika 0 ambil dari master database karyawan
            upah_harian = upah_file if upah_file > 0 else karyawan.upah_per_hari
            if karyawan.tipe_gaji == 'all_in':
                if upah_harian == 0:
                    upah_harian = Decimal('4500000')
                upah_lembur = Decimal('0')
            else:
                upah_lembur = (upah_harian / Decimal('8')) if upah_harian > 0 else karyawan.upah_lembur_per_jam

            bonus_file = row.get('bonus', None)
            kasbon_file = row.get('kasbon', None)
            bonus = Decimal(str(bonus_file or 0)) if pd.notna(bonus_file) else Decimal('0')
            kasbon = Decimal(str(kasbon_file or 0)) if pd.notna(kasbon_file) else Decimal('0')

            transaksi, created = TransaksiPenggajian.objects.get_or_create(
                karyawan=karyawan,
                periode=periode_obj,
                defaults={
                    'jumlah_hari_kerja': jml_hari,
                    'upah_per_hari': upah_harian,
                    'jumlah_jam_lembur': jam_lembur,
                    'upah_lembur_per_jam': upah_lembur,
                    'bonus': bonus,
                    'kasbon': kasbon,
                    'is_published': False,
                }
            )
            if not created:
                transaksi.jumlah_hari_kerja = jml_hari
                transaksi.upah_per_hari = upah_harian
                transaksi.jumlah_jam_lembur = jam_lembur
                transaksi.upah_lembur_per_jam = upah_lembur
                if pd.notna(bonus_file):
                    transaksi.bonus = bonus
                if pd.notna(kasbon_file):
                    transaksi.kasbon = kasbon
                transaksi.is_published = False
                transaksi.save()

            berhasil += 1

        return Response({
            'message': f'Berhasil mengimpor absensi dan menghitung gaji {berhasil} karyawan untuk periode {periode_nama}.'
        }, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({'error': f'Gagal memproses file: {str(e)}'}, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST', 'DELETE'])
def clear_transaksi(request):
    periode_nama = request.data.get('periode', '')
    qs = TransaksiPenggajian.objects.all()
    if periode_nama and periode_nama != 'Semua Periode':
        qs = qs.filter(periode__nama_periode=periode_nama)

    jumlah = qs.count()
    qs.delete()
    return Response({
        'message': f'Berhasil membersihkan {jumlah} data transaksi penggajian{f" periode {periode_nama}" if periode_nama else ""}.'
    }, status=status.HTTP_200_OK)


# ==========================================
# 3. UAT-4: GENERATE & CETAK SLIP GAJI PDF
# ==========================================
@api_view(['POST'])
def generate_slip_massal(request):
    periode_nama = request.data.get('periode', '')
    transaksi_qs = TransaksiPenggajian.objects.all()
    if periode_nama and periode_nama != 'Semua Periode':
        filtered = transaksi_qs.filter(periode__nama_periode=periode_nama)
        if filtered.exists():
            transaksi_qs = filtered

    jumlah = transaksi_qs.update(is_published=True)
    return Response({
        'message': f'Berhasil menerbitkan {jumlah} slip gaji digital!'
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
def download_slip_pdf(request, transaksi_id):
    transaksi = get_object_or_404(TransaksiPenggajian, id=transaksi_id)

    buffer = io.BytesIO()
    p = canvas.Canvas(buffer, pagesize=A4)
    width, height = A4

    p.setFont("Helvetica-Bold", 16)
    p.drawString(50, height - 60, "PT. FARAKA TRIWIRA BORNEO")
    p.setFont("Helvetica", 10)
    p.drawString(50, height - 78, "SLIP GAJI KARYAWAN DIGITAL")
    p.line(50, height - 90, width - 50, height - 90)

    y = height - 120
    p.setFont("Helvetica-Bold", 11)
    p.drawString(50, y, "Nama Karyawan")
    p.setFont("Helvetica", 11)
    p.drawString(180, y, f": {transaksi.karyawan.nama_karyawan}")

    y -= 20
    p.setFont("Helvetica-Bold", 11)
    p.drawString(50, y, "Jabatan")
    p.setFont("Helvetica", 11)
    p.drawString(180, y, f": {transaksi.karyawan.jabatan or '-'}")

    y -= 20
    p.setFont("Helvetica-Bold", 11)
    p.drawString(50, y, "Periode")
    p.setFont("Helvetica", 11)
    p.drawString(180, y, f": {transaksi.periode.nama_periode}")

    y -= 20
    p.setFont("Helvetica-Bold", 11)
    p.drawString(50, y, "Tipe Pengupahan")
    p.setFont("Helvetica", 11)
    p.drawString(180, y, f": {transaksi.karyawan.get_tipe_gaji_display()}")

    p.line(50, y - 15, width - 50, y - 15)

    y -= 45
    p.setFont("Helvetica-Bold", 12)
    p.drawString(50, y, "RINCIAN PENGHASILAN")

    y -= 25
    p.setFont("Helvetica", 11)
    p.drawString(50, y, f"1. Upah Kerja ({transaksi.jumlah_hari_kerja} Hari)")
    p.drawRightString(width - 50, y, f"Rp {transaksi.total_upah_harian:,.0f}".replace(',', '.'))

    y -= 22
    p.drawString(50, y, f"2. Upah Lembur ({transaksi.jumlah_jam_lembur} Jam)")
    p.drawRightString(width - 50, y, f"Rp {transaksi.total_upah_lembur:,.0f}".replace(',', '.'))

    y -= 22
    p.drawString(50, y, "3. Bonus / Tambahan")
    p.drawRightString(width - 50, y, f"Rp {transaksi.bonus:,.0f}".replace(',', '.'))

    y -= 22
    p.setFillColor(colors.red)
    p.drawString(50, y, "4. Potongan Kasbon")
    p.drawRightString(width - 50, y, f"- Rp {transaksi.kasbon:,.0f}".replace(',', '.'))
    p.setFillColor(colors.black)

    p.line(50, y - 15, width - 50, y - 15)

    y -= 40
    p.setFont("Helvetica-Bold", 13)
    p.drawString(50, y, "TOTAL GAJI DITERIMA (NETO)")
    p.drawRightString(width - 50, y, f"Rp {transaksi.gaji_diterima:,.0f}".replace(',', '.'))

    y -= 80
    p.setFont("Helvetica", 10)
    p.drawRightString(width - 50, y, "Diterbitkan secara digital oleh Sistem Penggajian PT FTB")

    p.showPage()
    p.save()

    buffer.seek(0)
    filename = f"Slip_Gaji_{transaksi.karyawan.nama_karyawan.replace(' ', '_')}.pdf"
    response = HttpResponse(buffer, content_type='application/pdf')
    response['Content-Disposition'] = f'attachment; filename="{filename}"'
    return response


# ==========================================
# 4. UAT-6: EKSPOR LAPORAN EXCEL & PDF (RENTANG BULAN)
# ==========================================
def _filter_transaksi_rentang(request):
    periode = request.query_params.get('periode', '')
    dari = request.query_params.get('dari', '')
    sampai = request.query_params.get('sampai', '')

    qs = TransaksiPenggajian.objects.select_related('karyawan', 'periode').all()

    ym_dari = _periode_to_ym(dari)
    ym_sampai = _periode_to_ym(sampai)

    if ym_dari or ym_sampai:
        if ym_dari and ym_sampai and ym_dari > ym_sampai:
            ym_dari, ym_sampai = ym_sampai, ym_dari

        hasil = []
        for item in qs:
            ym_item = _periode_to_ym(item.periode.nama_periode)
            if not ym_item:
                continue
            if ym_dari and ym_item < ym_dari:
                continue
            if ym_sampai and ym_item > ym_sampai:
                continue
            hasil.append(item)

        label = f"{dari or 'Awal'} s.d. {sampai or 'Akhir'}"
        return hasil, label

    if periode and periode != 'Semua Periode':
        qs = qs.filter(periode__nama_periode=periode)
    return list(qs), (periode or 'Semua Periode')


@api_view(['GET'])
def export_laporan_excel(request):
    qs, label_periode = _filter_transaksi_rentang(request)

    data_rows = []
    for idx, item in enumerate(qs, start=1):
        data_rows.append({
            'No': idx,
            'Nama Karyawan': item.karyawan.nama_karyawan,
            'Jabatan': item.karyawan.jabatan or '-',
            'Tipe Gaji': item.karyawan.get_tipe_gaji_display(),
            'Periode': item.periode.nama_periode,
            'Jml Hari': float(item.jumlah_hari_kerja),
            'Lembur (Jam)': float(item.jumlah_jam_lembur),
            'Total Upah Harian': float(item.total_upah_harian),
            'Total Upah Lembur': float(item.total_upah_lembur),
            'Bonus': float(item.bonus),
            'Kasbon / Potongan': float(item.kasbon),
            'Gaji Diterima (Neto)': float(item.gaji_diterima),
        })

    df = pd.DataFrame(data_rows)
    buffer = io.BytesIO()
    with pd.ExcelWriter(buffer, engine='openpyxl') as writer:
        df.to_excel(writer, index=False, sheet_name='Rekap Penggajian')

    buffer.seek(0)
    safe_label = label_periode.replace(' ', '_').replace('.', '')
    filename = f"Laporan_Penggajian_{safe_label}.xlsx"
    response = HttpResponse(
        buffer,
        content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    )
    response['Content-Disposition'] = f'attachment; filename="{filename}"'
    return response


@api_view(['GET'])
def export_laporan_pdf(request):
    qs, label_periode = _filter_transaksi_rentang(request)

    buffer = io.BytesIO()
    p = canvas.Canvas(buffer, pagesize=landscape(A4))
    width, height = landscape(A4)

    p.setFont("Helvetica-Bold", 15)
    p.drawString(40, height - 45, "PT. FARAKA TRIWIRA BORNEO")
    p.setFont("Helvetica", 11)
    p.drawString(40, height - 63, f"REKAPITULASI LAPORAN PENGGAJIAN - PERIODE: {label_periode.upper()}")
    p.line(40, height - 75, width - 40, height - 75)

    y = height - 100
    p.setFont("Helvetica-Bold", 9)
    p.drawString(40, y, "No")
    p.drawString(65, y, "Nama Karyawan")
    p.drawString(195, y, "Jabatan")
    p.drawString(290, y, "Periode")
    p.drawRightString(440, y, "Upah Kerja")
    p.drawRightString(530, y, "Lembur")
    p.drawRightString(610, y, "Bonus")
    p.drawRightString(700, y, "Kasbon")
    p.drawRightString(800, y, "Gaji Neto")
    p.line(40, y - 6, width - 40, y - 6)

    y -= 22
    p.setFont("Helvetica", 9)
    total_neto = 0

    for idx, item in enumerate(qs, start=1):
        if y < 60:
            p.showPage()
            y = height - 50
            p.setFont("Helvetica", 9)

        p.drawString(40, y, str(idx))
        p.drawString(65, y, item.karyawan.nama_karyawan[:22])
        p.drawString(195, y, (item.karyawan.jabatan or '-')[:16])
        p.drawString(290, y, item.periode.nama_periode[:16])
        p.drawRightString(440, y, f"{item.total_upah_harian:,.0f}".replace(',', '.'))
        p.drawRightString(530, y, f"{item.total_upah_lembur:,.0f}".replace(',', '.'))
        p.drawRightString(610, y, f"{item.bonus:,.0f}".replace(',', '.'))
        p.drawRightString(700, y, f"{item.kasbon:,.0f}".replace(',', '.'))
        p.drawRightString(800, y, f"{item.gaji_diterima:,.0f}".replace(',', '.'))

        total_neto += item.gaji_diterima
        y -= 18

    p.line(40, y + 6, width - 40, y + 6)
    y -= 12
    p.setFont("Helvetica-Bold", 10)
    p.drawString(40, y, "TOTAL PENGELUARAN GAJI BERSIH (NETO)")
    p.drawRightString(800, y, f"Rp {total_neto:,.0f}".replace(',', '.'))

    p.showPage()
    p.save()

    buffer.seek(0)
    safe_label = label_periode.replace(' ', '_').replace('.', '')
    filename = f"Rekap_Laporan_Gaji_{safe_label}.pdf"
    response = HttpResponse(buffer, content_type='application/pdf')
    response['Content-Disposition'] = f'attachment; filename="{filename}"'
    return response


# ==========================================
# 5. KELOLA USER & PROFIL KARYAWAN (SOFT DEACTIVATE)
# ==========================================
@api_view(['GET', 'POST'])
def kelola_users(request):
    if request.method == 'GET':
        users = User.objects.annotate(
            prioritas=Case(
                When(username='admin', then=Value(0)),
                When(is_superuser=True, then=Value(1)),
                default=Value(2),
                output_field=IntegerField(),
            )
        ).order_by('prioritas', 'id')

        data = []
        for u in users:
            try:
                profil = u.profil_karyawan
            except Exception:
                profil = None

            data.append({
                'id': u.id,
                'username': u.username,
                'role': getattr(u, 'role', 'karyawan'),
                'is_superuser': u.is_superuser,
                'is_active': u.is_active,
                'nama_karyawan': profil.nama_karyawan if profil else u.username,
                'jabatan': profil.jabatan if profil else ('Administrator' if u.is_superuser else '-'),
                'tipe_gaji': profil.tipe_gaji if profil else '-',
                'upah_per_hari': float(profil.upah_per_hari) if profil else 0,
            })
        return Response(data, status=status.HTTP_200_OK)

    # POST: Buat User Baru (+ Profil Karyawan jika role == 'karyawan')
    username = str(request.data.get('username', '')).strip()
    password = str(request.data.get('password', '')).strip()
    role = str(request.data.get('role', 'karyawan')).strip().lower()
    nama_karyawan = str(request.data.get('nama_karyawan', '')).strip()
    jabatan = str(request.data.get('jabatan', 'Karyawan')).strip()
    tipe_gaji = str(request.data.get('tipe_gaji', 'harian')).strip().lower()
    upah_per_hari = Decimal(str(request.data.get('upah_per_hari', 0) or 0))

    if not username or not password:
        return Response({'error': 'Username dan password wajib diisi.'}, status=status.HTTP_400_BAD_REQUEST)

    if User.objects.filter(username__iexact=username).exists():
        return Response({'error': f'Username "{username}" sudah digunakan.'}, status=status.HTTP_400_BAD_REQUEST)

    user_obj = User.objects.create_user(
        username=username,
        password=password,
        role='admin' if role == 'admin' else 'karyawan',
        is_staff=(role == 'admin'),
        is_active=True,
    )

    if role == 'karyawan':
        nama_final = nama_karyawan if nama_karyawan else username
        upah_lembur = Decimal('0') if tipe_gaji == 'all_in' else (upah_per_hari / Decimal('8'))
        karyawan_obj, created = Karyawan.objects.get_or_create(
            nama_karyawan__iexact=nama_final,
            defaults={
                'user': user_obj,
                'nama_karyawan': nama_final,
                'jabatan': jabatan or 'Karyawan',
                'tipe_gaji': 'all_in' if tipe_gaji == 'all_in' else 'harian',
                'upah_per_hari': upah_per_hari,
                'upah_lembur_per_jam': upah_lembur,
            }
        )
        if not created:
            karyawan_obj.user = user_obj
            if jabatan:
                karyawan_obj.jabatan = jabatan
            karyawan_obj.tipe_gaji = 'all_in' if tipe_gaji == 'all_in' else 'harian'
            if upah_per_hari > 0:
                karyawan_obj.upah_per_hari = upah_per_hari
                karyawan_obj.upah_lembur_per_jam = upah_lembur
            karyawan_obj.save()

    return Response({'message': f'Akun "{username}" berhasil dibuat!'}, status=status.HTTP_201_CREATED)


@api_view(['POST', 'PATCH'])
def toggle_status_user(request, user_id):
    user_obj = get_object_or_404(User, id=user_id)
    if user_obj.is_superuser or user_obj.username == 'admin':
        return Response({'error': 'Akun utama Admin tidak dapat dinonaktifkan.'}, status=status.HTTP_400_BAD_REQUEST)

    user_obj.is_active = not user_obj.is_active
    user_obj.save()
    status_teks = 'diaktifkan kembali' if user_obj.is_active else 'dinonaktifkan'
    return Response({
        'message': f'Akun "{user_obj.username}" berhasil {status_teks} (data historis tetap tersimpan).',
        'is_active': user_obj.is_active
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def profil_saya(request):
    user = request.user
    try:
        karyawan = user.profil_karyawan
    except Exception:
        karyawan = Karyawan.objects.filter(nama_karyawan__icontains=user.username).first()

    if not karyawan:
        return Response({
            'profil': {
                'nama': user.username.upper(),
                'jabatan': 'KARYAWAN',
                'nik': f'FTB-{user.id:03d}',
                'tipe_gaji': 'Gaji Harian',
            },
            'riwayat_slip': []
        }, status=status.HTTP_200_OK)

    slip_qs = TransaksiPenggajian.objects.filter(
        karyawan=karyawan,
        is_published=True
    ).select_related('periode').order_by('-id')

    riwayat = [
        {
            'id': s.id,
            'periode': s.periode.nama_periode,
            'penerimaan': float(s.gaji_diterima),
            'status': 'Diterbitkan',
        }
        for s in slip_qs
    ]

    return Response({
        'profil': {
            'nama': karyawan.nama_karyawan.upper(),
            'jabatan': (karyawan.jabatan or '-').upper(),
            'nik': f'FTB-{karyawan.id:03d}',
            'tipe_gaji': 'All In' if karyawan.tipe_gaji == 'all_in' else 'Gaji Harian',
        },
        'riwayat_slip': riwayat
    }, status=status.HTTP_200_OK)