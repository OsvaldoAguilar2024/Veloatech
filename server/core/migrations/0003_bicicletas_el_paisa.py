from datetime import date
from pathlib import Path

from django.db import migrations

NAME = "Bicicletas El Paisa"


def load(apps, schema_editor):
    """Primer patrocinador. Desde aquí se cambia en /admin/, no en el código."""
    Sponsor = apps.get_model("core", "Sponsor")
    if Sponsor.objects.filter(name=NAME).exists():
        return
    Sponsor.objects.create(
        name=NAME, text="Almacén y taller de bicicletas. Calle 7 # 4-82, barrio El Campincito. Tel. 316 464 0851",
        url="tel:+573164640851", active=True, starts=date(2026, 12, 22), ends=date(2027, 3, 31),
        logo=(Path(__file__).parent.parent / "seed" / "bicicletas-el-paisa.png").read_bytes(), logo_type="image/png", logo_rev=1)


class Migration(migrations.Migration):
    dependencies = [("core", "0002_patrocinador_logo")]
    operations = [migrations.RunPython(load, migrations.RunPython.noop)]
