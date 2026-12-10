from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from ..models.group import GroupMember
from ..models.auth_session import AuthSession
from ..models.notification import JoinNotification, PushToken
from ..serializers.notification import (
    GroupNotificationsSerializer,
    JoinNotificationSerializer,
    NotificationFeedSerializer,
    PushTokenSerializer,
)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def push_token(request):
    serializer = PushTokenSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    PushToken.objects.update_or_create(
        token=serializer.validated_data['token'],
        defaults={
            'user': request.user,
            'session': request.auth if isinstance(request.auth, AuthSession) else None,
        },
    )
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['GET', 'PATCH'])
@permission_classes([IsAuthenticated])
def group_notifications(request, group_id):
    membership = get_object_or_404(GroupMember, group_id=group_id, user=request.user)
    if request.method == 'PATCH':
        serializer = GroupNotificationsSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        membership.notificationsEnabled = serializer.validated_data['notificationsEnabled']
        membership.save(update_fields=['notificationsEnabled'])
        if not membership.notificationsEnabled:
            JoinNotification.objects.filter(membership=membership).delete()
    return Response({'notificationsEnabled': membership.notificationsEnabled})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def join_notifications(request):
    serializer = NotificationFeedSerializer(data=request.query_params.dict())
    serializer.is_valid(raise_exception=True)
    notifications = JoinNotification.objects.filter(membership__user=request.user)
    after = serializer.validated_data.get('after')
    if after is None:
        cursor = notifications.order_by('-id').values_list('id', flat=True).first() or 0
        return Response({'notifications': [], 'cursor': cursor})

    batch = list(notifications.filter(id__gt=after).select_related('membership').order_by('id')[:50])
    enabled = [notification for notification in batch if notification.membership.notificationsEnabled]
    return Response({
        'notifications': JoinNotificationSerializer(enabled, many=True).data,
        'cursor': batch[-1].id if batch else after,
    })
