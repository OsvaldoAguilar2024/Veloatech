from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.core.validators import MaxValueValidator, MinValueValidator, RegexValidator
from django.db import models


class UserManager(BaseUserManager):
    def create_user(self, email, password=None, **extra):
        u = self.model(email=email.lower().strip(), **extra)
        u.set_password(password) if password else u.set_unusable_password()
        u.save()
        return u

    def create_superuser(self, email, password=None, **extra):
        return self.create_user(email, password, is_staff=True, is_superuser=True, **extra)


class User(AbstractUser):
    username = first_name = last_name = None
    email = models.EmailField("correo", unique=True)
    name = models.CharField("nombre", max_length=80)
    city = models.CharField("ciudad", max_length=80, blank=True)
    country = models.CharField("país", max_length=2, blank=True, default="")  # código de dos letras; ZZ = otro
    ftp = models.PositiveSmallIntegerField("FTP (W)", default=200, validators=[MinValueValidator(50), MaxValueValidator(500)])
    wheel_mm = models.PositiveSmallIntegerField("rueda (mm)", default=2105, validators=[MinValueValidator(1000), MaxValueValidator(2500)])
    weight_kg = models.PositiveSmallIntegerField("peso (kg)", null=True, blank=True, validators=[MinValueValidator(30), MaxValueValidator(250)])
    max_hr = models.PositiveSmallIntegerField("FC máxima (ppm)", null=True, blank=True, validators=[MinValueValidator(100), MaxValueValidator(230)])
    screens = models.JSONField("pantallas", default=list, blank=True)  # [{name, fields: [id]}]; vacío = las de fábrica
    bike = models.JSONField("componentes de la bici", default=list, blank=True)  # [{name, limit, used, since}]
    icon_since = models.DateTimeField("ícono en el celular desde", null=True, blank=True, editable=False)
    icon_seen = models.DateTimeField("última vez desde el ícono", null=True, blank=True, editable=False)
    icon_mail_at = models.DateTimeField("último recordatorio del ícono", null=True, blank=True, editable=False)
    icon_mails = models.PositiveSmallIntegerField("recordatorios del ícono", default=0, editable=False)
    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["name"]
    objects = UserManager()

    class Meta:
        verbose_name, verbose_name_plural = "ciclista", "ciclistas"

    def __str__(self):
        return self.email

    def allows(self, kind):
        c = self.consents.filter(kind=kind).order_by("-id").first()
        return bool(c and c.granted)


class LoginCode(models.Model):
    email = models.EmailField(db_index=True)
    ip = models.GenericIPAddressField(null=True)
    code_hash = models.CharField(max_length=64)
    attempts = models.PositiveSmallIntegerField(default=0)
    used = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)


class Consent(models.Model):
    """Historial de autorizaciones: nunca se edita, cada cambio agrega un registro."""
    KINDS = [("account", "Cuenta y rutas"), ("heart", "Pulso (dato de salud)"), ("ads", "Publicidad por correo"), ("group", "Ubicación en un grupo"), ("race", "Clasificación en un alto"), ("terms", "Términos de uso")]
    user = models.ForeignKey(User, models.CASCADE, related_name="consents")
    kind = models.CharField("tipo", max_length=10, choices=KINDS)
    granted = models.BooleanField("autoriza")
    policy_version = models.CharField("versión de la política", max_length=30)
    created_at = models.DateTimeField("fecha", auto_now_add=True)

    class Meta:
        verbose_name, verbose_name_plural = "autorización", "autorizaciones"


class Ride(models.Model):
    user = models.ForeignKey(User, models.CASCADE, related_name="rides")
    client_id = models.UUIDField()
    name = models.CharField("nombre", max_length=80)
    started_at = models.DateTimeField("inicio")
    moving_s = models.PositiveIntegerField("tiempo en movimiento (s)")
    gap_s = models.PositiveIntegerField("tiempo sin grabar (s)", default=0)
    distance_m = models.FloatField("distancia (m)")
    ascent_m = models.FloatField("ascenso (m)", default=0)
    summary = models.JSONField(default=dict)
    points = models.JSONField(default=list)  # [t_ms, lat, lon, ele, W, rpm, ppm, m/s]
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name, verbose_name_plural = "salida", "salidas"
        ordering = ["-started_at"]
        constraints = [models.UniqueConstraint(fields=["user", "client_id"], name="una_vez_por_salida")]


class Alto(models.Model):
    """Subida creada por un ciclista a partir de una salida suya. Solo la usa quien la creó, en sus grupos."""
    MAX = 20
    user = models.ForeignKey(User, models.CASCADE, related_name="altos")
    name = models.CharField("nombre", max_length=40)
    data = models.JSONField()  # {a, b, gain, pts: [[lat, lon]]}; a y b: salida y meta, en metros desde el primer punto
    created_at = models.DateTimeField(auto_now_add=True)


class Group(models.Model):
    """Rodada en grupo. Vence sola; al borrarse se van también las posiciones."""
    HOURS, MAX = 24, 30
    code = models.CharField(max_length=8, unique=True)
    name = models.CharField("nombre", max_length=40)
    owner = models.ForeignKey(User, models.CASCADE, related_name="+")
    alto = models.CharField(max_length=20, blank=True, default="")  # subida que se compite; vacío = no hay
    hill = models.JSONField(null=True, default=None)  # copia del alto creado por el organizador: así sirve aunque lo borre, y se va con el grupo
    blocked = models.JSONField(default=list)  # ids de quienes sacó el organizador
    expires_at = models.DateTimeField(db_index=True)


class Member(models.Model):
    """Cada ciclista está en un solo grupo. Solo existe su última posición: cada una reemplaza la anterior."""
    group = models.ForeignKey(Group, models.CASCADE, related_name="members")
    user = models.OneToOneField(User, models.CASCADE, related_name="member")
    state = models.CharField(max_length=4, default="wait")  # wait, on, hide, done
    lat = models.FloatField(null=True)
    lon = models.FloatField(null=True)
    seen_at = models.DateTimeField(null=True)
    # Clasificación del alto: solo si la persona quiso competir. Se borra con el grupo.
    race = models.BooleanField(default=False)
    top_at = models.BigIntegerField(null=True)  # hora de llegada a la cima, en ms
    top_s = models.FloatField(null=True)  # segundos de subida; nulo si no pasó por la salida


class Sponsor(models.Model):
    name = models.CharField("patrocinador", max_length=80)
    text = models.CharField("mensaje", max_length=140)
    url = models.CharField("enlace", max_length=300, validators=[RegexValidator(r"^(https?://\S+|tel:\+?\d{7,15})$", "Usa una dirección web (https://...) o un teléfono (tel:+57...)")],
                           help_text="Página web, o teléfono así: tel:+573001234567")
    active = models.BooleanField("activo", default=False)
    country = models.CharField("país", max_length=2, blank=True, default="CO", help_text="Código de dos letras: CO, AR, CU... Vacío = todos los países")
    starts = models.DateField("desde")
    ends = models.DateField("hasta")
    # El logo vive en la base: el disco del contenedor se borra en cada despliegue.
    logo = models.BinaryField(null=True, editable=False)
    logo_type = models.CharField(max_length=20, blank=True, editable=False)
    logo_rev = models.PositiveIntegerField(default=0, editable=False)
    on_signup = models.BooleanField("mostrar en el registro", default=True)
    on_app = models.BooleanField("mostrar en la app", default=True, help_text="Inicio, historial y resumen. Nunca mientras se rueda.")
    views = models.PositiveIntegerField("vistas", default=0, editable=False)
    clicks = models.PositiveIntegerField("clics", default=0, editable=False)

    class Meta:
        verbose_name, verbose_name_plural = "patrocinador", "patrocinadores"

    def __str__(self):
        return self.name
