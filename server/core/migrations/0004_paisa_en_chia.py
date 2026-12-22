from django.db import migrations

OLD = "Almacén y taller de bicicletas. Calle 7 # 4-82, barrio El Campincito. Tel. 316 464 0851"
NEW = "Almacén y taller de bicicletas. Calle 7 # 4-82, barrio El Campincito, Chía. Tel. 316 464 0851"


def add_city(apps, schema_editor):
    """Solo si nadie lo ha cambiado en la administración."""
    apps.get_model("core", "Sponsor").objects.filter(name="Bicicletas El Paisa", text=OLD).update(text=NEW)


class Migration(migrations.Migration):
    dependencies = [("core", "0003_bicicletas_el_paisa")]
    operations = [migrations.RunPython(add_city, migrations.RunPython.noop)]
