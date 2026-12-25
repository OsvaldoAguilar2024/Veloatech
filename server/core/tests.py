import json
import re
import uuid
from datetime import timedelta
from unittest.mock import patch
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from django.utils import timezone
from .mail import MailError, icon_mail
from .models import Consent, Group, LoginCode, Member, Ride, Sponsor, User


@override_settings(DEBUG=True, SECURE_SSL_REDIRECT=False, RESEND_API_KEY="", ADMIN_EMAILS=["jefe@x.co"])
class Api(TestCase):
    def setUp(self):
        Sponsor.objects.all().delete()  # el que carga la migración

    def post(self, url, data, method="post", c=None):
        return getattr(c or self.client, method)("/api/" + url, json.dumps(data), content_type="application/json")

    def code(self, email):
        with self.assertLogs("core.mail", "WARNING") as m:
            self.assertEqual(self.post("auth/start", {"email": email}).status_code, 200)
        return re.search(r"(\d{6})$", m.output[0])[1]

    def signup(self, email="ana@x.co", **kw):
        r = self.post("auth/verify", {"email": email, "code": self.code(email)})
        self.assertTrue(r.json()["needs_signup"])
        return self.post("auth/signup", {"name": "Ana", "city": "Bogotá", "country": "CO", "terms": True, "adult": True, "account": True, **kw})

    def ride(self, **kw):
        return {"client_id": str(uuid.uuid4()), "name": "Salida", "started_at": 1766400000000, "moving_s": 100, "gap_s": 0, "distance_m": 900.5,
                "ascent_m": 3, "summary": {"avg_hr": 140, "avg_power": 200}, "points": [[1766400000000, 4.6, -74.0, 2600, 200, 90, 140, 9.0]], **kw}

    def test_signup_and_return(self):
        self.assertEqual(self.signup().status_code, 200)
        self.assertEqual(Consent.objects.count(), 4)
        self.post("auth/logout", {})
        r = self.post("auth/verify", {"email": "ana@x.co", "code": self.code("ANA@x.co")})
        self.assertEqual(r.json()["user"]["name"], "Ana")

    def test_requires_adult_consent_and_verified_mail(self):
        self.assertEqual(self.post("auth/signup", {"name": "A", "city": "B", "adult": True, "account": True}).status_code, 401)
        self.assertEqual(self.signup(adult=False).status_code, 400)
        self.assertEqual(self.signup("b@x.co", account=False).status_code, 400)
        self.assertEqual(User.objects.count(), 0)

    def test_code_limits(self):
        good = self.code("a@x.co")
        bad = "000000" if good != "000000" else "111111"
        for _ in range(5):
            self.assertEqual(self.post("auth/verify", {"email": "a@x.co", "code": bad}).status_code, 400)
        self.assertEqual(self.post("auth/verify", {"email": "a@x.co", "code": good}).status_code, 400)
        good = self.code("a@x.co")
        LoginCode.objects.update(created_at=timezone.now() - timedelta(minutes=11))
        self.assertEqual(self.post("auth/verify", {"email": "a@x.co", "code": good}).status_code, 400)
        for _ in range(3):
            self.code("a@x.co")
        self.assertEqual(self.post("auth/start", {"email": "a@x.co"}).status_code, 429)

    @override_settings(DEBUG=False)
    def test_no_mail_key_in_production(self):
        self.assertEqual(self.post("auth/start", {"email": "a@x.co"}).status_code, 503)

    def test_ride_idempotent_private_and_heart(self):
        self.signup()
        d = self.ride()
        self.assertEqual(self.post("rides", d).status_code, 201)
        self.assertEqual(self.post("rides", d).status_code, 200)
        r = Ride.objects.get()
        self.assertIsNone(r.points[0][6])
        self.assertNotIn("avg_hr", r.summary)
        other = self.client_class()
        other.force_login(User.objects.create_user("b@x.co", name="B"))
        self.assertEqual(other.get(f"/api/rides/{d['client_id']}").status_code, 404)
        other.delete(f"/api/rides/{d['client_id']}")
        self.assertEqual(Ride.objects.count(), 1)

    def test_revoking_heart_erases_it(self):
        self.signup(heart=True)
        self.post("rides", self.ride())
        self.assertEqual(Ride.objects.get().points[0][6], 140)
        self.post("me/consents", {"kind": "heart", "granted": False})
        self.assertIsNone(Ride.objects.get().points[0][6])

    def test_bad_rides(self):
        self.signup()
        for bad in ({"points": [[1, 2]]}, {"points": [[1766400000000, 999, 0, 0, 0, 0, 0, 0]]}, {"distance_m": "x"}, {"client_id": "no"}, {"client_id": 5}, {"summary": [1]}, {"summary": {"laps": [3]}}):
            self.assertEqual(self.post("rides", self.ride(**bad)).status_code, 400, bad)

    def test_auth_required_profile_and_delete(self):
        for u in ("rides", "sponsor", "me/export"):
            self.assertEqual(self.client.get("/api/" + u).status_code, 401)
        self.signup()
        self.assertEqual(self.post("me", {"ftp": 9999}, "patch").status_code, 400)
        self.assertEqual(self.post("me", {"ftp": 250}, "patch").json()["user"]["ftp"], 250)
        self.post("rides", self.ride())
        self.assertEqual(len(self.client.get("/api/me/export").json()["salidas"]), 1)
        self.client.delete("/api/me")
        self.assertEqual((User.objects.count(), Ride.objects.count(), Consent.objects.count()), (0, 0, 0))

    def test_screens(self):
        self.signup()
        good = [{"name": "Subida", "fields": ["cad", "p3"]}, {"name": "Una", "fields": ["speed"]}]
        self.assertEqual(self.post("me", {"screens": good}, "patch").json()["user"]["screens"], good)
        for bad in ("x", [{"name": "A", "fields": []}], [{"name": "A", "fields": ["f%d" % i for i in range(11)]}], [{"name": "A", "fields": ["cad", "cad"]}],
                    [{"name": "", "fields": ["cad"]}], [{"name": "A", "fields": ["<b>"]}], [{"name": "A", "fields": [1]}], [3], good * 6):
            self.assertEqual(self.post("me", {"screens": bad}, "patch").status_code, 400, bad)
        self.assertEqual(User.objects.get().screens, good)
        self.assertEqual(self.post("me", {"weight_kg": 70}, "patch").json()["user"]["weight_kg"], 70)
        self.assertIsNone(self.post("me", {"weight_kg": None}, "patch").json()["user"]["weight_kg"])

    def test_map_headers(self):
        self.signup()
        r = self.client.get("/api/me")
        self.assertIn("openstreetmap.org", r.json()["user"]["map_url"])
        self.assertIn("https://tile.openstreetmap.org", r["Content-Security-Policy"])
        self.assertEqual(r["Referrer-Policy"], "strict-origin-when-cross-origin")

    def test_sponsor_logo_and_signup(self):
        d = timezone.localdate()
        self.assertIsNone(self.client.get("/api/sponsor?place=signup").json()["sponsor"])
        self.signup("jefe@x.co")
        png = b"\x89PNG\r\n\x1a\n" + b"0" * 50
        form = {"name": "Taller", "text": "Hola", "url": "https://x.co", "active": "on", "starts": d, "ends": d, "on_signup": "on", "on_app": "on"}
        self.assertContains(self.client.post("/admin/core/sponsor/add/", {**form, "url": "javascript:alert(1)"}), "Usa una direcci")
        bad = self.client.post("/admin/core/sponsor/add/", {**form, "logo_file": SimpleUploadedFile("a.png", b"<svg onload=1>")})
        self.assertContains(bad, "Usa una imagen")
        self.assertEqual(self.client.post("/admin/core/sponsor/add/", {**form, "logo_file": SimpleUploadedFile("a.png", png)}).status_code, 302)
        s = Sponsor.objects.get()
        self.assertEqual(self.client.get(f"/admin/core/sponsor/{s.pk}/change/").status_code, 200)
        self.client.logout()
        j = self.client.get("/api/sponsor?place=signup").json()["sponsor"]
        r = self.client.get(j["logo"])
        self.assertEqual((r.content, r["Content-Type"]), (png, "image/png"))
        s.refresh_from_db()
        self.assertEqual(s.views, 0)
        Sponsor.objects.update(active=False)
        self.assertEqual(self.client.get(j["logo"]).status_code, 404)

    def test_approved_policy_needs_company_data(self):
        self.signup()
        self.assertContains(self.client.get("/privacidad/"), "Borrador")
        self.assertTrue(self.client.get("/api/me").json()["user"]["policy_ok"])
        with override_settings(POLICY_READY=True, POLICY_VERSION="1.0", LEGAL_ENTITY="Empresa X, NIT 1", LEGAL_ADDRESS="Calle 1"):
            r = self.client.get("/privacidad/")
            self.assertContains(r, "Empresa X, NIT 1")
            self.assertNotContains(r, "Por confirmar")
            self.assertNotContains(r, "Nota para revisión")
            self.assertFalse(self.client.get("/api/me").json()["user"]["policy_ok"])
            self.assertTrue(self.post("me/consents", {"kind": "account", "granted": True}).json()["user"]["policy_ok"])

    def test_csrf(self):
        c = self.client_class(enforce_csrf_checks=True)
        self.assertEqual(self.post("auth/start", {"email": "a@x.co"}, c=c).status_code, 403)

    def test_admin_panel_and_sponsor(self):
        self.signup()
        self.assertEqual(self.client.get("/panel/").status_code, 302)
        d = timezone.localdate()
        Sponsor.objects.create(name="Taller", text="10%", url="https://x.co", active=True, starts=d, ends=d)
        Sponsor.objects.create(name="Viejo", text="-", url="https://x.co", active=True, starts=d - timedelta(9), ends=d - timedelta(1))
        self.assertIsNone(self.client.get("/api/sponsor?cc=AR").json()["sponsor"])
        s = self.client.get("/api/sponsor").json()["sponsor"]
        self.assertEqual(s["name"], "Taller")
        self.post(f"sponsor/{s['id']}/click", {})
        s = Sponsor.objects.get(name="Taller")
        self.assertEqual((s.views, s.clicks), (1, 1))
        self.client.logout()
        self.signup("jefe@x.co")
        for u in ("/panel/", "/admin/", "/admin/core/ride/", "/admin/core/user/", "/privacidad/", "/healthz"):
            self.assertEqual(self.client.get(u).status_code, 200, u)

    def test_icon(self):
        self.assertEqual(self.post("me/icon", {}).status_code, 401)
        self.signup()
        u = User.objects.get()
        self.assertIsNone(u.icon_since)
        self.assertEqual(self.post("me/icon", {}).status_code, 200)
        first = User.objects.get().icon_since
        self.assertEqual(self.post("me/icon", {}).status_code, 200)
        u = User.objects.get()
        self.assertEqual(u.icon_since, first)
        self.assertGreater(u.icon_seen, first)
        self.assertTrue(self.client.get("/api/me/export").json()["icono"]["desde"])
        self.client.logout()
        self.signup("jefe@x.co")
        r = self.client.get("/panel/")
        self.assertContains(r, "Sin detectar", count=1)
        for q in ("", "?icon_since__isempty=1"):
            self.assertEqual(self.client.get("/admin/core/user/" + q).status_code, 200)

    def test_icon_reminder(self):
        a, b = self.rider("a@x.co", "Ana <b>Ruiz"), self.rider("b@x.co", "Beto Paz")
        User.objects.filter(email="b@x.co").update(icon_since=timezone.now())
        self.assertEqual(a.post("/panel/icono", {"todos": 1}).status_code, 302)
        self.assertEqual(User.objects.get(email="a@x.co").icon_mails, 0)  # sin permiso no manda nada
        boss = self.rider("jefe@x.co", "Jefe")
        User.objects.filter(email="jefe@x.co").update(is_staff=True, icon_since=timezone.now())
        self.assertContains(boss.get("/panel/"), "Enviar a 1")
        sent = []
        with override_settings(RESEND_API_KEY="k", EMAIL_FROM="v@x.co"), patch("core.mail.post", lambda p, d: sent.append((p, d))):
            self.assertIn("m=prueba", boss.post("/panel/icono", {"prueba": 1}).url)
            self.assertEqual((sent[-1][1][0]["to"], User.objects.get(email="a@x.co").icon_mails), (["jefe@x.co"], 0))
            for m in ("m=1", "m=0"):  # el segundo toque no repite
                self.assertIn(m, boss.post("/panel/icono", {"todos": 1}).url)
            self.assertEqual([x["to"] for x in sent[-1][1]], [["a@x.co"]])
            self.assertNotIn("<b>R", sent[-1][1][0]["html"])
            for n in (1, 0):  # a la semana sale el segundo, y no hay tercero
                User.objects.update(icon_mail_at=timezone.now() - timedelta(days=8))
                self.assertIn(f"m={n}", boss.post("/panel/icono", {"todos": 1}).url)
        def down(*_):
            raise MailError()
        User.objects.filter(email="a@x.co").update(icon_mails=0)
        with override_settings(RESEND_API_KEY="k"), patch("core.mail.post", down):
            self.assertIn("m=error", boss.post("/panel/icono", {"todos": 1}).url)
        self.assertEqual(User.objects.get(email="a@x.co").icon_mails, 0)  # si falla, no queda anotado

    def test_max_hr_follows_heart_consent(self):
        self.signup()
        u = User.objects.get()
        Consent.objects.create(user=u, kind="heart", granted=False, policy_version="x")
        patch = lambda v: self.client.patch("/api/me", json.dumps({"max_hr": v}), content_type="application/json")
        self.assertIsNone(patch(180).json()["user"]["max_hr"])
        self.post("me/consents", {"kind": "heart", "granted": True})
        self.assertEqual(patch(180).json()["user"]["max_hr"], 180)
        self.assertEqual(patch(300).status_code, 400)
        self.assertIsNone(self.post("me/consents", {"kind": "heart", "granted": False}).json()["user"]["max_hr"])
        self.assertIsNone(User.objects.get().max_hr)

    def test_rename_ride(self):
        self.signup()
        r = self.ride()
        self.post("rides", r)
        url = f"/api/rides/{r['client_id']}"
        patch = lambda v: self.client.patch(url, json.dumps({"name": v}), content_type="application/json")
        self.assertEqual(patch(" Alto de Patios ").json()["ride"]["name"], "Alto de Patios")
        self.assertEqual(self.client.get("/api/rides").json()["rides"][0]["name"], "Alto de Patios")
        for bad in ("", "x" * 81, None):
            self.assertEqual(patch(bad).status_code, 400)
        self.client.logout()
        self.signup("otra@x.co")
        self.assertEqual(patch("Ajena").status_code, 404)

    def test_bike(self):
        self.signup()
        patch = lambda v: self.client.patch("/api/me", json.dumps({"bike": v}), content_type="application/json")
        p = {"name": "Cadena", "limit": 3000, "used": 120, "since": 1.79e12}
        self.assertEqual(patch([p]).json()["user"]["bike"][0]["name"], "Cadena")
        for bad in ("x", [1], [p] * 13, [{**p, "limit": 0}], [{**p, "name": ""}], [{**p, "since": None}], [{**p, "used": "1"}]):
            self.assertEqual(patch(bad).status_code, 400, bad)
        self.assertEqual(len(User.objects.get().bike), 1)

    def rider(self, email, name):
        c = self.client_class()
        c.force_login(User.objects.create_user(email, name=name))
        return c

    def test_group(self):
        a, b, x = self.rider("a@x.co", "Ana Ruiz Gómez"), self.rider("b@x.co", "Beto Paz"), self.rider("x@x.co", "Xiomara")
        self.assertEqual(self.client.get("/api/group").status_code, 401)
        self.assertEqual(self.post("group", {"name": "Patios"}, c=a).status_code, 400)  # sin aceptar
        self.assertEqual(Group.objects.count(), 0)
        g = self.post("group", {"name": "Patios", "accept": True}, c=a).json()["group"]
        code = g["code"]
        info = b.get(f"/api/group/{code.lower()}").json()
        self.assertEqual(info, {"name": "Patios", "by": "Ana R.", "alto": "", "hill": None, "n": 1, "joined": False})
        self.assertEqual(self.post("group/join", {"code": code}, c=b).status_code, 400)
        self.assertEqual(self.post("group/join", {"code": "ZZZZZZZZ", "accept": True}, c=b).status_code, 404)
        self.assertEqual(self.post("group/join", {"code": code, "accept": True}, c=b).status_code, 200)
        self.assertEqual(self.post("group/join", {"code": code, "accept": True}, c=b).status_code, 200)
        self.assertEqual(Member.objects.count(), 2)
        self.assertEqual(Consent.objects.filter(kind="group").count(), 2)
        # Quien no está en el grupo no ve nada, ni puede publicar
        self.assertIsNone(self.post("group/pos", {"lat": 4.8, "lon": -74.0}, c=x).json()["group"])
        self.assertIsNone(x.get("/api/group").json()["group"])
        self.post("group/pos", {"lat": 4.8, "lon": -74.0}, c=a)
        self.post("group/pos", {"lat": 4.81, "lon": -74.01}, c=a)
        r = b.get("/api/group")
        m = r.json()["group"]["members"][0]
        self.assertEqual((m["name"], m["lat"], m["state"], m["me"]), ("Ana R.", 4.81, "on", False))
        self.assertNotIn("x.co", r.content.decode())
        self.assertNotIn("Ruiz", r.content.decode())
        for bad in ({}, {"lat": 99, "lon": 0}, {"lat": None, "lon": 0}, {"lat": "4", "lon": 0}, {"off": "x"}):
            self.assertEqual(self.post("group/pos", bad, c=a).status_code, 400, bad)
        self.assertTrue(a.get("/api/me/export").json()["grupo"]["lat"])
        for off in ("hide", "done"):
            self.post("group/pos", {"lat": 4.8, "lon": -74.0}, c=a)
            m = self.post("group/pos", {"off": off}, c=a).json()["group"]["members"][0]
            self.assertEqual((m["state"], m["lat"], m["ago"]), (off, None, None))
        self.assertEqual(Member.objects.filter(lat__isnull=False).count(), 0)

    def test_group_kick_leave_and_expire(self):
        a, b, c = self.rider("a@x.co", "Ana"), self.rider("b@x.co", "Beto"), self.rider("c@x.co", "Caro")
        code = self.post("group", {"name": "G", "accept": True}, c=a).json()["group"]["code"]
        for z in (b, c):
            self.post("group/join", {"code": code, "accept": True}, c=z)
        beto = Member.objects.get(user__email="b@x.co").pk
        self.assertEqual(self.post("group/kick", {"id": beto}, c=c).status_code, 403)
        self.assertEqual(len(self.post("group/kick", {"id": beto}, c=a).json()["group"]["members"]), 2)
        self.assertEqual(self.post("group/join", {"code": code, "accept": True}, c=b).status_code, 404)
        self.assertEqual(b.get(f"/api/group/{code}").status_code, 404)
        a.delete("/api/group")  # sigue Caro como organizadora
        self.assertTrue(c.get("/api/group").json()["group"]["mine"])
        self.post("group/join", {"code": code, "accept": True}, c=a)
        a.delete("/api/group?all=1")  # ya no organiza: solo sale
        self.assertEqual(Group.objects.count(), 1)
        self.post("group/pos", {"lat": 4.8, "lon": -74.0}, c=c)
        Member.objects.update(seen_at=timezone.now() - timedelta(hours=3))
        self.assertIsNone(c.get("/api/group").json()["group"]["members"][0]["lat"])
        Group.objects.update(expires_at=timezone.now())
        self.assertIsNone(c.get("/api/group").json()["group"])
        self.assertEqual((Group.objects.count(), Member.objects.count()), (0, 0))
        self.post("group", {"name": "Otro", "accept": True}, c=c)
        c.delete("/api/group")
        self.assertEqual(Group.objects.count(), 0)

    def test_podium(self):
        a, b, c = self.rider("a@x.co", "Ana Ruiz"), self.rider("b@x.co", "Beto"), self.rider("c@x.co", "Caro")
        self.assertEqual(self.post("group", {"name": "G", "accept": True, "alto": "otro"}, c=a).status_code, 400)
        g = self.post("group", {"name": "G", "accept": True, "alto": "arepas", "race": True}, c=a).json()["group"]
        code, now = g["code"], int(timezone.now().timestamp() * 1000)
        self.assertEqual((g["alto"], g["members"][0]["race"]), ("arepas", True))
        self.assertEqual(b.get(f"/api/group/{code}").json()["alto"], "arepas")
        self.post("group/join", {"code": code, "accept": True}, c=b)  # entra sin competir
        top = {"code": code, "alto": "arepas", "at": now - 60000, "s": 872.4}
        def row(cl, d=None):
            r = (self.post("group/top", d, c=cl) if d else cl.get("/api/group")).json()["group"]
            return next((x["race"], x["at"], x["s"]) for x in r["members"] if x["me"])
        self.assertEqual(row(b, top), (False, None, None))
        self.assertEqual(row(a, {**top, "alto": "patios"}), (True, None, None))
        self.assertEqual(row(a, {**top, "code": "ZZZZZZZZ"}), (True, None, None))
        self.assertEqual(row(a, top), (True, now - 60000, 872.4))
        self.assertEqual(row(a, {**top, "s": 100}), (True, now - 60000, 872.4))  # vale la primera
        for bad in ({"at": now + 999999}, {"at": None}, {"s": 5}, {"s": "x"}):
            self.assertEqual(self.post("group/top", {**top, **bad}, c=a).status_code, 400, bad)
        self.post("group/race", {"on": True}, c=b)
        self.assertEqual(row(b, {**top, "s": None}), (True, now - 60000, None))  # llegó, pero no pasó por la salida
        self.post("group/race", {"on": False}, c=b)
        self.assertEqual(row(b), (False, None, None))
        self.assertEqual([x.granted for x in Consent.objects.filter(kind="race", user__email="b@x.co").order_by("id")], [True, False])
        self.assertEqual(self.post("group/alto", {"alto": "patios"}, c=b).status_code, 403)
        self.post("group/pos", {"off": "done"}, c=a)
        self.assertEqual(row(a)[1], now - 60000)  # terminar la salida no borra el podio
        self.post("group/alto", {"alto": "patios"}, c=a)
        self.assertEqual(row(a), (False, None, None))
        self.assertIsNone(self.post("group/race", {"on": True}, c=c).json()["group"])

    def test_group_full_and_one_at_a_time(self):
        a, b = self.rider("a@x.co", "Ana"), self.rider("b@x.co", "Beto")
        code = self.post("group", {"name": "G", "accept": True}, c=a).json()["group"]["code"]
        with patch.object(Group, "MAX", 1):
            self.assertEqual(self.post("group/join", {"code": code, "accept": True}, c=b).status_code, 400)
        self.post("group", {"name": "H", "accept": True}, c=b)
        self.post("group/join", {"code": code, "accept": True}, c=b)
        self.assertEqual((Group.objects.count(), Member.objects.count()), (1, 2))
        a.delete("/api/me")
        self.assertTrue(b.get("/api/group").json()["group"]["mine"])

    def test_country_and_terms(self):
        self.assertEqual(self.signup(terms=False).status_code, 400)
        self.assertEqual(self.post("auth/signup", {"name": "Ana", "city": "Lima", "country": "XX", "terms": True, "adult": True, "account": True}).status_code, 400)
        u = self.post("auth/signup", {"name": "Ana", "city": "Lima", "country": "PE", "terms": True, "adult": True, "account": True}).json()["user"]
        self.assertEqual((u["country"], u["terms_ok"]), ("PE", True))
        Consent.objects.filter(kind="terms").delete()
        self.assertFalse(self.client.get("/api/me").json()["user"]["terms_ok"])
        self.assertTrue(self.post("me/consents", {"kind": "terms", "granted": True}).json()["user"]["terms_ok"])
        self.assertContains(self.client.get("/terminos/"), "piloto gratuito")

    def test_own_alto(self):
        self.signup()
        up = [[4.7 + i * .0005, -74.0] for i in range(41)]  # unos 2,2 km
        bad = {"name": "Alto", "a": 150, "b": 2000, "gain": 10, "pts": up}
        self.assertEqual(self.post("altos", bad).status_code, 400)  # casi plano
        self.assertEqual(self.post("altos", {**bad, "gain": 120, "b": 9000}).status_code, 400)  # más largo que el trazado
        a = self.post("altos", {**bad, "gain": 120, "name": "La Cuchilla"}).json()["alto"]
        g = self.post("group", {"name": "Domingo", "accept": True, "alto": a["id"], "race": True}).json()["group"]
        self.assertEqual((g["alto"], g["hill"]), (a["id"], {"name": "La Cuchilla"}))
        self.client.delete("/api/altos/" + a["id"][1:], HTTP_X_CSRFTOKEN="x")
        self.assertEqual(len(self.client.get("/api/group/hill").json()["hill"]["pts"]), 41)  # el grupo conserva su copia
        self.post("auth/logout", {})
        self.signup("beto@x.co")
        self.assertIsNone(self.client.get("/api/group/hill").json()["hill"])
        b = self.post("altos", {**bad, "gain": 120}).json()["alto"]
        self.assertEqual(self.client.get("/api/group/" + g["code"]).json()["hill"], "La Cuchilla")
        self.post("group/join", {"code": g["code"], "accept": True})
        self.assertEqual(self.post("group/alto", {"alto": b["id"]}).status_code, 403)  # no organiza
        self.assertIn("altos", self.client.get("/api/me/export").json())
