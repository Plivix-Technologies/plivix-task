#!/bin/bash
set -e

python manage.py run_all "wait_for_db $1" "migrate $1"
