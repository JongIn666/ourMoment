import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


def assign_group_owners(apps, schema_editor):
    Group = apps.get_model('api', 'Group')
    GroupMember = apps.get_model('api', 'GroupMember')
    for group in Group.objects.filter(owner__isnull=True).iterator():
        owner_id = GroupMember.objects.filter(group_id=group.id).order_by('joinedAt', 'id').values_list('user_id', flat=True).first()
        if owner_id is not None:
            Group.objects.filter(pk=group.pk).update(owner_id=owner_id)


class Migration(migrations.Migration):
    dependencies = [
        ('api', '0012_groupmember_notificationsenabled_pushtoken'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddField(
            model_name='group',
            name='owner',
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name='ownedGroups',
                to=settings.AUTH_USER_MODEL,
            ),
        ),
        migrations.RunPython(assign_group_owners, migrations.RunPython.noop),
    ]
