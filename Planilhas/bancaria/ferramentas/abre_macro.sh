#!/bin/zsh
# abre $1 (copiado para a pasta de teste, a não ser com $2) e clica Habilitar Macros quando o pedido aparecer
D=$(cd "$(dirname $0)"; pwd)
C=~/Library/Containers/com.microsoft.Excel/Data/teste-planilha-bancaria
n=$(basename $1); [ -n "$2" ] || cp "$1" $C/$n
(osascript -e "tell application \"Microsoft Excel\" to open (POSIX file \"$C/$n\")" >/dev/null 2>&1 &)
dlg() { osascript -e 'tell application "System Events" to tell process "Microsoft Excel"' -e 'set r to ""' -e 'repeat with w in (windows whose name is "")' -e 'try' -e 'set r to r & ((value of static texts of w) as string)' -e 'end try' -e 'end repeat' -e 'return r' -e 'end tell' 2>/dev/null; }
for i in {1..40}; do
  sleep 1
  case "$(dlg)" in *"contém macros"*)
    osascript -e 'tell application "System Events" to tell process "Microsoft Excel" to click button "Habilitar Macros" of (first window whose name is "")' >/dev/null 2>&1
    sleep 1.5
    case "$(dlg)" in *"contém macros"*) osascript -e 'tell application "Microsoft Excel" to activate'; sleep 0.5; "$D/clique" 854 484;; esac
    break;;
  esac
done
sleep 5
