#!/bin/bash
# Uso: ./vbe.sh x y  -> traz o editor do VBA para frente, confere que é o Excel e clica.
osascript -e 'tell application "Microsoft Excel" to activate' -e 'delay 0.5' -e 'tell application "System Events" to tell process "Microsoft Excel" to perform action "AXRaise" of (first window whose name starts with "Microsoft Visual Basic")' >/dev/null 2>&1
sleep 0.5
f=$(osascript -e 'tell application "System Events" to get name of first application process whose frontmost is true')
if [ "$f" != "Microsoft Excel" ]; then echo "NAO CLIQUEI: frente=$f"; exit 1; fi
./clique "$1" "$2" ${3:-1}
