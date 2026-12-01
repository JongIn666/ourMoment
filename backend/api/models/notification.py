from django.conf import settings
from django.db import models


class PushToken(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    token = models.CharField(max_length=255, unique=True)

    class Meta:
        db_table = 'push_token'
