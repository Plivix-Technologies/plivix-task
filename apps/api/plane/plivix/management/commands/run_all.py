# SPDX-License-Identifier: AGPL-3.0-only

import shlex

from django.core.management import call_command
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = "Runs commands one after the other, and stops at the first that fails"

    # Those that wait for the database must be able to start without it
    requires_system_checks = []

    def add_arguments(self, parser):
        parser.add_argument("commands", nargs="+", help='Such as "migrate" "collectstatic --noinput"')

    def handle(self, *args, **options):
        for line in options["commands"]:
            name, *arguments = shlex.split(line)
            call_command(name, *arguments)
