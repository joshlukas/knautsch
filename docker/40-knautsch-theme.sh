#!/bin/sh
# Runs before nginx starts: activate the selected theme, then keep watching for
# changes in the background.
set -e

knautsch-theme apply
knautsch-theme watch &
