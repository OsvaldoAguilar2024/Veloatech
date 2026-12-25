import json
import math
import re
import secrets
import uuid
from datetime import datetime, timedelta, timezone as tz
from functools import wraps

from django.conf import settings
from django.contrib.admin.views.decorators import staff_member_required
from django.contrib.auth import login, logout
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
from django.db.models import Count, F, Q, Sum
from django.http import HttpResponse, JsonResponse
from django.shortcuts import redirect, render
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac
from django.views.decorators.csrf import ensure_csrf_cookie

import logging

from .mail import MailError, icon_mail, send_code, send_icon
from .countries import COUNTRIES
from .laws import LAWS
from .models import Alto, Consent, Group, LoginCode, Member, Ride, Sponsor, User

log = logging.getLogger(__name__)
CODE_MINUTES, MAX_ATTEMPTS, MAX_POINTS = 10, 5, 60_000


class Bad(Exception):
    def __init__(self, msg, status=400):
        self.msg, self.status = msg, status


def api(*methods, auth=True):
    def deco(fn):
        @wraps(fn)
        def inner(request, *a, **kw):
            if request.method not in methods:
                return JsonResponse({"error": "Método no permitido"}, status=405)
            if auth and not request.user.is_authenticated:
                return JsonResponse({"error": "Tu sesión terminó. Entra de nuevo."}, status=401)
            try:
                request.data = {}
                if request.method in ("POST", "PATCH") and request.body:
                    request.data = json.loads(request.body)
                    if not isinstance(request.data, dict):
                        raise Bad("Datos inválidos")
                out = fn(request, *a, **kw)
            except Bad as e:
                return JsonResponse({"error": e.msg}, status=e.status)
            except (ValueError, TypeError, OverflowError, KeyError):
                return JsonResponse({"error": "Datos inválidos"}, status=400)
            return out if isinstance(out, HttpResponse) else JsonResponse(out)
        return inner
    return deco


def client_ip(request):
    ip = request.headers.get("X-Real-IP") or request.META.get("REMOTE_ADDR")
    try:
        import ipaddress
        return str(ipaddress.ip_address(ip))
    except ValueError:
        return None


def text(data, key, limit, required=True):
    v = data.get(key)
    v = v.strip() if isinstance(v, str) else ""
    if "\x00" in v or len(v) > limit or (required and not v):
        raise Bad(f"Revisa el campo: {({'name': 'nombre', 'city': 'ciudad'}).get(key, key)}")
    return v


def country_code(d):
    v = str(d.get("country") or "").upper()
    if v not in COUNTRIES:
        raise Bad("Escoge tu país")
    return v


def user_json(u):
    return {"id": u.pk, "email": u.email, "name": u.name, "city": u.city, "country": u.country, "ftp": u.ftp, "wheel_mm": u.wheel_mm,
            "weight_kg": u.weight_kg, "max_hr": u.max_hr, "bike": u.bike, "screens": u.screens,
            "heart": u.allows("heart"), "ads": u.allows("ads"), "staff": u.is_staff,
            "policy_ok": u.consents.filter(kind="account", granted=True, policy_version=settings.POLICY_VERSION).exists() or not settings.POLICY_READY,
            "terms_ok": u.consents.filter(kind="terms", granted=True, policy_version=settings.TERMS_VERSION).exists(),
            "map_url": settings.MAP_URL, "map_credit": settings.MAP_CREDIT}


def clean_bike(v):
    """Hasta 12 componentes con su límite y uso en km."""
    if not isinstance(v, list) or len(v) > 12:
        raise Bad("Puedes llevar hasta 12 componentes")
    out = []
    for p in v:
        if not isinstance(p, dict):
            raise Bad("Datos inválidos")
        out.append({"name": text(p, "name", 30), "limit": num(p.get("limit"), 10, 50000), "used": num(p.get("used"), 0, 100000),
                    "since": num(p.get("since"), 1.5e12, 4.1e12)})
    return out


def clean_screens(v):
    """Hasta 10 pantallas, cada una con 1 a 10 datos sin repetir."""
    if not isinstance(v, list) or len(v) > 10:
        raise Bad("Puedes tener hasta 10 pantallas")
    out = []
    for s in v:
        fields = s.get("fields") if isinstance(s, dict) else None
        if (not isinstance(fields, list) or not 1 <= len(fields) <= 10
                or not all(isinstance(f, str) and re.fullmatch(r"[a-z0-9_]{1,20}", f) for f in fields) or len(set(fields)) != len(fields)):
            raise Bad("Cada pantalla lleva de 1 a 10 datos, sin repetir")
        out.append({"name": text(s, "name", 20), "fields": fields})
    return out


def code_hash(email, code):
    return salted_hmac("login-code", f"{email}:{code}").hexdigest()


def enter(request, user):
    if user.email in settings.ADMIN_EMAILS and not user.is_superuser:
        user.is_staff = user.is_superuser = True
        user.save(update_fields=["is_staff", "is_superuser"])
    login(request, user)
    return {"user": user_json(user)}


# ---------- Ingreso ----------
@api("POST", auth=False)
def auth_start(request):
    email = text(request.data, "email", 254).lower()
    try:
        validate_email(email)
    except ValidationError:
        raise Bad("Revisa el correo")
    now, ip = timezone.now(), client_ip(request)
    LoginCode.objects.filter(created_at__lt=now - timedelta(days=1)).delete()
    recent = LoginCode.objects.filter(created_at__gt=now - timedelta(hours=1))
    if (recent.filter(email=email).count() >= 5 or (ip and recent.filter(ip=ip).count() >= 30) or recent.count() >= 500):
        raise Bad("Pediste varios códigos. Espera un rato e intenta de nuevo.", 429)
    code = f"{secrets.randbelow(10**6):06d}"
    row = LoginCode.objects.create(email=email, ip=ip, code_hash=code_hash(email, code))
    try:
        send_code(email, code)
    except MailError:
        row.delete()
        raise Bad("No pudimos enviar el correo. Intenta en unos minutos.", 503)
    LoginCode.objects.filter(email=email, used=False).exclude(pk=row.pk).update(used=True)
    return {"ok": True}


@api("POST", auth=False)
def auth_verify(request):
    email, code = text(request.data, "email", 254).lower(), text(request.data, "code", 6)
    with transaction.atomic():
        row = (LoginCode.objects.select_for_update()
               .filter(email=email, used=False, created_at__gt=timezone.now() - timedelta(minutes=CODE_MINUTES))
               .order_by("-id").first())
        ok = False
        if row and row.attempts < MAX_ATTEMPTS:
            row.attempts += 1
            ok = constant_time_compare(row.code_hash, code_hash(email, code))
            row.used = ok
            row.save(update_fields=["attempts", "used"])
    if not ok:
        raise Bad("El código no es correcto o ya venció")
    user = User.objects.filter(email=email).first()
    if user and not user.is_active:
        raise Bad("Esta cuenta está desactivada", 403)
    if user:
        return enter(request, user)
    request.session["verified"] = {"email": email, "at": timezone.now().timestamp()}
    return {"needs_signup": True}


@api("POST", auth=False)
def auth_signup(request):
    v = request.session.get("verified")
    if not v or timezone.now().timestamp() - v["at"] > 1800:
        raise Bad("Vuelve a confirmar tu correo", 401)
    d = request.data
    name, city = text(d, "name", 80), text(d, "city", 80)
    if d.get("adult") is not True:
        raise Bad("El piloto es para mayores de 18 años")
    if d.get("account") is not True:
        raise Bad("Necesitamos tu autorización para crear la cuenta")
    if d.get("terms") is not True:
        raise Bad("Lee y acepta los términos de uso para crear la cuenta")
    country = country_code(d)
    try:
        with transaction.atomic():
            user = User.objects.create_user(v["email"], name=name, city=city, country=country)
            Consent.objects.create(user=user, kind="terms", granted=True, policy_version=settings.TERMS_VERSION)
            Consent.objects.bulk_create([
                Consent(user=user, kind=k, granted=d.get(k) is True, policy_version=settings.POLICY_VERSION)
                for k in ("account", "heart", "ads")])
    except IntegrityError:
        raise Bad("Ese correo ya tiene cuenta. Entra con un código nuevo.", 409)
    request.session.pop("verified", None)
    return enter(request, user)


@api("POST")
def auth_logout(request):
    logout(request)
    return {"ok": True}


# ---------- Cuenta ----------
@ensure_csrf_cookie
@api("GET", "PATCH", "DELETE", auth=False)
def me(request):
    u = request.user
    if not u.is_authenticated:
        if request.method == "GET":
            return {"user": None}
        raise Bad("Tu sesión terminó. Entra de nuevo.", 401)
    if request.method == "PATCH":
        d = request.data
        if "name" in d:
            u.name = text(d, "name", 80)
        if "city" in d:
            u.city = text(d, "city", 80)
        if "country" in d:
            u.country = country_code(d)
        for k in ("ftp", "wheel_mm"):
            if k in d:
                setattr(u, k, int(d[k]))
        if "weight_kg" in d:
            u.weight_kg = int(d["weight_kg"]) if d["weight_kg"] else None
        if "max_hr" in d and u.allows("heart"):  # sirve para las zonas de pulso: va con ese permiso
            u.max_hr = int(d["max_hr"]) if d["max_hr"] else None
        if "bike" in d:
            u.bike = clean_bike(d["bike"])
        if "screens" in d:
            u.screens = clean_screens(d["screens"])
        try:
            u.clean_fields(exclude=["password"])
        except ValidationError:
            raise Bad("Revisa el FTP (50 a 500), el peso (30 a 250 kg), la FC máxima (100 a 230) y la rueda (1000 a 2500 mm)")
        u.save()
    if request.method == "DELETE":
        LoginCode.objects.filter(email=u.email).delete()
        pk = u.pk
        m = my_member(u)
        if m:
            leave(m)  # que el grupo no se cierre para los demás
        logout(request)
        User.objects.filter(pk=pk).delete()
        return {"ok": True}
    return {"user": user_json(u)}


@api("POST")
def consents(request):
    kind, granted = request.data.get("kind"), request.data.get("granted") is True
    if kind == "account" and granted:  # acepta la versión vigente de la política
        Consent.objects.create(user=request.user, kind=kind, granted=True, policy_version=settings.POLICY_VERSION)
        return {"user": user_json(request.user)}
    if kind == "terms" and granted:
        Consent.objects.create(user=request.user, kind=kind, granted=True, policy_version=settings.TERMS_VERSION)
        return {"user": user_json(request.user)}
    if kind not in ("heart", "ads"):
        raise Bad("Esa autorización se retira borrando la cuenta")
    with transaction.atomic():
        Consent.objects.create(user=request.user, kind=kind, granted=granted, policy_version=settings.POLICY_VERSION)
        if kind == "heart" and not granted:  # retirar el permiso también borra el pulso guardado
            User.objects.filter(pk=request.user.pk).update(max_hr=None)
            request.user.max_hr = None
            for r in request.user.rides.iterator(chunk_size=20):
                strip_heart(r)
                r.save(update_fields=["points", "summary"])
    return {"user": user_json(request.user)}


@api("POST")
def icon(request):
    """La app se abrió desde el ícono de la pantalla de inicio, o el celular avisó que se acaba de agregar."""
    u = request.user
    u.icon_seen = timezone.now()
    u.icon_since = u.icon_since or u.icon_seen
    u.save(update_fields=["icon_since", "icon_seen"])
    return {"ok": True}


@api("GET")
def export(request):
    u = request.user
    m = Member.objects.filter(user=u, group__expires_at__gt=timezone.now()).select_related("group").first()
    return {"grupo": m and {"nombre": m.group.name, "estado": m.state, "lat": m.lat, "lon": m.lon, "hora": m.seen_at,
                            "alto": m.group.alto, "compite": m.race, "llegada_ms": m.top_at, "segundos": m.top_s},
            "cuenta": user_json(u), "icono": {"desde": u.icon_since, "ultima_vez": u.icon_seen},
            "autorizaciones": list(u.consents.values("kind", "granted", "policy_version", "created_at")),
            "altos": [alto_json(x) for x in u.altos.all()],
            "salidas": [ride_json(r, True) for r in u.rides.all()]}


# ---------- Salidas ----------
SUMMARY = {"avg_power": 3000, "np": 3000, "max_power": 5000, "kj": 100000, "avg_cad": 300, "avg_hr": 260, "max_speed": 60}


def strip_heart(r):
    r.points = [p[:6] + [None] + p[7:] for p in r.points]
    r.summary.pop("avg_hr", None)


def num(v, lo, hi, null=False):
    if v is None and null:
        return None
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) or not lo <= v <= hi:
        raise Bad("La salida tiene datos fuera de rango")
    return v


RANGES = [(0, 4102444800000, False), (-90, 90, True), (-180, 180, True), (-500, 9000, True), (0, 5000, True), (0, 300, True), (0, 260, True), (0, 60, True)]


def ride_json(r, full=False):
    d = {"client_id": str(r.client_id), "name": r.name, "started_at": int(r.started_at.timestamp() * 1000), "moving_s": r.moving_s,
         "gap_s": r.gap_s, "distance_m": r.distance_m, "ascent_m": r.ascent_m, "summary": r.summary}
    if full:
        d["points"] = r.points
    return d


@api("GET", "POST")
def rides(request):
    if request.method == "GET":
        return {"rides": [ride_json(r) for r in request.user.rides.defer("points")[:500]]}
    d = request.data
    pts = d["points"]
    if not isinstance(pts, list) or len(pts) > MAX_POINTS:
        raise Bad("La salida es demasiado larga", 413)
    for p in pts:
        if not isinstance(p, list) or len(p) != 8:
            raise Bad("Datos inválidos")
        for v, (lo, hi, null) in zip(p, RANGES):
            num(v, lo, hi, null)
    s, src = {}, d.get("summary") or {}
    if not isinstance(src, dict):
        raise Bad("Datos inválidos")
    for k, hi in SUMMARY.items():
        if src.get(k) is not None:
            s[k] = num(src[k], 0, hi)
    s["zones"] = [num(z, 0, 1e6) for z in (src.get("zones") or [])][:6]
    s["laps"] = [{"s": num(x["s"], 0, 1e6), "m": num(x["m"], 0, 1e7)} for x in (src.get("laps") or [])][:500]
    ride = Ride(user=request.user, client_id=uuid.UUID(str(d["client_id"])), name=text(d, "name", 80),
                started_at=datetime.fromtimestamp(num(d["started_at"], 1.5e12, 4.1e12) / 1000, tz.utc),
                moving_s=int(num(d["moving_s"], 0, 1e6)), gap_s=int(num(d.get("gap_s", 0), 0, 1e6)),
                distance_m=num(d["distance_m"], 0, 1e7), ascent_m=num(d["ascent_m"], 0, 1e5), summary=s, points=pts)
    if not request.user.allows("heart"):
        strip_heart(ride)
    # Idempotente: si el celular reintenta, no se duplica.
    _, created = Ride.objects.get_or_create(user=ride.user, client_id=ride.client_id, defaults={
        f: getattr(ride, f) for f in ("name", "started_at", "moving_s", "gap_s", "distance_m", "ascent_m", "summary", "points")})
    return JsonResponse({"ok": True}, status=201 if created else 200)


@api("GET", "PATCH", "DELETE")
def ride_detail(request, client_id):
    r = request.user.rides.filter(client_id=client_id).first()
    if request.method == "DELETE":
        if r:
            r.delete()
        return {"ok": True}
    if not r:
        raise Bad("No encontramos esa salida", 404)
    if request.method == "PATCH":
        r.name = text(request.data, "name", 80)
        r.save(update_fields=["name"])
        return {"ride": ride_json(r)}
    return {"ride": ride_json(r, True)}


# ---------- Rodar en grupo ----------
ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"  # sin 0, O, 1, I, L
STALE = timedelta(hours=2)


def short_name(u):
    """Al grupo solo le llega el nombre y la inicial del apellido."""
    p = u.name.split() or ["Ciclista"]
    return (p[0] + (f" {p[1][0].upper()}." if len(p) > 1 else ""))[:24]


def my_member(u):
    now = timezone.now()
    Group.objects.filter(expires_at__lte=now).delete()
    Member.objects.filter(seen_at__lt=now - STALE).update(state="wait", lat=None, lon=None, seen_at=None)
    return Member.objects.select_related("group").filter(user=u).first()


def group_json(m):
    if not m:
        return {"group": None}
    g, now = m.group, timezone.now()
    return {"group": {"code": g.code, "name": g.name, "alto": g.alto, "hill": g.hill and {"name": g.hill["name"]}, "mine": g.owner_id == m.user_id, "expires": int(g.expires_at.timestamp() * 1000), "members": [
        {"id": x.pk, "name": short_name(x.user), "me": x.pk == m.pk, "owner": x.user_id == g.owner_id, "state": x.state, "lat": x.lat, "lon": x.lon, "race": x.race, "at": x.top_at, "s": x.top_s,
         "ago": int((now - x.seen_at).total_seconds()) if x.seen_at else None} for x in g.members.select_related("user").order_by("id")]}}


def leave(m):
    """Si se va el organizador, sigue el que lleva más tiempo. Sin nadie, el grupo se borra."""
    g = m.group
    m.delete()
    first = g.members.order_by("id").first()
    if not first:
        g.delete()
    elif g.owner_id == m.user_id:
        g.owner_id = first.user_id
        g.save(update_fields=["owner"])


def enter_group(u, g):
    old = Member.objects.select_related("group").filter(user=u).first()
    if old:
        leave(old)
    Consent.objects.create(user=u, kind="group", granted=True, policy_version=settings.POLICY_VERSION)
    return Member.objects.create(group=g, user=u)


def find_group(u, code):
    g = Group.objects.filter(code=str(code).strip().upper()[:8], expires_at__gt=timezone.now()).first()
    if not g or u.pk in g.blocked:
        raise Bad("Ese grupo no existe o ya venció. Pide un enlace nuevo.", 404)
    return g


ALTOS = {"arepas", "patios"}  # el trazado de cada uno está en web/src/altos.ts
NO_TOP = {"top_at": None, "top_s": None}


def alto_json(x):
    return {"id": f"u{x.pk}", "name": x.name, **x.data}


def pick_alto(u, d):
    """Uno de los de la aplicación, o uno creado por quien organiza. Devuelve el id y la copia que viaja con el grupo."""
    v = str(d.get("alto") or "")
    if not v or v in ALTOS:
        return v, None
    x = u.altos.filter(pk=int(v[1:])).first() if re.fullmatch(r"u\d{1,9}", v) else None
    if not x:
        raise Bad("Ese alto no está disponible")
    return v, alto_json(x)


def meters(p):
    r, d = math.pi / 180, 0
    for (a, b), (c, e) in zip(p, p[1:]):
        d += math.hypot((c - a) * 110574, (e - b) * 111320 * math.cos(a * r))
    return d


@api("GET", "POST")
def altos(request):
    u = request.user
    if request.method == "GET":
        return {"altos": [alto_json(x) for x in u.altos.order_by("name")]}
    d = request.data
    name, pts = text(d, "name", 40), d.get("pts")
    if not isinstance(pts, list) or not 5 <= len(pts) <= 1200 or not all(isinstance(p, list) and len(p) == 2 for p in pts):
        raise Bad("Datos inválidos")
    pts = [[round(num(la, -90, 90), 6), round(num(lo, -180, 180), 6)] for la, lo in pts]
    a, b, gain = num(d.get("a"), 0, 5000), num(d.get("b"), 0, 60000), num(d.get("gain"), 0, 5000)
    # Solo subidas: competir bajando es peligroso.
    if not 500 <= b - a <= 40000 or b > meters(pts) * 1.02 or gain < 20 or gain / (b - a) < .02:
        raise Bad("Debe ser una subida de al menos 500 m de largo y 2 % de pendiente")
    with transaction.atomic():
        User.objects.select_for_update().get(pk=u.pk)
        if u.altos.count() >= Alto.MAX:
            raise Bad(f"Ya tienes {Alto.MAX} altos. Borra uno para crear otro.")
        x = Alto.objects.create(user=u, name=name, data={"a": round(a), "b": round(b), "gain": round(gain), "pts": pts})
    return {"alto": alto_json(x)}


@api("DELETE")
def alto_detail(request, pk):
    request.user.altos.filter(pk=pk).delete()
    return {"ok": True}


def set_race(m, on):
    """Competir es aparte de compartir la ubicación: queda en el historial de autorizaciones y al retirarse se borra el tiempo."""
    if m.race == on:
        return
    m.race = on
    Consent.objects.create(user_id=m.user_id, kind="race", granted=on, policy_version=settings.POLICY_VERSION)
    Member.objects.filter(pk=m.pk).update(race=on, **({} if on else NO_TOP))


def must_accept(d):
    if d.get("accept") is not True:
        raise Bad("Necesitamos tu autorización para compartir tu ubicación con el grupo")


@api("GET", "POST", "DELETE")
def group(request):
    u, m = request.user, my_member(request.user)
    if request.method == "DELETE":
        if m:
            with transaction.atomic():
                m.group.delete() if request.GET.get("all") and m.group.owner_id == u.pk else leave(m)
        return {"group": None}
    if request.method == "POST":
        name = text(request.data, "name", 40)
        must_accept(request.data)
        alto, hill = pick_alto(u, request.data)
        with transaction.atomic():
            g = Group.objects.create(alto=alto, hill=hill, code="".join(secrets.choice(ALPHABET) for _ in range(8)), name=name, owner=u,
                                     expires_at=timezone.now() + timedelta(hours=Group.HOURS))
            m = enter_group(u, g)
            set_race(m, bool(alto) and request.data.get("race") is True)
    return group_json(m)


@api("GET")
def group_hill(request):
    """El trazado del alto creado por el organizador. Aparte, para no mandarlo con cada posición."""
    m = my_member(request.user)
    return {"hill": m.group.hill if m else None}


@api("GET")
def group_info(request, code):
    """Lo que ve quien recibe el enlace antes de decidir si se une. Sin nombres de los demás ni posiciones."""
    g = find_group(request.user, code)
    return {"name": g.name, "by": short_name(g.owner), "alto": g.alto, "hill": g.hill and g.hill["name"], "n": g.members.count(), "joined": g.members.filter(user=request.user).exists()}


@api("POST")
def group_join(request):
    must_accept(request.data)
    my_member(request.user)
    with transaction.atomic():
        g = Group.objects.select_for_update().get(pk=find_group(request.user, request.data.get("code")).pk)
        m = g.members.filter(user=request.user).first()
        if not m:
            if g.members.count() >= Group.MAX:
                raise Bad(f"El grupo ya tiene {Group.MAX} ciclistas")
            m = enter_group(request.user, g)
            set_race(m, bool(g.alto) and request.data.get("race") is True)
    return group_json(m)


@api("POST")
def group_pos(request):
    """Reemplaza la última posición propia, o la borra con off, y devuelve cómo va el grupo."""
    m, d = my_member(request.user), request.data
    if m:
        off = d.get("off")
        if off is not None and off not in ("hide", "done"):
            raise Bad("Datos inválidos")
        new = {"state": off, "lat": None, "lon": None, "seen_at": None} if off else {
            "state": "on", "lat": num(d["lat"], -90, 90), "lon": num(d["lon"], -180, 180), "seen_at": timezone.now()}
        Member.objects.filter(pk=m.pk).update(**new)
    return group_json(m)


@api("POST")
def group_alto(request):
    """Quien organiza escoge el alto. Al cambiarlo se borran los tiempos y cada quien vuelve a decidir si compite."""
    m, (alto, hill) = my_member(request.user), pick_alto(request.user, request.data)
    if not m or m.group.owner_id != request.user.pk:
        raise Bad("Solo quien organiza puede escoger el alto", 403)
    if m.group.alto != alto:
        with transaction.atomic():
            for x in m.group.members.filter(race=True):
                set_race(x, False)
            m.group.alto, m.group.hill = alto, hill
            m.group.save(update_fields=["alto", "hill"])
            m.race = False
            set_race(m, bool(alto) and request.data.get("race") is True)
    return group_json(m)


@api("POST")
def group_race(request):
    m = my_member(request.user)
    if m and m.group.alto:
        set_race(m, request.data.get("on") is True)
    return group_json(m)


@api("POST")
def group_top(request):
    """Llegada a la cima, medida por el celular de cada quien. Puede llegar tarde si no había señal. Vale la primera."""
    m, d = my_member(request.user), request.data
    now = int(timezone.now().timestamp() * 1000)
    at, secs = num(d.get("at"), now - Group.HOURS * 3600_000, now + 120_000), num(d.get("s"), 60, 6 * 3600, True)
    if m and m.race and m.group.code == d.get("code") and m.group.alto == d.get("alto"):
        Member.objects.filter(pk=m.pk, race=True, top_at=None).update(top_at=int(at), top_s=secs)
    return group_json(m)


@api("POST")
def group_kick(request):
    m = my_member(request.user)
    if not m or m.group.owner_id != request.user.pk:
        raise Bad("Solo quien organiza puede sacar a alguien", 403)
    x = m.group.members.filter(pk=int(request.data["id"])).exclude(pk=m.pk).first()
    if x:
        m.group.blocked = m.group.blocked + [x.user_id]
        m.group.save(update_fields=["blocked"])
        x.delete()
    return group_json(m)


# ---------- Patrocinadores ----------
def live_sponsors():
    today = timezone.localdate()
    return Sponsor.objects.filter(active=True, starts__lte=today, ends__gte=today)


@api("GET", auth=False)
def sponsor(request):
    """En el registro lo ve cualquiera; las vistas solo se cuentan a ciclistas con sesión."""
    signup = request.GET.get("place") == "signup"
    if not signup and not request.user.is_authenticated:
        raise Bad("Tu sesión terminó. Entra de nuevo.", 401)
    cc = request.GET.get("cc", "CO").upper()[:2]  # lo dice el celular y no se guarda; las versiones viejas no lo mandan
    s = live_sponsors().filter(country__in=["", cc]).filter(**({"on_signup": True} if signup else {"on_app": True})).defer("logo").order_by("views").first()
    if not s:
        return {"sponsor": None}
    if not signup:
        Sponsor.objects.filter(pk=s.pk).update(views=F("views") + 1)
    return {"sponsor": {"id": s.pk, "name": s.name, "text": s.text, "url": s.url,
                        "logo": f"/api/sponsor/{s.pk}/logo?v={s.logo_rev}" if s.logo_type else None}}


def sponsor_logo(request, pk):
    q = Sponsor.objects.filter(pk=pk) if request.user.is_staff else live_sponsors().filter(pk=pk)
    s = q.first()
    if not s or not s.logo:
        return HttpResponse(status=404)
    return HttpResponse(bytes(s.logo), content_type=s.logo_type, headers={"Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff"})


@api("POST")
def sponsor_click(request, pk):
    live_sponsors().filter(pk=pk).update(clicks=F("clicks") + 1)
    return {"ok": True}


# ---------- Operación ----------
@api("POST")
def client_error(request):
    log.error("Error en el celular: %s", str(request.data.get("message", ""))[:500].replace("\n", " | "))
    return {"ok": True}


def healthz(request):
    User.objects.exists()
    return HttpResponse("ok")


def privacy(request):
    return render(request, "privacy_v1.html" if settings.POLICY_READY else "privacy.html", {"s": settings, "laws": LAWS})


def missing_icon():
    """A quién le falta el ícono y se le puede escribir: máximo dos veces, con una semana entre las dos."""
    return User.objects.filter(is_active=True, icon_since=None, icon_mails__lt=2).exclude(icon_mail_at__gt=timezone.now() - timedelta(days=6, hours=12))


def terms(request):
    return render(request, "terms.html", {"s": settings})


@staff_member_required
def panel_icon(request):
    if request.method != "POST":
        return redirect("/panel/")
    test = "prueba" in request.POST
    try:
        if test:
            send_icon([(request.user.email, request.user.name)])
            return redirect("/panel/?m=prueba")
        with transaction.atomic():  # Se anota junto con el envío: dos toques seguidos no mandan dos correos.
            people = list(missing_icon().select_for_update())
            if people:
                User.objects.filter(pk__in=[u.pk for u in people]).update(icon_mail_at=timezone.now(), icon_mails=F("icon_mails") + 1)
                send_icon([(u.email, u.name) for u in people])
        return redirect(f"/panel/?m={len(people)}")
    except MailError:
        return redirect("/panel/?m=error")


@staff_member_required
def panel(request):
    m = request.GET.get("m", "")
    said = {"": "", "prueba": f"Te mandamos la prueba a {request.user.email}.", "error": "No salieron los correos. Intenta de nuevo en unos minutos.",
            "0": "No había nadie a quien escribirle.", "1": "Listo: salió 1 correo."}.get(m, f"Listo: salieron {m} correos." if m.isdigit() else "")
    where = [(COUNTRIES.get(x["country"], "Sin dato"), x["n"]) for x in User.objects.values("country").annotate(n=Count("id")).order_by("-n")]
    pend = list(missing_icon())
    subject, body, _ = icon_mail(pend[0].name if pend else request.user.name)
    now = timezone.now()
    old = User.objects.filter(date_joined__lte=now - timedelta(days=14))
    # Repite: salió en la segunda semana después de registrarse
    back = old.filter(rides__started_at__gte=F("date_joined") + timedelta(days=7), rides__started_at__lt=F("date_joined") + timedelta(days=14)).distinct().count()
    r = Ride.objects.aggregate(n=Count("id"), ok=Count("id", filter=Q(gap_s__lt=60)), km=Sum("distance_m"))
    pct = lambda a, b: f"{100*a/b:.0f}%" if b else "Sin datos aún"
    people = User.objects.annotate(n=Count("rides")).order_by("-date_joined")
    return render(request, "panel.html", {"s": settings, "said": said, "where": where, "pend": pend, "subject": subject, "body": body, "people": people[:200], "rows": [
        ("Ciclistas registrados", User.objects.count()),
        ("Con el ícono en el celular", User.objects.filter(icon_since__isnull=False).count()),
        ("Activos en los últimos 7 días", User.objects.filter(rides__started_at__gte=now - timedelta(days=7)).distinct().count()),
        ("Salidas guardadas", r["n"]),
        ("Kilómetros", f"{(r['km'] or 0)/1000:.0f}"),
        ("Repiten en la segunda semana (meta 60%)", pct(back, old.count())),
        ("Salidas guardadas con menos de 1 min perdido (meta 95%)", pct(r["ok"], r["n"])),
    ]})
