import json
import logging
from urllib.error import URLError
from urllib.request import Request, urlopen

from .models.group import GroupMember
from .models.notification import JoinNotification, PushToken


logger = logging.getLogger(__name__)


def create_join_notifications(group, user):
    recipients = GroupMember.objects.filter(group=group, notificationsEnabled=True).exclude(user=user)
    JoinNotification.objects.bulk_create([
        JoinNotification(membership=recipient, message=f'{user.username} joined {group.name}')
        for recipient in recipients
    ])


def notify_group_join(group_id, user_id):
    membership = GroupMember.objects.select_related('group', 'user').filter(
        group_id=group_id, user_id=user_id,
    ).first()
    if membership is None:
        return

    recipients = GroupMember.objects.filter(
        group_id=group_id, notificationsEnabled=True,
    ).exclude(user_id=user_id).values('user_id')
    tokens = list(PushToken.objects.filter(user_id__in=recipients).values_list('token', flat=True))
    body = f'{membership.user.username} joined {membership.group.name}'

    for start in range(0, len(tokens), 100):
        batch = tokens[start:start + 100]
        messages = [
            {'to': token, 'body': body, 'sound': 'default', 'channelId': 'group-joins'}
            for token in batch
        ]
        request = Request(
            'https://exp.host/--/api/v2/push/send',
            data=json.dumps(messages).encode(),
            headers={'Accept': 'application/json', 'Content-Type': 'application/json'},
            method='POST',
        )
        try:
            with urlopen(request, timeout=10) as response:
                payload = json.loads(response.read())
            for token, ticket in zip(batch, payload.get('data', [])):
                if ticket.get('details', {}).get('error') == 'DeviceNotRegistered':
                    PushToken.objects.filter(token=token).delete()
                elif ticket.get('status') == 'error':
                    logger.warning('Join notification rejected: %s', ticket.get('message', 'Unknown error'))
            if payload.get('errors'):
                logger.warning('Join notifications rejected by Expo.')
        except (URLError, OSError, ValueError):
            logger.exception('Could not send join notifications.')
