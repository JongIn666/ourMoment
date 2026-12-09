from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status

from ..models.group import Group, GroupMember, GroupMemberPermission
from ..models.post import Post
from ..models.reaction import Reaction
from ..notifications import create_join_notifications, notify_group_join
from ..serializers import GroupSerializer
from ..permission_utils import has_group_permission
from ..serializers.group import GroupReactionEmojisSerializer, JoinGroupSerializer, MemberPermissionsSerializer, TransferOwnershipSerializer

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def group(request):
    if request.method == 'POST':
        serializer = GroupSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            created_group = serializer.save(owner=request.user)
            created_group.members.add(request.user)
        return Response(
            GroupSerializer(created_group).data,
            status=status.HTTP_201_CREATED,
        )

    user_groups = (
        Group.objects.filter(groupmember__user=request.user)
        .prefetch_related('members')
        .order_by('name')
        .distinct()
    )
    return Response(GroupSerializer(user_groups, many=True).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def join_group(request):
    serializer = JoinGroupSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    user_group = Group.objects.filter(inviteCode=serializer.validated_data['inviteCode']).first()
    if user_group is None:
        raise ValidationError({'inviteCode': 'Invalid invite code.'})
    with transaction.atomic():
        user_group = Group.objects.select_for_update().get(pk=user_group.pk)
        _, created = GroupMember.objects.get_or_create(user=request.user, group=user_group)
        if user_group.owner_id is None:
            user_group.owner_id = user_group.groupmember_set.order_by('joinedAt', 'id').values_list('user_id', flat=True).first()
            user_group.save(update_fields=['owner'])
        if created:
            create_join_notifications(user_group, request.user)
            transaction.on_commit(lambda: notify_group_join(user_group.id, request.user.id), robust=True)
    return Response(GroupSerializer(user_group).data)


@api_view(['GET', 'PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def group_detail(request, group_id):
    user_group = get_object_or_404(
        Group.objects.filter(groupmember__user=request.user).prefetch_related('members'),
        pk=group_id,
    )
    if request.method == 'PATCH':
        if 'theme' in request.data and user_group.owner_id != request.user.id:
            raise PermissionDenied('Only the group owner can change the group theme.')
        serializer = GroupSerializer(user_group, data=request.data, partial=True, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    if request.method == 'DELETE':
        user_group.delete()
        return Response(status=204)

    return Response(GroupSerializer(user_group, context={'request': request}).data)


@api_view(['GET', 'PATCH'])
@permission_classes([IsAuthenticated])
def group_reaction_emojis(request, group_id):
    user_group = get_object_or_404(
        Group.objects.filter(groupmember__user=request.user),
        pk=group_id,
    )

    if request.method == 'PATCH':
        if not has_group_permission(user_group, request.user, GroupMemberPermission.MANAGE_EMOJIS):
            raise PermissionDenied('You do not have permission to change custom emojis.')
        serializer = GroupReactionEmojisSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reaction_emojis = serializer.validated_data['reactionEmojis']
        removed_emojis = set(user_group.reactionEmojis) - set(reaction_emojis)

        with transaction.atomic():
            user_group.reactionEmojis = reaction_emojis
            user_group.save(update_fields=['reactionEmojis'])

            if removed_emojis:
                Reaction.objects.filter(
                    post__group=user_group,
                    emoji__in=removed_emojis,
                ).delete()

                for post in Post.objects.filter(group=user_group).only('id', 'reactionCounts'):
                    counts = dict(post.reactionCounts or {})
                    changed = False
                    for emoji in removed_emojis:
                        if emoji in counts:
                            del counts[emoji]
                            changed = True
                    if changed:
                        post.reactionCounts = counts
                        post.save(update_fields=['reactionCounts'])

    return Response({'reactionEmojis': user_group.reactionEmojis})


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def leave_group(request, group_id):
    with transaction.atomic():
        user_group = get_object_or_404(
            Group.objects.select_for_update().filter(groupmember__user=request.user),
            pk=group_id,
        )
        GroupMember.objects.filter(user=request.user, group=user_group).delete()
        if user_group.owner_id == request.user.id:
            user_group.owner_id = user_group.groupmember_set.order_by('joinedAt', 'id').values_list('user_id', flat=True).first()
            user_group.save(update_fields=['owner'])
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def remove_group_member(request, group_id, user_id):
    with transaction.atomic():
        user_group = get_object_or_404(
            Group.objects.select_for_update().filter(groupmember__user=request.user),
            pk=group_id,
        )
        if user_group.owner_id != request.user.id:
            raise PermissionDenied('Only the group owner can remove members.')
        if user_id == request.user.id:
            raise ValidationError('You cannot remove yourself from the group.')
        membership = get_object_or_404(GroupMember, group=user_group, user_id=user_id)
        membership.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def transfer_group_ownership(request, group_id):
    serializer = TransferOwnershipSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    new_owner_id = serializer.validated_data['userId']

    with transaction.atomic():
        user_group = get_object_or_404(
            Group.objects.select_for_update().filter(groupmember__user=request.user),
            pk=group_id,
        )
        if user_group.owner_id != request.user.id:
            raise PermissionDenied('Only the group owner can transfer ownership.')
        if new_owner_id == request.user.id:
            raise ValidationError({'userId': 'You already own this group.'})
        if not GroupMember.objects.filter(group=user_group, user_id=new_owner_id).exists():
            raise ValidationError({'userId': 'Choose a member of this group.'})
        user_group.owner_id = new_owner_id
        user_group.save(update_fields=['owner'])

    return Response(GroupSerializer(user_group, context={'request': request}).data)

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def group_permissions(request, group_id):
    user_group = get_object_or_404(Group.objects.filter(groupmember__user=request.user), pk=group_id)
    if user_group.owner_id != request.user.id:
        raise PermissionDenied('Only the group owner can view member permissions.')

    grants = {}
    for user_id, permission in GroupMemberPermission.objects.filter(
        member__group=user_group,
    ).values_list('member__user_id', 'permission'):
        grants.setdefault(user_id, []).append(permission)

    member_ids = user_group.groupmember_set.exclude(user_id=user_group.owner_id).values_list('user_id', flat=True)
    return Response({
        'available': [{'key': key, 'label': label} for key, label in GroupMemberPermission.CHOICES],
        'members': [{'userId': user_id, 'permissions': grants.get(user_id, [])} for user_id in member_ids],
    })


@api_view(['PUT'])
@permission_classes([IsAuthenticated])
def member_permissions(request, group_id, user_id):
    serializer = MemberPermissionsSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    wanted = set(serializer.validated_data['permissions'])

    with transaction.atomic():
        user_group = get_object_or_404(
            Group.objects.select_for_update().filter(groupmember__user=request.user),
            pk=group_id,
        )
        if user_group.owner_id != request.user.id:
            raise PermissionDenied('Only the group owner can change permissions.')
        if user_id == user_group.owner_id:
            raise ValidationError('The owner already has every permission.')
        membership = get_object_or_404(GroupMember, group=user_group, user_id=user_id)

        GroupMemberPermission.objects.filter(member=membership).exclude(permission__in=wanted).delete()
        for permission in wanted:
            GroupMemberPermission.objects.get_or_create(member=membership, permission=permission)

    return Response({'userId': user_id, 'permissions': sorted(wanted)})
