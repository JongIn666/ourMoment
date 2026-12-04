from rest_framework import serializers

from ..models.notification import JoinNotification


class PushTokenSerializer(serializers.Serializer):
    token = serializers.RegexField(r'^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$', max_length=255)


class GroupNotificationsSerializer(serializers.Serializer):
    notificationsEnabled = serializers.BooleanField()


class JoinNotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = JoinNotification
        fields = ['id', 'message']


class NotificationFeedSerializer(serializers.Serializer):
    after = serializers.IntegerField(min_value=0, max_value=9223372036854775807, required=False)
