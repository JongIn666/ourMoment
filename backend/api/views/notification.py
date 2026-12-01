from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from ..models.group import GroupMember
from ..models.notification import PushToken
from ..serializers.notification import GroupNotificationsSerializer, PushTokenSerializer


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def push_token(request):
    serializer = PushTokenSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    PushToken.objects.update_or_create(
        token=serializer.validated_data['token'],
        defaults={'user': request.user},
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
    return Response({'notificationsEnabled': membership.notificationsEnabled})
