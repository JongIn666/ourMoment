import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ('api', '0013_group_owner'),
    ]

    operations = [
        migrations.CreateModel(
            name='JoinNotification',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('message', models.CharField(max_length=300)),
                ('createdAt', models.DateTimeField(auto_now_add=True)),
                ('membership', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to='api.groupmember')),
            ],
            options={'db_table': 'join_notification', 'ordering': ['id']},
        ),
    ]
