from .models.group import GroupMemberPermission

ALL_PERMISSIONS = [key for key, _ in GroupMemberPermission.CHOICES]


def get_group_permissions(group, user):
    if group.owner_id == user.id:
        return list(ALL_PERMISSIONS)
    return list(
        GroupMemberPermission.objects.filter(member__group=group, member__user=user)
        .values_list('permission', flat=True)
    )


def has_group_permission(group, user, permission):
    return permission in get_group_permissions(group, user)