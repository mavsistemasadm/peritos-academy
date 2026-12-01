#!/bin/zsh
osascript -e 'tell application "Microsoft Excel"' -e 'set r to ""' -e 'repeat with i from 1 to (count of workbooks)' -e 'set r to r & (name of workbook i) & linefeed' -e 'end repeat' -e 'return r' -e 'end tell'
