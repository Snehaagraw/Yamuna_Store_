import json
from django.db import migrations


def fix_json_image_colors(apps, schema_editor):
    """
    Repair ProductImage rows whose color field was mistakenly stored as a JSON
    array string (e.g. '["Pink","Black",...]') by resolving each image to its
    single matching color name.
    """
    ProductImage = apps.get_model("products", "ProductImage")
    for img in ProductImage.objects.filter(color__startswith="["):
        raw = (img.color or "").strip()
        try:
            parsed = json.loads(raw)
        except Exception:
            continue

        if not isinstance(parsed, list):
            continue

        sibling_ids = list(
            ProductImage.objects.filter(product_id=img.product_id)
            .order_by("id")
            .values_list("id", flat=True)
        )
        pos = sibling_ids.index(img.id) if img.id in sibling_ids else 0
        resolved = parsed[pos] if pos < len(parsed) else (parsed[0] if parsed else "")
        img.color = str(resolved).strip()
        img.save(update_fields=["color"])


class Migration(migrations.Migration):

    dependencies = [
        ("products", "0017_alter_category_section_alter_product_section"),
    ]

    operations = [
        migrations.RunPython(fix_json_image_colors, migrations.RunPython.noop),
    ]
