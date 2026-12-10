from rest_framework.authentication import TokenAuthentication
from rest_framework.exceptions import AuthenticationFailed

from .models.auth_session import AuthSession


class SessionTokenAuthentication(TokenAuthentication):
    def authenticate_credentials(self, key):
        session = AuthSession.objects.select_related('user').filter(key=key).first()
        if session is None:
            return super().authenticate_credentials(key)
        if not session.user.is_active:
            raise AuthenticationFailed('User inactive or deleted.')
        return session.user, session
