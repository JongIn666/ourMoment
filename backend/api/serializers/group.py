from rest_framework import serializers

from django.contrib.auth import get_user_model
from ..models.group import Group, GroupMemberPermission
from ..models.profile import Profile
from ..permission_utils import get_group_permissions

User = get_user_model()


class GroupMemberSerializer(serializers.ModelSerializer):
    profile = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'username', 'profile']

    def get_profile(self, user):
        try:
            profile = user.profile
        except Profile.DoesNotExist:
            return {
                'displayName': '',
                'profilePicUrl': '',
                'bio': '',
                'birthday': None,
                'showAge': False,
                'showBirthday': False,
            }

        return {
            'displayName': profile.displayName,
            'profilePicUrl': profile.profilePicUrl,
            'bio': profile.bio,
            'birthday': profile.birthday,
            'showAge': profile.showAge,
            'showBirthday': profile.showBirthday,
        }

class GroupSerializer(serializers.ModelSerializer):
    members = GroupMemberSerializer(many=True, read_only=True)
    description = serializers.CharField(max_length=200, allow_blank=True, required=False)
    reactionEmojis = serializers.ListField(read_only=True)
    myPermissions = serializers.SerializerMethodField()

    class Meta:
        model = Group
        fields = ['id', 'name', 'description', 'theme', 'owner', 'reactionEmojis', 'inviteCode', 'members', 'createdAt', 'myPermissions']
        read_only_fields = ['inviteCode', 'owner']

    def get_myPermissions(self, group):
        request = self.context.get('request')
        if request is None:
            return []
        return get_group_permissions(group, request.user)

    def validate_name(self, value):
        name = value.strip()
        if not name:
            raise serializers.ValidationError('Group name is required.')
        if not name.isascii() or not all(character.isalnum() or character == ' ' for character in name):
            raise serializers.ValidationError(
                'Group name can contain only letters, numbers, and spaces.'
            )
        return name


class JoinGroupSerializer(serializers.Serializer):
    inviteCode = serializers.CharField(min_length=10, max_length=10)

    def validate_inviteCode(self, value):
        return value.upper()


class GroupReactionEmojisSerializer(serializers.Serializer):
    reactionEmojis = serializers.ListField(
        child=serializers.CharField(max_length=16, allow_blank=False, trim_whitespace=True),
        min_length=1,
        max_length=20,
    )

    def validate_reactionEmojis(self, value):
        if len(set(value)) != len(value):
            raise serializers.ValidationError('Reaction emojis must not contain duplicates.')
        return value

class TransferOwnershipSerializer(serializers.Serializer):
    userId = serializers.IntegerField(min_value=1)

class MemberPermissionsSerializer(serializers.Serializer):
    permissions = serializers.ListField(
        child=serializers.ChoiceField(choices=GroupMemberPermission.CHOICES),
        allow_empty=True,
    )
