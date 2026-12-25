import json
import logging
import urllib.request

from django.conf import settings
from django.utils.html import escape

log = logging.getLogger(__name__)


class MailError(Exception):
    pass


def send_code(email, code):
    if not settings.RESEND_API_KEY:
        if settings.DEBUG:
            log.warning("Código de ingreso para %s: %s", email, code)
            return
        raise MailError("Falta RESEND_API_KEY")
    body = {"from": settings.EMAIL_FROM, "to": [email],
            "subject": f"{code} es tu código de {settings.APP_NAME}",
            "text": f"Tu código para entrar a {settings.APP_NAME} es {code}.\n\nVence en 10 minutos. Si no lo pediste, ignora este correo."}
    post("emails", body)


def post(path, body):
    req = urllib.request.Request("https://api.resend.com/" + path, json.dumps(body).encode(), {
        "Authorization": f"Bearer {settings.RESEND_API_KEY}", "Content-Type": "application/json", "User-Agent": "veloatech/1.0"})
    try:
        urllib.request.urlopen(req, timeout=10).close()
    except OSError as e:
        log.error("No salió el correo: %s", e)
        raise MailError from e


def icon_mail(name):
    """Recordatorio para dejar el ícono en el celular: asunto, texto y HTML."""
    app, url, first = settings.APP_NAME, settings.APP_URL, (name.split() or ["ciclista"])[0]
    lines = [f"Hola, {first}. Te registraste en el piloto de {app} y todavía no tienes el ícono en tu celular.",
             "Ahora se instala con un toque: abre el enlace desde el celular y sigue lo que dice la pantalla. Así la tienes a mano para tu próxima salida, sin buscar el enlace. Es gratis durante el piloto.",
             "Lo nuevo: compite con tu grupeta en Alto de Arepas y Alto de Patios, y mira quién llegó primero."]
    foot = (f"Recibes este correo porque te registraste en el piloto de {app}. Si ya la instalaste, ábrela desde el ícono y no te escribimos más sobre esto. "
            "Si no quieres seguir, puedes borrar tu cuenta en la pestaña Cuenta.")
    note = "En iPhone, la primera vez que abras el ícono debes entrar de nuevo con tu correo."
    text = "\n\n".join([*lines, f"Instalar {app}: {url}", note, foot])
    p = "".join(f'<p style="margin:0 0 16px">{escape(x)}</p>' for x in lines)
    html = (f'<div style="font:17px/1.5 Arial,sans-serif;max-width:520px;margin:auto;padding:16px;color:#15212a">{p}'
            f'<p style="margin:24px 0"><a href="{url}" style="background:#005fd6;color:#ffffff;padding:15px 26px;border-radius:10px;text-decoration:none;font-weight:bold;display:inline-block">Instalar {app}</a></p>'
            f'<p style="margin:0 0 16px">{note}</p><p style="font-size:13px;color:#4b5b67;margin:24px 0 0">{foot}</p></div>')
    return f"{first}, instala {app} con un toque", text, html


def send_icon(people):
    """Un correo aparte para cada quien: nadie ve los correos de los demás."""
    if not settings.RESEND_API_KEY:
        if settings.DEBUG:
            log.warning("Recordatorio del ícono para %s personas", len(people))
            return
        raise MailError("Falta RESEND_API_KEY")
    out = []
    for email, name in people:
        subject, text, html = icon_mail(name)
        out.append({"from": settings.EMAIL_FROM, "to": [email], "subject": subject, "text": text, "html": html})
    for i in range(0, len(out), 100):
        post("emails/batch", out[i:i + 100])
