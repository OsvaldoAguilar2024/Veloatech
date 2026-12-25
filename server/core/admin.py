from django import forms
from django.contrib import admin
from django.utils.html import format_html
from django.db.models import Count
from .models import Consent, Ride, Sponsor, User


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ("email", "name", "city", "country", "has_icon", "rides_n", "date_joined")
    list_filter = (("icon_since", admin.EmptyFieldListFilter),)
    search_fields = ("email", "name", "city")
    fields = ("email", "name", "city", "country", "ftp", "wheel_mm", "is_active", "icon_since", "icon_seen", "date_joined", "last_login")
    readonly_fields = ("icon_since", "icon_seen", "date_joined", "last_login")

    def get_queryset(self, request):
        return super().get_queryset(request).annotate(n=Count("rides"))

    @admin.display(description="ícono", boolean=True, ordering="icon_since")
    def has_icon(self, u):
        return u.icon_since is not None

    @admin.display(description="salidas", ordering="n")
    def rides_n(self, u):
        return u.n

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


def image_type(data):
    """Por contenido, no por extensión. Sin SVG, que puede llevar código."""
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"


class SponsorForm(forms.ModelForm):
    logo_file = forms.FileField(label="Logo", required=False, help_text="PNG, JPG o WebP de hasta 500 KB. Se ve sobre fondo blanco.")
    remove_logo = forms.BooleanField(label="Quitar el logo", required=False)

    class Meta:
        model = Sponsor
        fields = ("name", "text", "url", "country", "active", "starts", "ends", "on_signup", "on_app")

    def clean_logo_file(self):
        f = self.cleaned_data["logo_file"]
        if not f:
            return None
        if f.size > 500 * 1024:
            raise forms.ValidationError("El logo pesa más de 500 KB")
        data = f.read()
        kind = image_type(data)
        if not kind:
            raise forms.ValidationError("Usa una imagen PNG, JPG o WebP")
        return data, kind

    def save(self, commit=True):
        s, new = self.instance, self.cleaned_data.get("logo_file")
        if new:
            s.logo, s.logo_type = new
            s.logo_rev += 1
        elif self.cleaned_data.get("remove_logo"):
            s.logo, s.logo_type = None, ""
        return super().save(commit)


@admin.register(Sponsor)
class SponsorAdmin(admin.ModelAdmin):
    form = SponsorForm
    list_display = ("name", "country", "active", "starts", "ends", "on_signup", "on_app", "views", "clicks")
    readonly_fields = ("preview", "views", "clicks")
    fields = ("name", "text", "url", "country", "logo_file", "preview", "remove_logo", "active", "starts", "ends", "on_signup", "on_app", "views", "clicks")

    @admin.display(description="logo actual")
    def preview(self, s):
        return format_html('<img src="/api/sponsor/{}/logo?v={}" alt="" style="max-height:80px;background:#fff;padding:8px">', s.pk, s.logo_rev) if s.pk and s.logo else "Sin logo"
