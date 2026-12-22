import json
import logging
import urllib.request

from django.conf import settings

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
    req = urllib.request.Request("https://api.resend.com/emails", json.dumps(body).encode(), {
        "Authorization": f"Bearer {settings.RESEND_API_KEY}", "Content-Type": "application/json", "User-Agent": "veloatech/1.0"})
    try:
        urllib.request.urlopen(req, timeout=10).close()
    except OSError as e:
        log.error("No salió el correo: %s", e)
        raise MailError from e
