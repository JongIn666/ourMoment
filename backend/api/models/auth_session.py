import secrets

from django.conf import settings
from django.db import models


def session_key():
    return secrets.token_hex(20)


class AuthSession(models.Model):
    key = models.CharField(max_length=40, primary_key=True, default=session_key, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    createdAt = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'auth_session'
