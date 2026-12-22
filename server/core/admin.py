from django.contrib import admin
from .models import Consent, Ride, Sponsor, User


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ("email", "name", "city", "date_joined", "last_login")
    search_fields = ("email", "name", "city")
    fields = ("email", "name", "city", "ftp", "wheel_mm", "is_active", "date_joined", "last_login")
    readonly_fields = ("date_joined", "last_login")

    def has_add_permission(self, request):
        return False


@admin.register(Consent)
class ConsentAdmin(admin.ModelAdmin):
    list_display = ("user", "kind", "granted", "policy_version", "created_at")
    list_filter = ("kind", "granted")

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False


@admin.register(Ride)
class RideAdmin(admin.ModelAdmin):
    """Sin recorrido: la ruta de cada persona no se muestra a los administradores."""
    list_display = ("user", "started_at", "distance_m", "moving_s", "gap_s")
    date_hierarchy = "started_at"
    fields = readonly_fields = ("user", "started_at", "distance_m", "moving_s", "gap_s", "ascent_m")

    def get_queryset(self, request):
        return super().get_queryset(request).defer("points")

    def has_add_permission(self, request):
        return False


@admin.register(Sponsor)
class SponsorAdmin(admin.ModelAdmin):
    list_display = ("name", "active", "starts", "ends", "views", "clicks")
    readonly_fields = ("views", "clicks")
