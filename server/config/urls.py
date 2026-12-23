from django.contrib import admin
from django.urls import path
from core import views as v

urlpatterns = [
    path("healthz", v.healthz),
    path("admin/", admin.site.urls),
    path("panel/", v.panel),
    path("privacidad/", v.privacy),
    path("api/auth/start", v.auth_start),
    path("api/auth/verify", v.auth_verify),
    path("api/auth/signup", v.auth_signup),
    path("api/auth/logout", v.auth_logout),
    path("api/me", v.me),
    path("api/me/consents", v.consents),
    path("api/me/export", v.export),
    path("api/me/icon", v.icon),
    path("api/rides", v.rides),
    path("api/rides/<uuid:client_id>", v.ride_detail),
    path("api/sponsor", v.sponsor),
    path("api/sponsor/<int:pk>/click", v.sponsor_click),
    path("api/sponsor/<int:pk>/logo", v.sponsor_logo),
    path("api/client-error", v.client_error),
]
