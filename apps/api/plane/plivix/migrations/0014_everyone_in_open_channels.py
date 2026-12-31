# SPDX-License-Identifier: AGPL-3.0-only

from django.db import migrations

GUEST = 5


def add_everyone(apps, schema_editor):
    """An open channel that was made after someone opened the chat did not get them, so they never heard of what was
    said there. It is unread for them now."""
    Channel = apps.get_model("plivix", "Channel")
    ChannelMember = apps.get_model("plivix", "ChannelMember")
    WorkspaceMember = apps.get_model("db", "WorkspaceMember")
    for channel in Channel.objects.filter(is_private=False, direct_key=None):
        team = WorkspaceMember.objects.filter(
            workspace_id=channel.workspace_id,
            is_active=True,
            deleted_at=None,
            member__is_bot=False,
            role__gt=GUEST,
        )
        ChannelMember.objects.bulk_create(
            [
                ChannelMember(channel=channel, user_id=user_id, last_read_at=channel.created_at)
                for user_id in team.values_list("member_id", flat=True)
            ],
            ignore_conflicts=True,
        )


class Migration(migrations.Migration):
    dependencies = [
        ("db", "0125_reset_project_deploy_board_identity"),
        ("plivix", "0013_chat_start_and_push_choices"),
    ]

    operations = [migrations.RunPython(add_everyone, migrations.RunPython.noop)]
