#!/bin/bash
janelas() { osascript -e 'tell application "System Events" to tell process "Microsoft Excel" to get name of every window' 2>/dev/null; }
osascript -e 'tell application "Microsoft Excel" to activate' >/dev/null; sleep 0.3
case "$(janelas)" in ,*|*", ,"*|*Refer*) echo "ha janela modal aberta antes; fechando"; osascript -e 'tell application "System Events" to tell process "Microsoft Excel" to click button "OK" of (first window whose name is "")'; sleep 0.8;; esac
osascript -e 'tell application "System Events" to tell process "Microsoft Excel" to perform action "AXRaise" of (first window whose name starts with "Microsoft Visual Basic")' >/dev/null 2>&1; sleep 0.4
(osascript -e 'tell application "System Events" to tell process "Microsoft Excel" to click menu item "Compilar VBAProject" of menu "Depurar" of menu bar 1' >/dev/null 2>&1 &)
sleep 3.5
osascript -e 'tell application "Microsoft Excel" to activate' >/dev/null; sleep 0.3
case "$(janelas)" in
  ,*|*", ,"*) screencapture -x -R 712,215,288,260 /tmp/aviso.png; echo "ERRO (aviso em /tmp/aviso.png)"; osascript -e 'tell application "System Events" to tell process "Microsoft Excel" to click button "OK" of (first window whose name is "")'; sleep 0.8; janelas;;
  *) echo "COMPILOU SEM ERRO";;
esac
