from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from .models import Group, GroupMember


User = get_user_model()


class GroupThemeTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.owner = User.objects.create_user(username='theme-owner')
        cls.member = User.objects.create_user(username='theme-member')
        cls.outsider = User.objects.create_user(username='theme-outsider')
        cls.group = Group.objects.create(name='Our group', owner=cls.owner)
        cls.other_group = Group.objects.create(name='Other group', owner=cls.owner)
        for group in [cls.group, cls.other_group]:
            GroupMember.objects.create(group=group, user=cls.owner)
            GroupMember.objects.create(group=group, user=cls.member)

    def setUp(self):
        self.client.force_authenticate(self.owner)
        self.url = f'/api/groups/{self.group.id}/'

    def test_owner_can_save_all_six_group_palettes(self):
        for theme, _ in Group.THEME_CHOICES:
            with self.subTest(theme=theme):
                response = self.client.patch(self.url, {'theme': theme}, format='json')
                self.assertEqual(response.status_code, 200)
                self.group.refresh_from_db()
                self.assertEqual(self.group.theme, theme)
                self.assertEqual(self.client.get(self.url).data['theme'], theme)

    def test_theme_is_shared_with_members_and_does_not_change_other_groups(self):
        self.client.patch(self.url, {'theme': 'sonicSpeed'}, format='json')
        self.client.force_authenticate(self.member)
        self.assertEqual(self.client.get(self.url).data['theme'], 'sonicSpeed')
        groups = {group['id']: group for group in self.client.get('/api/groups/').data}
        self.assertEqual(groups[self.group.id]['theme'], 'sonicSpeed')
        self.assertEqual(groups[self.other_group.id]['theme'], 'mintyMemories')

    def test_member_cannot_change_a_group_theme(self):
        self.client.force_authenticate(self.member)
        response = self.client.patch(self.url, {'theme': 'dwellingDarkness'}, format='json')
        self.assertEqual(response.status_code, 403)
        self.group.refresh_from_db()
        self.assertEqual(self.group.theme, 'mintyMemories')

    def test_invalid_and_test_palettes_are_rejected_without_saving_other_changes(self):
        for theme in ['testPalette', 'invalid', '', None]:
            with self.subTest(theme=theme):
                response = self.client.patch(self.url, {
                    'name': 'Changed name', 'theme': theme,
                }, format='json')
                self.assertEqual(response.status_code, 400)
                self.group.refresh_from_db()
                self.assertEqual(self.group.name, 'Our group')
                self.assertEqual(self.group.theme, 'mintyMemories')

    def test_saving_other_group_details_preserves_its_theme(self):
        self.client.patch(self.url, {'theme': 'strikingSunset'}, format='json')
        response = self.client.patch(self.url, {'description': 'Our memories'}, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['theme'], 'strikingSunset')
        self.assertEqual(response.data['description'], 'Our memories')
        self.assertEqual(response.data['reactionEmojis'], self.group.reactionEmojis)

    def test_outsiders_cannot_read_or_change_a_groups_theme(self):
        self.client.force_authenticate(self.outsider)
        self.assertEqual(self.client.get(self.url).status_code, 404)
        self.assertEqual(self.client.patch(self.url, {'theme': 'sonicSpeed'}, format='json').status_code, 404)
