# SPDX-License-Identifier: AGPL-3.0-only

"""Sends a notification to the phones and browsers of people who want to hear about that kind of thing."""

import json
from collections import Counter
from concurrent.futures import ThreadPoolExecutor

from django.core.cache import cache

from plane.utils.exception_logger import log_exception

from .models import PushDevice, PushPreference
from .web_push import send

Kind = PushPreference.Kind

# From the fourth of one kind within these seconds, one message counts them instead of a new one for each
MANY = 3
MANY_WITHIN = 5 * 60
MANY_NAMES = {
    Kind.ASSIGNED: "tasks assigned to you",
    Kind.MENTIONS: "times you were mentioned",
    Kind.COMMENTS: "new comments",
    Kind.CHANGES: "changes to your tasks",
}


def who_wants(user_ids, choice):
    """The people who have this switch on: a kind, or `show_text`. Someone who never opened the settings has no row, and
    gets what is on by default."""
    user_ids = set(user_ids) - {None}
    preferences = PushPreference.objects.filter(created_by_id__in=user_ids)
    choices = dict(preferences.values_list("created_by_id", str(choice)))
    default = PushPreference._meta.get_field(str(choice)).default
    return {user_id for user_id in user_ids if choices.get(user_id, default)}


def _count(user_id, kind):
    key = f"plivix-push:{user_id}:{kind.value}"
    cache.add(key, 0, MANY_WITHIN)
    try:
        return cache.incr(key)
    except ValueError:  # It ran out between the two lines
        return 1


def _send_all(parcels):
    """Sends each device its message, and gives back who took one, once for each device. All at the same time: one that
    answers slowly must not keep the others waiting."""

    def try_one(parcel):
        device, data = parcel
        try:
            return send(device.endpoint, device.p256dh, device.auth, data)
        except Exception as e:
            # One phone that can't be reached must not stop the others
            log_exception(e)
            return None

    if not parcels:
        return Counter()
    with ThreadPoolExecutor(max_workers=16) as pool:
        answers = list(pool.map(try_one, parcels))
    results = [(device, ok) for (device, _), ok in zip(parcels, answers)]
    PushDevice.objects.filter(pk__in=[device.pk for device, ok in results if ok is False]).delete()
    return Counter(device.created_by_id for device, ok in results if ok)


def push(user_ids, kind, make):
    """`make` gets the person and returns title, body, url and tag. A phone shows it while it is locked, so what
    someone wrote is only in it for people who have `show_text` on."""
    messages = {}
    parcels = []
    devices = PushDevice.objects.filter(created_by_id__in=who_wants(user_ids, kind), created_by__is_active=True)
    for device in devices.select_related("created_by"):
        person = device.created_by
        if person.id not in messages:
            message = make(person)
            if kind in MANY_NAMES and (count := _count(person.id, kind)) > MANY:
                message = {
                    "title": "Plivix Tasks",
                    "body": f"{count} {MANY_NAMES[kind]}",
                    "url": f"/{message['url'].split('/')[1]}/notifications/",
                    "tag": f"many-{kind.value}",
                }
            messages[person.id] = json.dumps(message).encode()
        parcels.append((device, messages[person.id]))
    _send_all(parcels)


def push_now(user_ids, message):
    """Sends one message to every device of these people, and gives back how many took it for each person. It asks no
    switch: it is for what a person has to know."""
    data = json.dumps(message).encode()
    devices = PushDevice.objects.filter(created_by_id__in=user_ids, created_by__is_active=True)
    return _send_all([(device, data) for device in devices])
