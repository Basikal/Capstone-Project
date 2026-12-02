from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import User  # Sesuaikan dengan nama model User Anda

@admin.register(User)
class UserAdmin(BaseUserAdmin):
    # Menampilkan field role kustom di form admin
    fieldsets = BaseUserAdmin.fieldsets + (
        ('Informasi Role', {'fields': ('role',)}),
    )
    add_fieldsets = BaseUserAdmin.add_fieldsets + (
        ('Informasi Role', {'fields': ('role',)}),
    )