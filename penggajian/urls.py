from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from .serializers import CustomTokenObtainPairSerializer
from .views import (
    KaryawanViewSet,
    PeriodePenggajianViewSet,
    TransaksiPenggajianViewSet,
    upload_absensi,
    clear_transaksi,
    generate_slip_massal,
    download_slip_pdf,
    export_laporan_excel,
    export_laporan_pdf,
    kelola_users,
    toggle_status_user,
    profil_saya,
)

class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer

router = DefaultRouter()
router.register(r'karyawan', KaryawanViewSet, basename='karyawan')
router.register(r'periode', PeriodePenggajianViewSet, basename='periode')
router.register(r'transaksi', TransaksiPenggajianViewSet, basename='transaksi')
router.register(r'penggajian', TransaksiPenggajianViewSet, basename='penggajian')

urlpatterns = [
    path('token/', CustomTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('karyawan/me/', profil_saya, name='profil-saya'),
    path('penggajian/upload-absensi/', upload_absensi, name='upload-absensi'),
    path('penggajian/clear-transaksi/', clear_transaksi, name='clear-transaksi'),
    path('penggajian/generate-slip/', generate_slip_massal, name='generate-slip'),
    path('penggajian/slip-list/', TransaksiPenggajianViewSet.as_view({'get': 'list'}), name='slip-list'),
    path('penggajian/riwayat/', TransaksiPenggajianViewSet.as_view({'get': 'list'}), name='riwayat-penggajian'),
    path('penggajian/slip/<int:transaksi_id>/pdf/', download_slip_pdf, name='download-slip-pdf'),
    path('penggajian/export-laporan-excel/', export_laporan_excel, name='export-laporan-excel'),
    path('penggajian/export-laporan-pdf/', export_laporan_pdf, name='export-laporan-pdf'),
    path('users/', kelola_users, name='kelola-users'),
    path('users/<int:user_id>/toggle-status/', toggle_status_user, name='toggle-status-user'),
    path('', include(router.urls)),
]