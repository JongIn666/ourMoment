from django.conf import settings
from django.db import models


class PushToken(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    token = models.CharField(max_length=255, unique=True)
    session = models.ForeignKey('api.AuthSession', on_delete=models.CASCADE, null=True, blank=True)

    class Meta:
        db_table = 'push_token'


class JoinNotification(models.Model):
    membership = models.ForeignKey('api.GroupMember', on_delete=models.CASCADE)
    message = models.CharField(max_length=300)
    createdAt = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'join_notification'
        ordering = ['id']
