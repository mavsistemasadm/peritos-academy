#!/bin/zsh
osascript -e 'tell application "Microsoft Excel" to quit saving no' >/dev/null 2>&1; sleep 5
pgrep -x "Microsoft Excel" >/dev/null && { pkill -x "Microsoft Excel"; sleep 3; }
open -a "Microsoft Excel"; sleep 10
osascript -e 'tell application "Microsoft Excel" to close every workbook saving no' >/dev/null 2>&1; sleep 1
