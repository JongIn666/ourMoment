from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from .models import Group, GroupMember, Post


User = get_user_model()


class PostLocationTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.author = User.objects.create_user(username='location-author')
        cls.member = User.objects.create_user(username='location-member')
        cls.outsider = User.objects.create_user(username='location-outsider')
        cls.group = Group.objects.create(name='Location group', owner=cls.author)
        GroupMember.objects.create(group=cls.group, user=cls.author)
        GroupMember.objects.create(group=cls.group, user=cls.member)

    def setUp(self):
        self.client.force_authenticate(self.author)
        self.url = f'/api/groups/{self.group.id}/posts/'
        self.location = {'location': 'Campus', 'latitude': 39.168, 'longitude': -86.523}

    def create_post(self, **fields):
        return Post.objects.create(author=self.author, group=self.group, content='A moment', **fields)

    def test_create_and_read_location_in_group_mine_and_detail(self):
        response = self.client.post(self.url, {'content': 'On campus', **self.location}, format='multipart')
        self.assertEqual(response.status_code, 201)
        post_id = response.data['id']
        for url in [self.url, '/api/posts/mine/', f'/api/posts/{post_id}/']:
            response = self.client.get(url)
            self.assertEqual(response.status_code, 200)
            data = response.data[0] if isinstance(response.data, list) else response.data
            for field, value in self.location.items():
                self.assertEqual(data[field], value)

    def test_existing_posts_default_to_no_location(self):
        post = self.create_post()
        response = self.client.get(f'/api/posts/{post.id}/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['location'], '')
        self.assertIsNone(response.data['latitude'])
        self.assertIsNone(response.data['longitude'])

    def test_label_without_coordinates_is_allowed(self):
        response = self.client.post(self.url, {
            'content': 'At home', 'location': 'Home', 'latitude': '', 'longitude': '',
        }, format='multipart')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['location'], 'Home')
        self.assertIsNone(response.data['latitude'])
        self.assertIsNone(response.data['longitude'])

    def test_coordinates_include_zero_and_extreme_boundaries(self):
        for latitude, longitude in [(0, 0), (-90, -180), (90, 180)]:
            with self.subTest(latitude=latitude, longitude=longitude):
                response = self.client.post(self.url, {
                    'content': 'A pin', 'latitude': latitude, 'longitude': longitude,
                }, format='json')
                self.assertEqual(response.status_code, 201)
                self.assertEqual(response.data['latitude'], latitude)
                self.assertEqual(response.data['longitude'], longitude)

    def test_invalid_or_incomplete_coordinates_are_rejected(self):
        for invalid in [
            {'latitude': 91, 'longitude': 0},
            {'latitude': -91, 'longitude': 0},
            {'latitude': 0, 'longitude': 181},
            {'latitude': 0, 'longitude': -181},
            {'latitude': 'nan', 'longitude': 0},
            {'latitude': 0, 'longitude': 'inf'},
            {'latitude': 'invalid', 'longitude': 0},
            {'latitude': 0},
            {'longitude': 0},
            {'latitude': '', 'longitude': '0'},
        ]:
            with self.subTest(invalid=invalid):
                response = self.client.post(self.url, {'content': 'Invalid pin', **invalid}, format='multipart')
                self.assertEqual(response.status_code, 400)
        self.assertFalse(Post.objects.exists())

    def test_location_can_be_changed_without_editing_other_post_fields(self):
        post = self.create_post(**self.location)
        response = self.client.patch(f'/api/posts/{post.id}/', {
            'location': 'Park', 'latitude': 40.1, 'longitude': -85.2,
        }, format='multipart')
        self.assertEqual(response.status_code, 200)
        post.refresh_from_db()
        self.assertEqual(post.content, 'A moment')
        self.assertEqual(post.location, 'Park')
        self.assertEqual((post.latitude, post.longitude), (40.1, -85.2))
        self.assertIsNotNone(post.editedAt)

    def test_clear_location_through_multipart_and_json(self):
        for request_format, cleared in [('multipart', ''), ('json', None)]:
            with self.subTest(request_format=request_format):
                post = self.create_post(**self.location)
                response = self.client.patch(f'/api/posts/{post.id}/', {
                    'location': '', 'latitude': cleared, 'longitude': cleared,
                }, format=request_format)
                self.assertEqual(response.status_code, 200)
                post.refresh_from_db()
                self.assertEqual(post.location, '')
                self.assertIsNone(post.latitude)
                self.assertIsNone(post.longitude)

    def test_unrelated_edits_preserve_location(self):
        post = self.create_post(**self.location)
        response = self.client.patch(f'/api/posts/{post.id}/', {'content': 'New caption'}, format='json')
        self.assertEqual(response.status_code, 200)
        for field, value in self.location.items():
            self.assertEqual(response.data[field], value)

    def test_incomplete_clear_does_not_change_existing_location(self):
        post = self.create_post(**self.location)
        response = self.client.patch(f'/api/posts/{post.id}/', {'latitude': None}, format='json')
        self.assertEqual(response.status_code, 400)
        post.refresh_from_db()
        self.assertEqual(post.latitude, self.location['latitude'])

    def test_location_length_is_validated(self):
        response = self.client.post(self.url, {'content': 'A moment', 'location': 'x' * 256}, format='json')
        self.assertEqual(response.status_code, 400)

    def test_draft_location_survives_publishing_and_stays_private_until_then(self):
        response = self.client.post(self.url, {'isDraft': True, **self.location}, format='json')
        self.assertEqual(response.status_code, 201)
        post_id = response.data['id']
        self.client.force_authenticate(self.member)
        self.assertEqual(self.client.get(self.url).data, [])
        self.assertEqual(self.client.get(f'/api/posts/{post_id}/').status_code, 404)
        self.client.force_authenticate(self.author)
        response = self.client.patch(f'/api/posts/{post_id}/', {
            'content': 'Published moment', 'isDraft': False,
        }, format='json')
        self.assertEqual(response.status_code, 200)
        self.client.force_authenticate(self.member)
        response = self.client.get(self.url)
        self.assertEqual(len(response.data), 1)
        for field, value in self.location.items():
            self.assertEqual(response.data[0][field], value)

    def test_member_cannot_edit_another_members_location(self):
        post = self.create_post(**self.location)
        self.client.force_authenticate(self.member)
        self.assertEqual(self.client.get(f'/api/posts/{post.id}/').status_code, 200)
        response = self.client.patch(f'/api/posts/{post.id}/', {'location': 'Changed'}, format='json')
        self.assertEqual(response.status_code, 403)

    def test_nonmember_cannot_read_group_locations(self):
        post = self.create_post(**self.location)
        self.client.force_authenticate(self.outsider)
        self.assertEqual(self.client.get(self.url).status_code, 404)
        self.assertEqual(self.client.get(f'/api/posts/{post.id}/').status_code, 404)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(self.url).status_code, 401)

    def test_personal_posts_support_locations(self):
        response = self.client.post('/api/posts/', {'content': 'Personal moment', **self.location}, format='json')
        self.assertEqual(response.status_code, 201)
        post_id = response.data['id']
        self.assertIsNone(response.data['group'])
        self.client.force_authenticate(self.member)
        self.assertEqual(self.client.get(f'/api/posts/{post_id}/').status_code, 404)
