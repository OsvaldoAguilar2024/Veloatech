"""Configuración. Todo lo que cambia entre ambientes llega por variables de entorno."""
import hashlib
import os
from pathlib import Path
from urllib.parse import urlsplit

import dj_database_url
from django.core.exceptions import ImproperlyConfigured
from django.utils.csp import CSP

BASE_DIR = Path(__file__).resolve().parent.parent
env = os.environ.get
csv = lambda name: [x.strip() for x in env(name, "").split(",") if x.strip()]

DEBUG = env("DEBUG", "0") == "1"
SECRET_KEY = env("SECRET_KEY") or ("solo-desarrollo" if DEBUG else "")
if not SECRET_KEY:
    # Sin una propia, se deriva de la conexión a la base, que lleva una contraseña aleatoria de Railway.
    # Si esa contraseña cambia, todos deben volver a entrar; nada más se pierde.
    if not env("DATABASE_URL"):
        raise ImproperlyConfigured("Falta SECRET_KEY o DATABASE_URL")
    SECRET_KEY = hashlib.sha256(b"django-secret:" + env("DATABASE_URL").encode()).hexdigest()

# Producto (cambiar el nombre aquí y en web/src/brand.ts)
APP_NAME = env("APP_NAME", "VelOAtech")
LEGAL_NAME = env("LEGAL_NAME", "OATech")
CONTACT_EMAIL = env("CONTACT_EMAIL", "[correo por definir]")
# La política aprobada se publica cuando estén los datos registrales, como pide su propia nota.
LEGAL_ENTITY = env("LEGAL_ENTITY", "")
LEGAL_ADDRESS = env("LEGAL_ADDRESS", "")
LEGAL_PHONE = env("LEGAL_PHONE", "")
POLICY_READY = bool(LEGAL_ENTITY and LEGAL_ADDRESS)
POLICY_VERSION = "1.3 (2026-12)" if POLICY_READY else "2026-12-mapa-borrador"
TERMS_VERSION = "1.0 (2026-12)"

_railway = env("RAILWAY_PUBLIC_DOMAIN")
ALLOWED_HOSTS = csv("ALLOWED_HOSTS") + ([_railway] if _railway else []) + ["healthcheck.railway.app"]
if DEBUG:
    ALLOWED_HOSTS += ["localhost", "127.0.0.1", "testserver"]
CSRF_TRUSTED_ORIGINS = ["https://" + h for h in ALLOWED_HOSTS if h not in ("localhost", "127.0.0.1")]

INSTALLED_APPS = [
    "django.contrib.admin", "django.contrib.auth", "django.contrib.contenttypes",
    "django.contrib.sessions", "django.contrib.messages", "django.contrib.staticfiles", "core",
]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.middleware.csp.ContentSecurityPolicyMiddleware",
    "core.middleware.permissions_policy",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]
ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
TEMPLATES = [{
    "BACKEND": "django.template.backends.django.DjangoTemplates", "APP_DIRS": True,
    "OPTIONS": {"context_processors": [
        "django.template.context_processors.request", "django.contrib.auth.context_processors.auth",
        "django.contrib.messages.context_processors.messages"]},
}]
DATABASES = {"default": dj_database_url.config(default=f"sqlite:///{BASE_DIR/'db.sqlite3'}", conn_max_age=60)}
if not DEBUG and "sqlite" in DATABASES["default"]["ENGINE"]:
    raise ImproperlyConfigured("Falta DATABASE_URL: en producción se usa Postgres")
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
AUTH_USER_MODEL = "core.User"

LANGUAGE_CODE = "es-co"
TIME_ZONE = "America/Bogota"
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
WEB_DIST = Path(env("WEB_DIST", str(BASE_DIR.parent / "web" / "dist")))
if WEB_DIST.exists():
    WHITENOISE_ROOT = WEB_DIST
    WHITENOISE_INDEX_FILE = True

SESSION_COOKIE_AGE = 60 * 60 * 24 * 180
SESSION_COOKIE_SAMESITE = CSRF_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = not DEBUG
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = not DEBUG
SECURE_REDIRECT_EXEMPT = [r"^healthz$"]
SECURE_HSTS_SECONDS = 0 if DEBUG else 60 * 60 * 24 * 30
# Mapa de calles. Vacío lo apaga. Para cambiar de proveedor basta con estas dos variables.
MAP_URL = env("MAP_URL", "https://tile.openstreetmap.org/{z}/{x}/{y}.png")
MAP_CREDIT = env("MAP_CREDIT", "© OpenStreetMap")
_map = urlsplit(MAP_URL)
MAP_ORIGIN = f"{_map.scheme}://{_map.netloc.replace('{s}', '*')}" if MAP_URL else ""
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"  # OpenStreetMap exige saber qué sitio pide el mapa
SECURE_CSP = {
    "default-src": [CSP.SELF], "img-src": [CSP.SELF, "data:"] + ([MAP_ORIGIN] if MAP_ORIGIN else []),
    "style-src": [CSP.SELF, CSP.UNSAFE_INLINE], "object-src": [CSP.NONE],
    "base-uri": [CSP.SELF], "frame-ancestors": [CSP.NONE],
}
DATA_UPLOAD_MAX_MEMORY_SIZE = 8 * 1024 * 1024

# Correo por API HTTPS (Resend). Sin clave: en desarrollo el código sale en la consola.
RESEND_API_KEY = env("RESEND_API_KEY", "")
EMAIL_FROM = env("EMAIL_FROM", "")
APP_URL = env("APP_URL", "https://app.velo.oatech.com.co/")
ADMIN_EMAILS = [e.lower() for e in csv("ADMIN_EMAILS")]

LOGGING = {"version": 1, "disable_existing_loggers": False,
           "handlers": {"console": {"class": "logging.StreamHandler"}},
           "root": {"handlers": ["console"], "level": "INFO"}}
if env("SENTRY_DSN"):
    import sentry_sdk
    sentry_sdk.init(dsn=env("SENTRY_DSN"), send_default_pii=False, max_request_body_size="never", include_local_variables=False)
