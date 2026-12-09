from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0016_post_location'),
    ]

    operations = [
        migrations.AddField(
            model_name='group',
            name='theme',
            field=models.CharField(
                choices=[
                    ('classic', 'Classic'),
                    ('ocean', 'Ocean'),
                    ('forest', 'Forest'),
                    ('lavender', 'Lavender'),
                    ('sunset', 'Sunset'),
                ],
                default='classic',
                max_length=20,
            ),
        ),
    ]
