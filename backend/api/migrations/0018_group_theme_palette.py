from django.db import migrations, models


def map_old_group_themes(apps, schema_editor):
    Group = apps.get_model('api', 'Group')
    Group.objects.filter(theme='classic').update(theme='mintyMemories')
    Group.objects.filter(theme='ocean').update(theme='rainbowOfTheSky')
    Group.objects.filter(theme='forest').update(theme='christmasCheer')
    Group.objects.filter(theme='lavender').update(theme='strikingSunset')
    Group.objects.filter(theme='sunset').update(theme='strikingSunset')


def restore_old_group_themes(apps, schema_editor):
    Group = apps.get_model('api', 'Group')
    Group.objects.filter(theme='mintyMemories').update(theme='classic')
    Group.objects.filter(theme='rainbowOfTheSky').update(theme='ocean')
    Group.objects.filter(theme='christmasCheer').update(theme='forest')
    Group.objects.filter(theme='strikingSunset').update(theme='sunset')
    Group.objects.filter(theme__in=['sonicSpeed', 'dwellingDarkness']).update(theme='classic')


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0017_group_theme'),
    ]

    operations = [
        migrations.RunPython(map_old_group_themes, restore_old_group_themes),
        migrations.AlterField(
            model_name='group',
            name='theme',
            field=models.CharField(
                choices=[
                    ('mintyMemories', 'Minty Memories'),
                    ('strikingSunset', 'Striking Sunset'),
                    ('sonicSpeed', 'Sonic Speed'),
                    ('christmasCheer', 'Christmas Cheer'),
                    ('rainbowOfTheSky', 'Rainbow of the Sky'),
                    ('dwellingDarkness', 'Dwelling Darkness'),
                ],
                default='mintyMemories',
                max_length=20,
            ),
        ),
    ]
