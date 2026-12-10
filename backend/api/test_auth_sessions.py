from django.contrib.auth import get_user_model
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient, APITestCase

from .models import AuthSession, Group, GroupMember, JoinNotification, PushToken


User = get_user_model()


class AuthSessionTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.password = 'moment-passphrase-2026'
        cls.user = User.objects.create_user(
            username='session-member', email='session@example.com', password=cls.password,
        )
        cls.group = Group.objects.create(name='Our group', owner=cls.user)
        cls.membership = GroupMember.objects.create(group=cls.group, user=cls.user)

    def login_device(self):
        client = APIClient()
        response = client.post('/api/auth/login/', {
            'identifier': self.user.email, 'password': self.password,
        }, format='json')
        self.assertEqual(response.status_code, 200)
        token = response.data['token']
        client.credentials(HTTP_AUTHORIZATION=f'Token {token}')
        return client, token

    def test_each_login_has_an_independent_session(self):
        first, first_token = self.login_device()
        second, second_token = self.login_device()
        self.assertNotEqual(first_token, second_token)
        self.assertEqual(AuthSession.objects.filter(user=self.user).count(), 2)
        for client in [first, second]:
            self.assertEqual(client.get('/api/auth/me/').data['id'], self.user.id)

    def test_logout_only_revokes_the_device_that_logged_out(self):
        phone, phone_token = self.login_device()
        simulator, simulator_token = self.login_device()
        self.assertEqual(phone.post('/api/auth/logout/').status_code, 204)
        self.assertFalse(AuthSession.objects.filter(key=phone_token).exists())
        self.assertTrue(AuthSession.objects.filter(key=simulator_token).exists())
        for url in ['/api/profile/', '/api/groups/', f'/api/groups/{self.group.id}/', '/api/notifications/?after=0']:
            self.assertEqual(phone.get(url).status_code, 401)
            self.assertEqual(simulator.get(url).status_code, 200)

    def test_logging_back_in_does_not_restore_a_revoked_token(self):
        old_device, old_token = self.login_device()
        old_device.post('/api/auth/logout/')
        current_device, new_token = self.login_device()
        self.assertNotEqual(old_token, new_token)
        self.assertEqual(old_device.get('/api/notifications/?after=0').status_code, 401)
        self.assertEqual(current_device.get('/api/notifications/?after=0').status_code, 200)

    def test_logout_removes_only_this_sessions_push_registration(self):
        phone, phone_token = self.login_device()
        simulator, simulator_token = self.login_device()
        for client, token in [(phone, 'ExpoPushToken[phone]'), (simulator, 'ExpoPushToken[simulator]')]:
            response = client.post('/api/notifications/push-token/', {'token': token}, format='json')
            self.assertEqual(response.status_code, 204)
        self.assertEqual(PushToken.objects.get(token='ExpoPushToken[phone]').session_id, phone_token)
        self.assertEqual(PushToken.objects.get(token='ExpoPushToken[simulator]').session_id, simulator_token)
        phone.post('/api/auth/logout/')
        self.assertFalse(PushToken.objects.filter(token='ExpoPushToken[phone]').exists())
        self.assertTrue(PushToken.objects.filter(token='ExpoPushToken[simulator]').exists())

    def test_legacy_tokens_remain_usable_without_revoking_new_sessions_on_logout(self):
        legacy_token = Token.objects.create(user=self.user)
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {legacy_token.key}')
        current_device, _ = self.login_device()
        self.assertEqual(self.client.get('/api/auth/me/').status_code, 200)
        self.assertEqual(self.client.post('/api/auth/logout/').status_code, 204)
        self.assertEqual(self.client.get('/api/auth/me/').status_code, 401)
        self.assertEqual(current_device.get('/api/auth/me/').status_code, 200)

    def test_inactive_accounts_and_unknown_tokens_are_rejected(self):
        client, _ = self.login_device()
        User.objects.filter(pk=self.user.pk).update(is_active=False)
        self.assertEqual(client.get('/api/auth/me/').status_code, 401)
        self.client.credentials(HTTP_AUTHORIZATION='Token invalid-token')
        self.assertEqual(self.client.get('/api/auth/me/').status_code, 401)

    def test_session_feed_keeps_join_messages_and_group_mute_behavior(self):
        client, _ = self.login_device()
        notification = JoinNotification.objects.create(membership=self.membership, message='Alex joined Our group')
        self.assertEqual(client.get('/api/notifications/?after=0').data['notifications'], [
            {'id': notification.id, 'message': 'Alex joined Our group'},
        ])
        response = client.patch(f'/api/groups/{self.group.id}/notifications/', {
            'notificationsEnabled': False,
        }, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(client.get('/api/notifications/?after=0').data['notifications'], [])
