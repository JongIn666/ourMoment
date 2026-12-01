from rest_framework import serializers


class PushTokenSerializer(serializers.Serializer):
    token = serializers.RegexField(r'^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$', max_length=255)


class GroupNotificationsSerializer(serializers.Serializer):
    notificationsEnabled = serializers.BooleanField()
