from django.conf import settings
from django.db import models
from django.utils.crypto import get_random_string


def default_reaction_emojis():
    return ['❤️', '😂', '👍', '😮', '😢', '🎉', '🔥', '🤔']


def generate_invite_code():
    return get_random_string(10, allowed_chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789')


class Group(models.Model):
    THEME_MINTY_MEMORIES = 'mintyMemories'
    THEME_STRIKING_SUNSET = 'strikingSunset'
    THEME_SONIC_SPEED = 'sonicSpeed'
    THEME_CHRISTMAS_CHEER = 'christmasCheer'
    THEME_RAINBOW_OF_THE_SKY = 'rainbowOfTheSky'
    THEME_DWELLING_DARKNESS = 'dwellingDarkness'
    THEME_CHOICES = [
        (THEME_MINTY_MEMORIES, 'Minty Memories'),
        (THEME_STRIKING_SUNSET, 'Striking Sunset'),
        (THEME_SONIC_SPEED, 'Sonic Speed'),
        (THEME_CHRISTMAS_CHEER, 'Christmas Cheer'),
        (THEME_RAINBOW_OF_THE_SKY, 'Rainbow of the Sky'),
        (THEME_DWELLING_DARKNESS, 'Dwelling Darkness'),
    ]

    name = models.CharField(max_length=50)
    description = models.TextField(blank=True)
    theme = models.CharField(max_length=20, choices=THEME_CHOICES, default=THEME_MINTY_MEMORIES)
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        related_name='ownedGroups',
        blank=True,
        null=True,
    )
    reactionEmojis = models.JSONField(default=default_reaction_emojis)
    inviteCode = models.CharField(max_length=10, unique=True, default=generate_invite_code, editable=False)
    createdAt = models.DateTimeField(auto_now_add=True)
    members = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        through='GroupMember',
        related_name='memberGroups',
    )

    class Meta:
        db_table = 'user_group'

    def __str__(self):
        return self.name

class GroupMember(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    group = models.ForeignKey(Group, on_delete=models.CASCADE)
    joinedAt = models.DateTimeField(auto_now_add=True)
    notificationsEnabled = models.BooleanField(default=True)

    class Meta:
        db_table = 'group_member'
        constraints = [
            models.UniqueConstraint(fields=['user', 'group'], name='unique_group_member')
        ]

    def __str__(self):
        return f'{self.user.username} in {self.group.name}'
    
class GroupMemberPermission(models.Model):
    MANAGE_EMOJIS = 'manage_emojis'
    CHOICES = [
        (MANAGE_EMOJIS, 'Add and delete custom emojis'),
    ]

    member = models.ForeignKey(GroupMember, on_delete=models.CASCADE, related_name='permissions')
    permission = models.CharField(max_length=40, choices=CHOICES)

    class Meta:
        db_table = 'group_member_permission'
        constraints = [
            models.UniqueConstraint(fields=['member', 'permission'], name='unique_member_permission'),
        ]

    def __str__(self):
        return f'{self.member} can {self.permission}'
