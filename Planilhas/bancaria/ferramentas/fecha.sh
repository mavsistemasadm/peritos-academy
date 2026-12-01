#!/bin/zsh
# fecha sem salvar a pasta de nome $1 (pelo índice)
osascript -e 'on run a' -e 'tell application "Microsoft Excel"' -e 'repeat with i from (count of workbooks) to 1 by -1' -e 'if name of workbook i is item 1 of a then close workbook i saving no' -e 'end repeat' -e 'end tell' -e 'end run' "$1"
