import base64
import json
from importlib import import_module
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import Mock, patch
from urllib.error import URLError

from django.contrib.auth import get_user_model
from django.apps import apps
from django.core.files.storage import default_storage
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import transaction
from django.test import override_settings
from django.utils.dateparse import parse_datetime
from rest_framework.test import APIClient, APITestCase

from .models import Group, GroupMember, JoinNotification, Media, Post, Profile, PushToken
from .storage import save_media_file

User = get_user_model()


class PostMediaTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.owner = User.objects.create_user(username='media-owner')
        cls.member = User.objects.create_user(username='media-member')
        cls.outsider = User.objects.create_user(username='media-outsider')
        cls.group = Group.objects.create(name='Media group')
        GroupMember.objects.create(user=cls.owner, group=cls.group)
        GroupMember.objects.create(user=cls.member, group=cls.group)

    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.media_root = directory.name
        settings_override = override_settings(AWS_S3_BUCKET='', MEDIA_ROOT=self.media_root)
        settings_override.enable()
        self.addCleanup(settings_override.disable)
        self.client.force_authenticate(user=self.owner)
        self.group_url = f'/api/groups/{self.group.id}/posts/'

    def image(self, size=None):
        content = base64.b64decode(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aHioAAAAASUVORK5CYII='
        ) if size is None else b'x' * size
        return SimpleUploadedFile('photo.png', content, content_type='image/png')

    def video(self, size=32):
        return SimpleUploadedFile('clip.mp4', b'x' * size, content_type='video/mp4')

    def test_multiple_images_and_video_persist_and_reload_in_order(self):
        response = self.client.post(self.group_url, {
            'content': 'With attachments',
            'uploads': [self.image(), self.video(), self.image()],
        }, format='multipart')
        self.assertEqual(response.status_code, 201)
        post = Post.objects.get(pk=response.data['id'])
        self.assertEqual(list(post.media.values_list('type', flat=True)), ['image', 'video', 'image'])
        self.assertEqual([item['type'] for item in response.data['media']], ['image', 'video', 'image'])
        for media in post.media.all():
            self.assertTrue(default_storage.exists(media.file))

        client = APIClient()
        client.force_authenticate(user=self.owner)
        for url in [self.group_url, '/api/posts/mine/', f'/api/posts/{post.id}/']:
            response = client.get(url)
            self.assertEqual(response.status_code, 200)
            data = response.data[0] if isinstance(response.data, list) else response.data
            self.assertEqual(len(data['media']), 3)

    def test_media_only_posts_are_allowed_and_remain_editable(self):
        response = self.client.post('/api/posts/', {'uploads': [self.image()]}, format='multipart')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['content'], '')
        response = self.client.patch(f"/api/posts/{response.data['id']}/", {
            'content': '', 'createdAt': '2026-11-01T12:00:00Z',
        }, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data['media']), 1)

    def test_oversized_images_and_videos_are_rejected_before_any_files_are_saved(self):
        for oversized in [self.image(8 * 1024 * 1024 + 1), self.video(8 * 1024 * 1024 + 1)]:
            with self.subTest(type=oversized.content_type):
                response = self.client.post(self.group_url, {
                    'content': 'Too large', 'uploads': [self.image(), oversized],
                }, format='multipart')
                self.assertEqual(response.status_code, 400)
                self.assertIn('8 MB', str(response.data))
                self.assertFalse(Post.objects.exists())
                self.assertFalse(Media.objects.exists())
                self.assertEqual(list(Path(self.media_root).rglob('*')), [])

    def test_exactly_eight_mb_is_allowed_and_limit_is_per_file(self):
        response = self.client.post(self.group_url, {
            'content': 'At the limit', 'uploads': [self.image(8 * 1024 * 1024), self.video()],
        }, format='multipart')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(len(response.data['media']), 2)

    def test_non_media_uploads_are_rejected(self):
        response = self.client.post(self.group_url, {
            'content': 'Document',
            'uploads': [SimpleUploadedFile('file.txt', b'text', content_type='text/plain')],
        }, format='multipart')
        self.assertEqual(response.status_code, 400)
        self.assertFalse(Post.objects.exists())

    def test_personal_media_is_only_accessible_to_its_author(self):
        response = self.client.post('/api/posts/', {'uploads': [self.image()]}, format='multipart')
        post_id = response.data['id']
        media_url = f"/api/media/{response.data['media'][0]['id']}/"
        response = self.client.get(media_url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response['Content-Type'], 'image/png')
        self.assertEqual(b''.join(response.streaming_content), self.image().read())

        self.client.force_authenticate(user=self.member)
        self.assertEqual(self.client.get(media_url).status_code, 404)
        self.assertEqual(self.client.get(f'/api/posts/{post_id}/').status_code, 404)
        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.get(media_url).status_code, 401)

    def test_group_media_requires_current_membership(self):
        response = self.client.post(self.group_url, {'uploads': [self.video()]}, format='multipart')
        media_url = f"/api/media/{response.data['media'][0]['id']}/"
        self.client.force_authenticate(user=self.member)
        response = self.client.get(media_url)
        self.assertEqual(response.status_code, 200)
        response.close()
        GroupMember.objects.filter(user=self.member, group=self.group).delete()
        self.assertEqual(self.client.get(media_url).status_code, 404)
        self.client.force_authenticate(user=self.outsider)
        self.assertEqual(self.client.get(media_url).status_code, 404)

    def test_unauthenticated_users_and_nonmembers_cannot_upload(self):
        for user, expected_status in [(None, 401), (self.outsider, 404)]:
            with self.subTest(user=user):
                self.client.force_authenticate(user=user)
                response = self.client.post(self.group_url, {'uploads': [self.image()]}, format='multipart')
                self.assertEqual(response.status_code, expected_status)
        self.assertFalse(Media.objects.exists())

    def test_deleting_a_post_removes_its_media_and_files(self):
        response = self.client.post(self.group_url, {'uploads': [self.image(), self.video()]}, format='multipart')
        files = list(Media.objects.values_list('file', flat=True))
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.delete(f"/api/posts/{response.data['id']}/")
        self.assertEqual(response.status_code, 204)
        self.assertFalse(Media.objects.exists())
        self.assertTrue(all(not default_storage.exists(key) for key in files))

    def test_upload_failure_rolls_back_post_and_cleans_up_saved_files(self):
        from rest_framework.exceptions import APIException

        saved_files = []

        def save_or_fail(upload, key):
            if saved_files:
                raise APIException('Could not upload your media.')
            saved_files.append(save_media_file(upload, key))
            return saved_files[-1]

        with patch('api.serializers.post.save_media_file', side_effect=save_or_fail):
            response = self.client.post(self.group_url, {
                'content': 'Upload failure', 'uploads': [self.image(), self.video()],
            }, format='multipart')
        self.assertEqual(response.status_code, 500)
        self.assertFalse(Post.objects.exists())
        self.assertFalse(Media.objects.exists())
        self.assertFalse(default_storage.exists(saved_files[0]))

    def test_edit_adds_and_removes_media_and_preserves_remaining_attachments(self):
        response = self.client.post(self.group_url, {
            'content': 'Original', 'uploads': [self.image(), self.video()],
        }, format='multipart')
        post = Post.objects.get(pk=response.data['id'])
        kept, removed = list(post.media.all())
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.patch(f'/api/posts/{post.id}/', {
                'content': 'Edited', 'createdAt': '2026-11-01T12:00:00Z',
                'uploads': [self.image(), self.video()], 'removedMedia': [removed.id],
            }, format='multipart')
        self.assertEqual(response.status_code, 200)
        self.assertEqual([item['type'] for item in response.data['media']], ['image', 'image', 'video'])
        self.assertEqual(response.data['media'][0]['id'], kept.id)
        self.assertFalse(default_storage.exists(removed.file))
        self.assertTrue(default_storage.exists(kept.file))
        post.refresh_from_db()
        self.assertEqual(post.content, 'Edited')
        self.assertEqual(post.createdAt, parse_datetime('2026-11-01T12:00:00Z'))
        self.assertIsNotNone(post.editedAt)
        reloaded = self.client.get(f'/api/posts/{post.id}/')
        self.assertEqual(reloaded.data['media'], response.data['media'])

    def test_edit_rejects_removal_of_another_posts_media_and_oversized_uploads(self):
        first = self.client.post(self.group_url, {
            'content': 'Original', 'uploads': [self.image()],
        }, format='multipart')
        second = self.client.post(self.group_url, {'uploads': [self.video()]}, format='multipart')
        post = Post.objects.get(pk=first.data['id'])
        original_media = post.media.get()
        for payload in [
            {'removedMedia': [second.data['media'][0]['id']]},
            {'uploads': [self.video(8 * 1024 * 1024 + 1)], 'removedMedia': [original_media.id]},
            {'uploads': [SimpleUploadedFile('file.txt', b'text', content_type='text/plain')]},
        ]:
            with self.subTest(fields=list(payload)):
                response = self.client.patch(f'/api/posts/{post.id}/', {
                    'content': 'Changed', **payload,
                }, format='multipart')
                self.assertEqual(response.status_code, 400)
                post.refresh_from_db()
                self.assertEqual(post.content, 'Original')
                self.assertEqual(list(post.media.values_list('id', flat=True)), [original_media.id])
                self.assertTrue(default_storage.exists(original_media.file))

    def test_media_only_post_must_keep_or_replace_its_last_attachment(self):
        response = self.client.post(self.group_url, {'uploads': [self.image()]}, format='multipart')
        post_id = response.data['id']
        media_id = response.data['media'][0]['id']
        response = self.client.patch(f'/api/posts/{post_id}/', {
            'removedMedia': [media_id],
        }, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertTrue(Media.objects.filter(pk=media_id).exists())
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.patch(f'/api/posts/{post_id}/', {
                'removedMedia': [media_id], 'uploads': [self.video()],
            }, format='multipart')
        self.assertEqual(response.status_code, 200)
        self.assertEqual([item['type'] for item in response.data['media']], ['video'])
        self.assertFalse(Media.objects.filter(pk=media_id).exists())

    def test_other_group_members_cannot_edit_attachments(self):
        response = self.client.post(self.group_url, {'uploads': [self.image()]}, format='multipart')
        post_id = response.data['id']
        media_id = response.data['media'][0]['id']
        self.client.force_authenticate(user=self.member)
        response = self.client.patch(f'/api/posts/{post_id}/', {
            'removedMedia': [media_id], 'uploads': [self.video()],
        }, format='multipart')
        self.assertEqual(response.status_code, 403)
        self.assertEqual(list(Media.objects.values_list('id', flat=True)), [media_id])

    def test_failed_edit_keeps_original_media_and_cleans_up_new_files(self):
        from rest_framework.exceptions import APIException

        response = self.client.post(self.group_url, {
            'content': 'Original', 'uploads': [self.image()],
        }, format='multipart')
        post = Post.objects.get(pk=response.data['id'])
        original_media = post.media.get()
        saved_files = []

        def save_or_fail(upload, key):
            if saved_files:
                raise APIException('Could not upload your media.')
            saved_files.append(save_media_file(upload, key))
            return saved_files[-1]

        with patch('api.serializers.post.save_media_file', side_effect=save_or_fail):
            response = self.client.patch(f'/api/posts/{post.id}/', {
                'content': 'Changed', 'removedMedia': [original_media.id],
                'uploads': [self.image(), self.video()],
            }, format='multipart')
        self.assertEqual(response.status_code, 500)
        post.refresh_from_db()
        self.assertEqual(post.content, 'Original')
        self.assertEqual(list(post.media.values_list('id', flat=True)), [original_media.id])
        self.assertTrue(default_storage.exists(original_media.file))
        self.assertFalse(default_storage.exists(saved_files[0]))

    @override_settings(AWS_S3_BUCKET='media-test-bucket')
    def test_s3_uploads_return_signed_urls_and_delete_stored_objects(self):
        client = Mock()
        client.generate_presigned_url.return_value = 'https://example.com/signed-video.mp4'
        with patch('api.storage.get_s3_client', return_value=client), patch(
            'api.serializers.media.get_s3_client', return_value=client,
        ):
            response = self.client.post(self.group_url, {'uploads': [self.video()]}, format='multipart')
            self.assertEqual(response.status_code, 201)
            media = Media.objects.get()
            self.assertEqual(response.data['media'][0]['url'], 'https://example.com/signed-video.mp4')
            self.assertEqual(client.upload_fileobj.call_args.kwargs['ExtraArgs'], {'ContentType': 'video/mp4'})
            client.generate_presigned_url.assert_called_with(
                'get_object', Params={'Bucket': 'media-test-bucket', 'Key': media.file}, ExpiresIn=3600,
            )
            response_media = self.client.get(f'/api/media/{media.pk}/')
            self.assertEqual(response_media.status_code, 302)
            self.assertEqual(response_media['Location'], 'https://example.com/signed-video.mp4')
            with self.captureOnCommitCallbacks(execute=True):
                self.client.delete(f"/api/posts/{response.data['id']}/")
            client.delete_object.assert_called_once_with(Bucket='media-test-bucket', Key=media.file)

    @override_settings(AWS_S3_BUCKET='media-test-bucket')
    def test_s3_replacement_deletes_only_removed_media_after_commit(self):
        client = Mock()
        client.generate_presigned_url.return_value = 'https://example.com/signed-media'
        with patch('api.storage.get_s3_client', return_value=client), patch(
            'api.serializers.media.get_s3_client', return_value=client,
        ):
            response = self.client.post(self.group_url, {
                'content': 'Original', 'uploads': [self.image(), self.video()],
            }, format='multipart')
            post = Post.objects.get(pk=response.data['id'])
            removed, kept = list(post.media.all())
            with self.captureOnCommitCallbacks(execute=False) as callbacks:
                response = self.client.patch(f'/api/posts/{post.id}/', {
                    'removedMedia': [removed.id], 'uploads': [self.image()],
                }, format='multipart')
            self.assertEqual(response.status_code, 200)
            client.delete_object.assert_not_called()
            self.assertEqual(len(callbacks), 1)
            callbacks[0]()
            client.delete_object.assert_called_once_with(Bucket='media-test-bucket', Key=removed.file)
            self.assertEqual(response.data['media'][0]['id'], kept.id)
            self.assertEqual(len(response.data['media']), 2)


class PersonalPostTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.owner = User.objects.create_user(username='owner')
        cls.other = User.objects.create_user(username='other')
        cls.group = Group.objects.create(name='Shared group')
        GroupMember.objects.create(user=cls.owner, group=cls.group)
        GroupMember.objects.create(user=cls.other, group=cls.group)
        cls.post = Post.objects.create(
            author=cls.owner,
            content='Personal moment',
            createdAt=parse_datetime('2026-06-10T12:00:00Z'),
        )
        cls.other_post = Post.objects.create(author=cls.other, content='Other personal moment')
        cls.group_post = Post.objects.create(author=cls.owner, group=cls.group, content='Group moment')

    def setUp(self):
        self.client.force_authenticate(user=self.owner)

    def test_links_persist_for_personal_and_group_posts(self):
        prefix = 'https://example.com/'
        link = prefix + 'a' * (2048 - len(prefix))
        for url in ['/api/posts/', f'/api/groups/{self.group.id}/posts/']:
            with self.subTest(url=url):
                response = self.client.post(url, {'content': 'a' * 100, 'link': link}, format='multipart')
                self.assertEqual(response.status_code, 201)
                post_id = response.data['id']
                self.assertEqual(Post.objects.get(pk=post_id).link, link)
                client = APIClient()
                client.force_authenticate(user=self.owner)
                self.assertEqual(client.get(f'/api/posts/{post_id}/').data['link'], link)
                for list_url in [url, '/api/posts/mine/']:
                    posts = client.get(list_url).data
                    self.assertEqual(next(post for post in posts if post['id'] == post_id)['link'], link)

    def test_invalid_links_are_rejected_on_create_and_edit(self):
        for link in [
            'not a link', 'https://', 'https://exa mple.com',
            'javascript:alert(1)', 'data:text/html,test', 'ftp://example.com/file',
            'https://example.com/' + 'a' * 2048,
        ]:
            with self.subTest(link=link[:40]):
                for url in ['/api/posts/', f'/api/groups/{self.group.id}/posts/']:
                    response = self.client.post(url, {'content': 'With link', 'link': link}, format='json')
                    self.assertEqual(response.status_code, 400)
                    self.assertIn('link', response.data)
                for post in [self.post, self.group_post]:
                    response = self.client.patch(f'/api/posts/{post.id}/', {'link': link}, format='json')
                    self.assertEqual(response.status_code, 400)
                    post.refresh_from_db()
                    self.assertEqual(post.link, '')

    def test_links_can_be_added_changed_preserved_and_removed(self):
        for post in [self.post, self.group_post]:
            url = f'/api/posts/{post.id}/'
            with self.subTest(post=post.id):
                response = self.client.patch(url, {'link': 'https://example.com/first'}, format='multipart')
                self.assertEqual(response.status_code, 200)
                response = self.client.patch(url, {'content': 'Updated'}, format='multipart')
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.data['link'], 'https://example.com/first')
                response = self.client.patch(url, {'link': 'http://example.com/second'}, format='multipart')
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.data['link'], 'http://example.com/second')
                response = self.client.patch(url, {'link': ''}, format='multipart')
                self.assertEqual(response.status_code, 200)
                post.refresh_from_db()
                self.assertEqual(post.link, '')
                self.assertEqual(post.content, 'Updated')

    def test_link_only_posts_must_keep_the_link_or_add_content(self):
        for url in ['/api/posts/', f'/api/groups/{self.group.id}/posts/']:
            with self.subTest(url=url):
                response = self.client.post(url, {'link': 'https://example.com/'}, format='multipart')
                self.assertEqual(response.status_code, 201)
                detail_url = f"/api/posts/{response.data['id']}/"
                response = self.client.patch(detail_url, {'link': ''}, format='multipart')
                self.assertEqual(response.status_code, 400)
                self.assertEqual(self.client.get(detail_url).data['link'], 'https://example.com/')
                response = self.client.patch(detail_url, {'link': '', 'content': 'A moment'}, format='multipart')
                self.assertEqual(response.status_code, 200)

    def test_personal_posts_require_authentication(self):
        self.client.force_authenticate(user=None)
        detail_url = f'/api/posts/{self.post.id}/'
        for method, url in [
            ('get', '/api/posts/'),
            ('post', '/api/posts/'),
            ('get', detail_url),
            ('patch', detail_url),
            ('delete', detail_url),
        ]:
            with self.subTest(method=method, url=url):
                self.assertEqual(getattr(self.client, method)(url).status_code, 401)

    def test_create_post_persists_and_can_be_loaded_by_another_client(self):
        response = self.client.post('/api/posts/', {'content': 'New moment'}, format='json')
        self.assertEqual(response.status_code, 201)
        post = Post.objects.get(pk=response.data['id'])
        self.assertEqual(post.author, self.owner)
        self.assertIsNone(post.group_id)
        self.assertIsNotNone(post.createdAt)
        self.assertIsNone(post.editedAt)

        client = APIClient()
        client.force_authenticate(user=self.owner)
        response = client.get('/api/posts/')
        self.assertIn(post.id, [item['id'] for item in response.data])
        response = client.get(f'/api/posts/{post.id}/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['content'], 'New moment')

    def test_list_only_contains_own_personal_posts(self):
        response = self.client.get('/api/posts/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual([post['id'] for post in response.data], [self.post.id])

    def test_posts_follow_selected_dates_with_consistent_order_for_equal_dates(self):
        older = self.client.post('/api/posts/', {
            'content': 'Older moment', 'createdAt': '2026-06-01T12:00:00Z',
        }, format='json')
        middle = self.client.post('/api/posts/', {
            'content': 'Middle moment', 'createdAt': '2026-06-05T12:00:00Z',
        }, format='json')
        same_date = self.client.post('/api/posts/', {
            'content': 'Same date', 'createdAt': '2026-06-10T12:00:00Z',
        }, format='json')
        for response in [older, middle, same_date]:
            self.assertEqual(response.status_code, 201)
        response = self.client.get('/api/posts/')
        self.assertEqual([post['id'] for post in response.data], [
            same_date.data['id'], self.post.id, middle.data['id'], older.data['id'],
        ])

    def test_edit_content_and_date_persists_and_reorders_timeline(self):
        detail_url = f'/api/posts/{self.post.id}/'
        response = self.client.patch(detail_url, {'content': 'Edited moment'}, format='json')
        self.assertEqual(response.status_code, 200)
        self.post.refresh_from_db()
        self.assertEqual(self.post.content, 'Edited moment')
        self.assertIsNotNone(self.post.editedAt)

        newer = Post.objects.create(
            author=self.owner, content='Newer moment',
            createdAt=parse_datetime('2026-06-15T12:00:00Z'),
        )
        response = self.client.patch(detail_url, {'createdAt': '2026-06-20T12:00:00Z'}, format='json')
        self.assertEqual(response.status_code, 200)
        self.post.refresh_from_db()
        self.assertEqual(self.post.createdAt, parse_datetime('2026-06-20T12:00:00Z'))
        response = self.client.get('/api/posts/')
        self.assertEqual([post['id'] for post in response.data], [self.post.id, newer.id])

    def test_group_members_cannot_access_each_others_personal_posts(self):
        detail_url = f'/api/posts/{self.other_post.id}/'
        for method in ['get', 'patch', 'delete']:
            with self.subTest(method=method):
                response = getattr(self.client, method)(detail_url, {'content': 'Changed'}, format='json')
                self.assertEqual(response.status_code, 404)
        self.other_post.refresh_from_db()
        self.assertEqual(self.other_post.content, 'Other personal moment')

    def test_create_cannot_assign_another_owner_or_group(self):
        response = self.client.post('/api/posts/', {
            'content': 'Private moment', 'author': self.other.id, 'group': self.group.id,
        }, format='json')
        self.assertEqual(response.status_code, 201)
        post = Post.objects.get(pk=response.data['id'])
        self.assertEqual(post.author, self.owner)
        self.assertIsNone(post.group_id)

    def test_edit_rejects_ownership_and_group_changes(self):
        detail_url = f'/api/posts/{self.post.id}/'
        for field, value in [('author', self.other.id), ('group', self.group.id)]:
            with self.subTest(field=field):
                response = self.client.patch(detail_url, {'content': 'Changed', field: value}, format='json')
                self.assertEqual(response.status_code, 400)
        self.post.refresh_from_db()
        self.assertEqual(self.post.author, self.owner)
        self.assertIsNone(self.post.group_id)
        self.assertEqual(self.post.content, 'Personal moment')

    def test_invalid_content_and_dates_are_rejected(self):
        for payload in [{'content': '   '}, {'content': 'Moment', 'createdAt': 'invalid'}]:
            with self.subTest(payload=payload):
                response = self.client.post('/api/posts/', payload, format='json')
                self.assertEqual(response.status_code, 400)
                response = self.client.patch(f'/api/posts/{self.post.id}/', payload, format='json')
                self.assertEqual(response.status_code, 400)
        response = self.client.patch(f'/api/posts/{self.post.id}/', {}, format='json')
        self.assertEqual(response.status_code, 400)

    def test_delete_removes_post_from_database_and_timeline(self):
        detail_url = f'/api/posts/{self.post.id}/'
        self.assertEqual(self.client.delete(detail_url).status_code, 204)
        self.assertFalse(Post.objects.filter(pk=self.post.id).exists())
        self.assertEqual(self.client.get('/api/posts/').data, [])
        self.assertEqual(self.client.get(detail_url).status_code, 404)

    def test_group_posts_remain_separate_and_editable(self):
        group_url = f'/api/groups/{self.group.id}/posts/'
        response = self.client.get(group_url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual([post['id'] for post in response.data], [self.group_post.id])
        response = self.client.post(group_url, {'content': 'New group moment'}, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['group'], self.group.id)
        response = self.client.patch(f'/api/posts/{self.group_post.id}/', {
            'content': 'Edited group moment', 'createdAt': '2026-06-10T12:00:00Z',
        }, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['group'], self.group.id)
        self.assertEqual(self.client.get('/api/posts/').data[0]['id'], self.post.id)

    def test_group_members_cannot_edit_or_delete_another_authors_group_posts(self):
        self.client.force_authenticate(user=self.other)
        detail_url = f'/api/posts/{self.group_post.id}/'
        self.assertEqual(self.client.patch(detail_url, {'content': 'Changed'}, format='json').status_code, 403)
        self.assertEqual(self.client.patch(detail_url, {'link': 'https://example.com/'}, format='json').status_code, 403)
        self.assertEqual(self.client.delete(detail_url).status_code, 403)


class GroupInviteTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.member = User.objects.create_user(username='member')
        cls.joiner = User.objects.create_user(username='joiner')
        cls.group = Group.objects.create(name='Invited group')
        GroupMember.objects.create(user=cls.member, group=cls.group)

    def setUp(self):
        self.client.force_authenticate(user=self.joiner)

    def test_new_groups_get_distinct_codes_that_members_can_read(self):
        response = self.client.post('/api/groups/', {'name': 'New group'}, format='json')
        self.assertEqual(response.status_code, 201)
        code = response.data['inviteCode']
        self.assertEqual(len(code), 10)
        self.assertNotEqual(code, self.group.inviteCode)
        response = self.client.get(f"/api/groups/{response.data['id']}/")
        self.assertEqual(response.data['inviteCode'], code)

    def test_nonmembers_cannot_read_group_or_invite_code_until_they_join(self):
        self.assertEqual(self.client.get(f'/api/groups/{self.group.id}/').status_code, 404)
        self.assertEqual(self.client.get('/api/groups/').data, [])
        response = self.client.post('/api/groups/join/', {
            'inviteCode': f' {self.group.inviteCode.lower()} ',
        }, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['id'], self.group.id)
        self.assertTrue(GroupMember.objects.filter(user=self.joiner, group=self.group).exists())
        response = self.client.get(f'/api/groups/{self.group.id}/')
        self.assertEqual(response.status_code, 200)
        self.assertIn(self.joiner.id, [member['id'] for member in response.data['members']])
        self.assertEqual(self.client.get('/api/groups/').data[0]['id'], self.group.id)
        self.assertEqual(self.client.get(f'/api/groups/{self.group.id}/posts/').status_code, 200)

    def test_join_requires_authentication(self):
        self.client.force_authenticate(user=None)
        response = self.client.post('/api/groups/join/', {'inviteCode': self.group.inviteCode}, format='json')
        self.assertEqual(response.status_code, 401)
        self.assertFalse(GroupMember.objects.filter(user=self.joiner, group=self.group).exists())

    def test_invalid_codes_do_not_add_members(self):
        for payload in [{}, {'inviteCode': ''}, {'inviteCode': 'short'}, {'inviteCode': '0000000000'}]:
            with self.subTest(payload=payload):
                response = self.client.post('/api/groups/join/', payload, format='json')
                self.assertEqual(response.status_code, 400)
        self.assertFalse(GroupMember.objects.filter(user=self.joiner, group=self.group).exists())

    def test_repeated_join_does_not_duplicate_membership(self):
        for _ in range(2):
            response = self.client.post('/api/groups/join/', {'inviteCode': self.group.inviteCode}, format='json')
            self.assertEqual(response.status_code, 200)
        self.assertEqual(GroupMember.objects.filter(user=self.joiner, group=self.group).count(), 1)

    def test_members_cannot_set_or_change_the_invite_code(self):
        response = self.client.post('/api/groups/', {
            'name': 'Another group', 'inviteCode': '0000000000',
        }, format='json')
        self.assertEqual(response.status_code, 201)
        code = response.data['inviteCode']
        self.assertNotEqual(code, '0000000000')
        response = self.client.patch(f"/api/groups/{response.data['id']}/", {
            'inviteCode': self.group.inviteCode,
        }, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['inviteCode'], code)


class GroupMemberRemovalTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.owner = User.objects.create_user(username='group-owner')
        cls.member = User.objects.create_user(username='group-member')
        cls.other = User.objects.create_user(username='other-member')
        cls.outsider = User.objects.create_user(username='outsider')
        cls.group = Group.objects.create(name='Our group', owner=cls.owner)
        cls.other_group = Group.objects.create(name='Other group', owner=cls.member)
        for user in [cls.owner, cls.member, cls.other]:
            GroupMember.objects.create(user=user, group=cls.group)
        GroupMember.objects.create(user=cls.member, group=cls.other_group)
        cls.owner_post = Post.objects.create(author=cls.owner, group=cls.group, content='Owner moment')
        cls.member_post = Post.objects.create(author=cls.member, group=cls.group, content='Member moment')

    def setUp(self):
        self.client.force_authenticate(user=self.owner)
        self.member_url = f'/api/groups/{self.group.id}/members/{self.member.id}/'

    def test_group_creator_is_owner_and_clients_cannot_choose_another_owner(self):
        response = self.client.post('/api/groups/', {'name': 'New group', 'owner': self.member.id}, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['owner'], self.owner.id)
        self.assertTrue(GroupMember.objects.filter(group_id=response.data['id'], user=self.owner).exists())
        self.client.force_authenticate(user=self.member)
        response = self.client.patch(f'/api/groups/{self.group.id}/', {'owner': self.member.id}, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['owner'], self.owner.id)
        self.group.refresh_from_db()
        self.assertEqual(self.group.owner, self.owner)

    def test_owner_can_remove_a_member_and_the_updated_list_persists(self):
        response = self.client.delete(self.member_url)
        self.assertEqual(response.status_code, 204)
        self.assertFalse(GroupMember.objects.filter(group=self.group, user=self.member).exists())
        members = self.client.get(f'/api/groups/{self.group.id}/').data['members']
        self.assertNotIn(self.member.id, [member['id'] for member in members])
        self.assertTrue(GroupMember.objects.filter(group=self.group, user=self.owner).exists())
        self.assertTrue(GroupMember.objects.filter(group=self.group, user=self.other).exists())

    def test_removal_preserves_the_account_posts_and_other_group_memberships(self):
        self.client.delete(self.member_url)
        self.assertTrue(User.objects.filter(pk=self.member.id).exists())
        self.assertTrue(Post.objects.filter(pk=self.member_post.id).exists())
        self.assertTrue(GroupMember.objects.filter(group=self.other_group, user=self.member).exists())
        self.client.force_authenticate(user=self.member)
        self.assertEqual(self.client.get(f'/api/groups/{self.group.id}/').status_code, 404)
        self.assertEqual(self.client.get(f'/api/groups/{self.group.id}/posts/').status_code, 404)
        self.assertEqual(self.client.get(f'/api/groups/{self.group.id}/notifications/').status_code, 404)
        self.assertEqual(self.client.get(f'/api/posts/{self.owner_post.id}/').status_code, 404)
        self.assertEqual(self.client.get(f'/api/groups/{self.other_group.id}/').status_code, 200)
        self.assertEqual([group['id'] for group in self.client.get('/api/groups/').data], [self.other_group.id])

    def test_ordinary_members_cannot_remove_other_members_or_the_owner(self):
        self.client.force_authenticate(user=self.member)
        for user in [self.other, self.owner]:
            with self.subTest(user=user.username):
                response = self.client.delete(f'/api/groups/{self.group.id}/members/{user.id}/')
                self.assertEqual(response.status_code, 403)
                self.assertTrue(GroupMember.objects.filter(group=self.group, user=user).exists())

    def test_owner_cannot_remove_themselves(self):
        response = self.client.delete(f'/api/groups/{self.group.id}/members/{self.owner.id}/')
        self.assertEqual(response.status_code, 400)
        self.assertTrue(GroupMember.objects.filter(group=self.group, user=self.owner).exists())

    def test_nonmembers_and_unauthenticated_users_cannot_remove_members(self):
        self.client.force_authenticate(user=self.outsider)
        self.assertEqual(self.client.delete(self.member_url).status_code, 404)
        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.delete(self.member_url).status_code, 401)
        self.assertTrue(GroupMember.objects.filter(group=self.group, user=self.member).exists())

    def test_missing_member_returns_not_found_without_changing_membership(self):
        self.assertEqual(self.client.delete(f'/api/groups/{self.group.id}/members/{self.outsider.id}/').status_code, 404)
        self.assertEqual(self.group.members.count(), 3)

    def test_removing_a_member_twice_returns_not_found(self):
        self.assertEqual(self.client.delete(self.member_url).status_code, 204)
        self.assertEqual(self.client.delete(self.member_url).status_code, 404)

    def test_members_can_still_leave_and_owner_stays_the_same(self):
        self.client.force_authenticate(user=self.member)
        self.assertEqual(self.client.delete(f'/api/groups/{self.group.id}/members/me/').status_code, 204)
        self.group.refresh_from_db()
        self.assertEqual(self.group.owner, self.owner)
        self.assertFalse(GroupMember.objects.filter(group=self.group, user=self.member).exists())

    def test_owner_can_still_leave_and_next_member_becomes_owner(self):
        self.assertEqual(self.client.delete(f'/api/groups/{self.group.id}/members/me/').status_code, 204)
        self.group.refresh_from_db()
        self.assertEqual(self.group.owner, self.member)
        self.client.force_authenticate(user=self.member)
        self.assertEqual(self.client.delete(f'/api/groups/{self.group.id}/members/{self.other.id}/').status_code, 204)

    def test_empty_group_can_be_rejoined_with_a_new_owner(self):
        group = Group.objects.create(name='Solo group', owner=self.owner)
        GroupMember.objects.create(group=group, user=self.owner)
        self.assertEqual(self.client.delete(f'/api/groups/{group.id}/members/me/').status_code, 204)
        group.refresh_from_db()
        self.assertIsNone(group.owner)
        self.client.force_authenticate(user=self.member)
        response = self.client.post('/api/groups/join/', {'inviteCode': group.inviteCode}, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['owner'], self.member.id)

    def test_existing_groups_get_the_earliest_remaining_member_as_owner(self):
        legacy = Group.objects.create(name='Existing group')
        GroupMember.objects.create(group=legacy, user=self.other)
        earlier = GroupMember.objects.create(group=legacy, user=self.member)
        GroupMember.objects.filter(pk=earlier.pk).update(joinedAt=parse_datetime('2026-01-01T12:00:00Z'))
        empty = Group.objects.create(name='Empty group')
        import_module('api.migrations.0013_group_owner').assign_group_owners(apps, None)
        legacy.refresh_from_db()
        empty.refresh_from_db()
        self.group.refresh_from_db()
        self.assertEqual(legacy.owner, self.member)
        self.assertEqual(self.group.owner, self.owner)
        self.assertIsNone(empty.owner)


class JoinNotificationTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.member = User.objects.create_user(username='member')
        cls.muted = User.objects.create_user(username='muted')
        cls.joiner = User.objects.create_user(username='newmember')
        cls.outsider = User.objects.create_user(username='outsider')
        cls.group = Group.objects.create(name='Our group')
        cls.other_group = Group.objects.create(name='Other group')
        GroupMember.objects.create(user=cls.member, group=cls.group)
        GroupMember.objects.create(user=cls.muted, group=cls.group, notificationsEnabled=False)
        GroupMember.objects.create(user=cls.member, group=cls.other_group)
        for user, device in [
            (cls.member, 'phone'), (cls.member, 'tablet'), (cls.muted, 'phone'),
            (cls.joiner, 'phone'), (cls.outsider, 'phone'),
        ]:
            PushToken.objects.create(user=user, token=f'ExpoPushToken[{user.username}-{device}]')

    def setUp(self):
        self.client.force_authenticate(user=self.member)
        self.settings_url = f'/api/groups/{self.group.id}/notifications/'
        self.token_url = '/api/notifications/push-token/'
        patcher = patch('api.notifications.urlopen')
        self.urlopen = patcher.start()
        self.addCleanup(patcher.stop)
        self.urlopen.return_value.__enter__.return_value.read.return_value = b'{"data": []}'

    def join(self):
        self.client.force_authenticate(user=self.joiner)
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.post('/api/groups/join/', {'inviteCode': self.group.inviteCode}, format='json')
        self.assertEqual(response.status_code, 200)
        return response

    def test_join_notifies_only_existing_enabled_members_on_each_device(self):
        self.join()
        self.urlopen.assert_called_once()
        request = self.urlopen.call_args.args[0]
        self.assertEqual(request.full_url, 'https://exp.host/--/api/v2/push/send')
        messages = json.loads(request.data)
        self.assertEqual({message['to'] for message in messages}, {
            'ExpoPushToken[member-phone]', 'ExpoPushToken[member-tablet]',
        })
        for message in messages:
            self.assertEqual(message['body'], 'newmember joined Our group')
            self.assertEqual(message['channelId'], 'group-joins')

    def test_repeated_join_does_not_send_another_notification(self):
        self.join()
        self.join()
        self.urlopen.assert_called_once()

    def test_notifications_are_sent_only_after_membership_commits(self):
        self.client.force_authenticate(user=self.joiner)
        with self.captureOnCommitCallbacks(execute=False) as callbacks:
            response = self.client.post('/api/groups/join/', {'inviteCode': self.group.inviteCode}, format='json')
            self.assertEqual(response.status_code, 200)
            self.urlopen.assert_not_called()
        self.assertEqual(len(callbacks), 1)

    def test_opt_out_persists_and_prevents_delivery_without_muting_other_groups(self):
        self.assertEqual(self.client.get(self.settings_url).data, {'notificationsEnabled': True})
        response = self.client.patch(self.settings_url, {'notificationsEnabled': False}, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.client.get(self.settings_url).data, {'notificationsEnabled': False})
        self.assertTrue(GroupMember.objects.get(user=self.member, group=self.other_group).notificationsEnabled)
        self.join()
        self.urlopen.assert_not_called()

    def test_turning_notifications_back_on_restores_delivery(self):
        self.client.patch(self.settings_url, {'notificationsEnabled': False}, format='json')
        self.assertEqual(self.client.patch(self.settings_url, {'notificationsEnabled': True}, format='json').status_code, 200)
        self.join()
        self.urlopen.assert_called_once()

    def test_former_members_receive_no_join_notification(self):
        GroupMember.objects.filter(user=self.member, group=self.group).delete()
        self.join()
        self.urlopen.assert_not_called()

    def test_settings_are_private_to_the_requesting_membership(self):
        self.client.patch(self.settings_url, {'notificationsEnabled': False}, format='json')
        self.client.force_authenticate(user=self.muted)
        self.client.patch(self.settings_url, {'notificationsEnabled': True}, format='json')
        self.assertFalse(GroupMember.objects.get(user=self.member, group=self.group).notificationsEnabled)
        self.assertTrue(GroupMember.objects.get(user=self.muted, group=self.group).notificationsEnabled)
        self.client.force_authenticate(user=self.outsider)
        self.assertEqual(self.client.get(self.settings_url).status_code, 404)
        self.assertEqual(self.client.patch(self.settings_url, {'notificationsEnabled': True}, format='json').status_code, 404)

    def test_notification_endpoints_require_authentication(self):
        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.get(self.settings_url).status_code, 401)
        self.assertEqual(self.client.patch(self.settings_url, {'notificationsEnabled': False}, format='json').status_code, 401)
        self.assertEqual(self.client.post(self.token_url, {'token': 'ExpoPushToken[device]'}, format='json').status_code, 401)

    def test_invalid_notification_preferences_leave_settings_unchanged(self):
        for payload in [{}, {'notificationsEnabled': None}, {'notificationsEnabled': 'invalid'}]:
            with self.subTest(payload=payload):
                self.assertEqual(self.client.patch(self.settings_url, payload, format='json').status_code, 400)
        self.assertTrue(GroupMember.objects.get(user=self.member, group=self.group).notificationsEnabled)

    def test_registering_a_device_is_idempotent_and_accepts_both_expo_token_formats(self):
        for token in ['ExpoPushToken[new-device]', 'ExponentPushToken[old-format]']:
            for _ in range(2):
                self.assertEqual(self.client.post(self.token_url, {'token': token}, format='json').status_code, 204)
            self.assertEqual(PushToken.objects.filter(token=token, user=self.member).count(), 1)

    def test_invalid_push_tokens_are_rejected(self):
        for token in ['', 'invalid', 'ExpoPushToken[]', 'ExpoPushToken[with spaces]', 'ExpoPushToken[valid]\ninvalid']:
            with self.subTest(token=token):
                self.assertEqual(self.client.post(self.token_url, {'token': token}, format='json').status_code, 400)

    def test_device_token_follows_the_signed_in_account(self):
        self.client.force_authenticate(user=self.outsider)
        token = 'ExpoPushToken[member-phone]'
        self.assertEqual(self.client.post(self.token_url, {'token': token}, format='json').status_code, 204)
        self.assertEqual(PushToken.objects.get(token=token).user, self.outsider)
        self.assertTrue(PushToken.objects.filter(token='ExpoPushToken[member-tablet]', user=self.member).exists())

    def test_logout_stops_notifications_for_the_signed_out_account(self):
        self.assertEqual(self.client.post('/api/auth/logout/').status_code, 204)
        self.assertFalse(PushToken.objects.filter(user=self.member).exists())
        self.assertTrue(PushToken.objects.filter(user=self.outsider).exists())
        self.join()
        self.urlopen.assert_not_called()

    def test_push_service_failure_does_not_prevent_joining(self):
        self.urlopen.side_effect = URLError('Unavailable')
        with self.assertLogs('api.notifications', level='ERROR'):
            self.join()
        self.assertTrue(GroupMember.objects.filter(user=self.joiner, group=self.group).exists())

    def test_unregistered_devices_are_removed_without_removing_other_devices(self):
        self.urlopen.return_value.__enter__.return_value.read.return_value = json.dumps({'data': [
            {'status': 'error', 'details': {'error': 'DeviceNotRegistered'}}, {'status': 'ok'},
        ]}).encode()
        self.join()
        messages = json.loads(self.urlopen.call_args.args[0].data)
        self.assertFalse(PushToken.objects.filter(token=messages[0]['to']).exists())
        self.assertTrue(PushToken.objects.filter(token=messages[1]['to']).exists())

    def test_large_groups_are_sent_in_batches_within_expo_limits(self):
        PushToken.objects.bulk_create([
            PushToken(user=self.member, token=f'ExpoPushToken[extra-{index}]') for index in range(99)
        ])
        self.join()
        batches = [json.loads(call.args[0].data) for call in self.urlopen.call_args_list]
        self.assertEqual([len(batch) for batch in batches], [100, 1])

    def test_in_app_alerts_work_without_any_registered_phone(self):
        PushToken.objects.all().delete()
        baseline = self.client.get('/api/notifications/').data
        self.assertEqual(baseline, {'notifications': [], 'cursor': 0})
        self.join()
        self.client.force_authenticate(user=self.member)
        response = self.client.get('/api/notifications/', {'after': baseline['cursor']})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data['notifications']), 1)
        self.assertEqual(response.data['notifications'][0]['message'], 'newmember joined Our group')
        self.assertEqual(response.data['cursor'], response.data['notifications'][0]['id'])
        self.urlopen.assert_not_called()

    def test_opening_the_feed_starts_after_existing_alerts(self):
        self.join()
        self.client.force_authenticate(user=self.member)
        response = self.client.get('/api/notifications/')
        self.assertEqual(response.data['notifications'], [])
        self.assertEqual(response.data['cursor'], JoinNotification.objects.get(membership__user=self.member).id)

    def test_cursor_prevents_repeating_delivered_alerts(self):
        self.join()
        self.client.force_authenticate(user=self.member)
        first = self.client.get('/api/notifications/', {'after': 0}).data
        self.assertEqual(len(first['notifications']), 1)
        next_feed = self.client.get('/api/notifications/', {'after': first['cursor']}).data
        self.assertEqual(next_feed, {'notifications': [], 'cursor': first['cursor']})

    def test_repeated_joins_create_only_one_in_app_alert(self):
        self.join()
        self.join()
        self.assertEqual(JoinNotification.objects.filter(membership__user=self.member).count(), 1)

    def test_in_app_alerts_exclude_muted_members_joiners_and_outsiders(self):
        self.join()
        for user in [self.muted, self.joiner, self.outsider]:
            with self.subTest(user=user.username):
                self.client.force_authenticate(user=user)
                self.assertEqual(self.client.get('/api/notifications/', {'after': 0}).data['notifications'], [])

    def test_in_app_feed_only_returns_the_authenticated_members_alerts(self):
        membership = GroupMember.objects.get(user=self.member, group=self.group)
        other_membership = GroupMember.objects.get(user=self.muted, group=self.group)
        own = JoinNotification.objects.create(membership=membership, message='Own alert')
        JoinNotification.objects.create(membership=other_membership, message='Another member alert')
        response = self.client.get('/api/notifications/', {'after': 0, 'user': self.muted.id})
        self.assertEqual(response.data['notifications'], [{'id': own.id, 'message': 'Own alert'}])

    def test_muting_discards_pending_alerts_so_reenabling_does_not_replay_them(self):
        self.join()
        self.client.force_authenticate(user=self.member)
        self.assertEqual(self.client.patch(self.settings_url, {'notificationsEnabled': False}, format='json').status_code, 200)
        self.assertFalse(JoinNotification.objects.filter(membership__user=self.member).exists())
        self.client.patch(self.settings_url, {'notificationsEnabled': True}, format='json')
        self.assertEqual(self.client.get('/api/notifications/', {'after': 0}).data['notifications'], [])

    def test_feed_skips_disabled_alerts_and_still_advances_the_cursor(self):
        membership = GroupMember.objects.get(user=self.muted, group=self.group)
        alert = JoinNotification.objects.create(membership=membership, message='Muted alert')
        self.client.force_authenticate(user=self.muted)
        self.assertEqual(self.client.get('/api/notifications/', {'after': 0}).data, {
            'notifications': [], 'cursor': alert.id,
        })

    def test_leaving_a_group_removes_its_pending_alerts(self):
        self.join()
        GroupMember.objects.filter(user=self.member, group=self.group).delete()
        self.client.force_authenticate(user=self.member)
        self.assertEqual(self.client.get('/api/notifications/', {'after': 0}).data['notifications'], [])
        self.assertFalse(JoinNotification.objects.filter(membership__user=self.member).exists())

    def test_rolled_back_joins_create_no_alerts(self):
        self.client.force_authenticate(user=self.joiner)
        with self.assertRaises(RuntimeError):
            with transaction.atomic():
                response = self.client.post('/api/groups/join/', {'inviteCode': self.group.inviteCode}, format='json')
                self.assertEqual(response.status_code, 200)
                self.assertTrue(JoinNotification.objects.filter(membership__user=self.member).exists())
                raise RuntimeError('Rollback')
        self.assertFalse(JoinNotification.objects.exists())
        self.assertFalse(GroupMember.objects.filter(user=self.joiner, group=self.group).exists())

    def test_feed_requires_authentication_and_validates_cursors(self):
        for after in ['invalid', '', '-1', '1.5', '9223372036854775808']:
            with self.subTest(after=after):
                self.assertEqual(self.client.get('/api/notifications/', {'after': after}).status_code, 400)
        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.get('/api/notifications/').status_code, 401)

    def test_feed_delivers_large_batches_in_order_without_skipping_alerts(self):
        membership = GroupMember.objects.get(user=self.member, group=self.group)
        JoinNotification.objects.bulk_create([
            JoinNotification(membership=membership, message=f'Join {index}') for index in range(51)
        ])
        first = self.client.get('/api/notifications/', {'after': 0}).data
        self.assertEqual(len(first['notifications']), 50)
        self.assertEqual(first['notifications'][0]['message'], 'Join 0')
        self.assertEqual(first['notifications'][-1]['message'], 'Join 49')
        second = self.client.get('/api/notifications/', {'after': first['cursor']}).data
        self.assertEqual([alert['message'] for alert in second['notifications']], ['Join 50'])
        self.assertGreater(second['cursor'], first['cursor'])

    def test_in_app_alerts_survive_a_push_service_failure(self):
        self.urlopen.side_effect = URLError('Unavailable')
        with self.assertLogs('api.notifications', level='ERROR'):
            self.join()
        self.client.force_authenticate(user=self.member)
        feed = self.client.get('/api/notifications/', {'after': 0}).data
        self.assertEqual([alert['message'] for alert in feed['notifications']], ['newmember joined Our group'])


@override_settings(AWS_S3_BUCKET='media-test-bucket', AWS_REGION='us-east-1')
class ProfilePictureStorageTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.owner = User.objects.create_user(username='picture-owner')
        cls.other = User.objects.create_user(username='picture-other')

    def setUp(self):
        self.client.force_authenticate(user=self.owner)
        self.key = f'profile-pictures/{self.owner.id}/old.png'
        self.url = f'https://media-test-bucket.s3.us-east-1.amazonaws.com/{self.key}'
        self.profile = Profile.objects.create(user=self.owner, profilePicUrl=self.url)
        self.s3 = Mock()
        storage_patch = patch('api.storage.get_s3_client', return_value=self.s3)
        view_patch = patch('api.views.profile.get_s3_client', return_value=self.s3)
        storage_patch.start()
        view_patch.start()
        self.addCleanup(storage_patch.stop)
        self.addCleanup(view_patch.stop)

    def image(self):
        return SimpleUploadedFile('picture.png', b'picture', content_type='image/png')

    def test_replacing_picture_deletes_old_s3_file_after_commit(self):
        with self.captureOnCommitCallbacks(execute=False) as callbacks:
            response = self.client.post('/api/profile/picture/', {'image': self.image()}, format='multipart')
        self.assertEqual(response.status_code, 200)
        self.profile.refresh_from_db()
        self.assertNotEqual(self.profile.profilePicUrl, self.url)
        self.s3.delete_object.assert_not_called()
        self.assertEqual(len(callbacks), 1)
        callbacks[0]()
        self.s3.delete_object.assert_called_once_with(Bucket='media-test-bucket', Key=self.key)

    def test_clearing_or_changing_picture_url_deletes_the_previous_owned_file(self):
        for previous in [
            self.url,
            f'https://media-test-bucket.s3.amazonaws.com/{self.key}',
            f'https://s3.us-east-1.amazonaws.com/media-test-bucket/{self.key}',
            f'https://s3.amazonaws.com/media-test-bucket/{self.key}',
        ]:
            for replacement in ['', 'https://example.com/new-picture.png']:
                with self.subTest(previous=previous, replacement=replacement):
                    Profile.objects.filter(pk=self.profile.pk).update(profilePicUrl=previous)
                    self.s3.reset_mock()
                    with self.captureOnCommitCallbacks(execute=False) as callbacks:
                        response = self.client.patch('/api/profile/', {'profilePicUrl': replacement}, format='json')
                    self.assertEqual(response.status_code, 200)
                    self.s3.delete_object.assert_not_called()
                    for callback in callbacks:
                        callback()
                    self.s3.delete_object.assert_called_once_with(Bucket='media-test-bucket', Key=self.key)
                    self.profile.refresh_from_db()
                    self.assertEqual(self.profile.profilePicUrl, replacement)

    def test_unchanged_picture_and_unrelated_profile_edits_keep_the_file(self):
        for payload in [{'profilePicUrl': self.url}, {'displayName': 'Updated Name'}]:
            with self.captureOnCommitCallbacks(execute=True):
                response = self.client.patch('/api/profile/', payload, format='json')
            self.assertEqual(response.status_code, 200)
        self.s3.delete_object.assert_not_called()

    def test_cleanup_never_deletes_another_users_file_or_an_untrusted_url(self):
        for previous in [
            f'https://media-test-bucket.s3.us-east-1.amazonaws.com/profile-pictures/{self.other.id}/old.png',
            f'https://media-test-bucket.s3.us-east-1.amazonaws.com/post-media/{self.owner.id}/old.png',
            f'https://media-test-bucket.s3.example.com/{self.key}',
            f'https://s3.example.com/media-test-bucket/{self.key}',
            f'https://other-bucket.s3.us-east-1.amazonaws.com/{self.key}',
            f'https://media-test-bucket.s3.us-east-1.amazonaws.com/profile-pictures/{self.owner.id}/../other.png',
            'https://example.com/external-picture.png',
        ]:
            with self.subTest(previous=previous):
                Profile.objects.filter(pk=self.profile.pk).update(profilePicUrl=previous)
                with self.captureOnCommitCallbacks(execute=True):
                    response = self.client.patch('/api/profile/', {'profilePicUrl': ''}, format='json')
                self.assertEqual(response.status_code, 200)
        self.s3.delete_object.assert_not_called()

    def test_failed_database_save_deletes_new_upload_and_preserves_old_picture(self):
        from rest_framework.exceptions import APIException

        with patch('api.models.profile.Profile.save', side_effect=APIException('Could not save picture.')):
            with self.captureOnCommitCallbacks(execute=True):
                response = self.client.post('/api/profile/picture/', {'image': self.image()}, format='multipart')
        self.assertEqual(response.status_code, 500)
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.profilePicUrl, self.url)
        new_key = self.s3.upload_fileobj.call_args.args[2]
        self.assertNotEqual(new_key, self.key)
        self.s3.delete_object.assert_called_once_with(Bucket='media-test-bucket', Key=new_key)

    def test_rolled_back_profile_change_keeps_the_old_s3_file(self):
        with self.captureOnCommitCallbacks(execute=True):
            with self.assertRaises(RuntimeError):
                with transaction.atomic():
                    response = self.client.patch('/api/profile/', {'profilePicUrl': ''}, format='json')
                    self.assertEqual(response.status_code, 200)
                    raise RuntimeError('Roll back the profile change.')
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.profilePicUrl, self.url)
        self.s3.delete_object.assert_not_called()

    def test_failed_upload_keeps_old_picture(self):
        from botocore.exceptions import ClientError

        self.s3.upload_fileobj.side_effect = ClientError({'Error': {'Code': 'AccessDenied'}}, 'PutObject')
        response = self.client.post('/api/profile/picture/', {'image': self.image()}, format='multipart')
        self.assertEqual(response.status_code, 500)
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.profilePicUrl, self.url)
        self.s3.delete_object.assert_not_called()

    def test_stale_profile_edit_preserves_the_current_picture(self):
        from .serializers.profile import ProfileSerializer

        new_url = self.url.replace('old.png', 'current.png')
        Profile.objects.filter(pk=self.profile.pk).update(profilePicUrl=new_url)
        serializer = ProfileSerializer(self.profile, data={'bio': 'Updated bio'}, partial=True)
        self.assertTrue(serializer.is_valid(), serializer.errors)
        with self.captureOnCommitCallbacks(execute=True):
            serializer.save()
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.profilePicUrl, new_url)
        self.s3.delete_object.assert_not_called()


class UserPersistenceTests(APITestCase):
    def test_registration_saves_user_and_profile_and_allows_login(self):
        password = 'moment-passphrase-2026'
        response = self.client.post('/api/auth/register/', {
            'username': 'newuser',
            'email': 'newuser@example.com',
            'password': password,
            'confirmPassword': password,
            'displayName': 'New User',
        }, format='json')
        self.assertEqual(response.status_code, 201)
        user = User.objects.get(username='newuser')
        self.assertEqual(user.email, 'newuser@example.com')
        self.assertNotEqual(user.password, password)
        self.assertTrue(user.check_password(password))
        self.assertEqual(Profile.objects.get(user=user).displayName, 'New User')

        client = APIClient()
        response = client.post('/api/auth/login/', {
            'identifier': 'newuser', 'password': password,
        }, format='json')
        self.assertEqual(response.status_code, 200)
        client.credentials(HTTP_AUTHORIZATION=f"Token {response.data['token']}")
        self.assertEqual(client.get('/api/auth/me/').data['id'], user.id)
        response = client.patch('/api/profile/', {'bio': 'Saved profile'}, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(Profile.objects.get(user=user).bio, 'Saved profile')
