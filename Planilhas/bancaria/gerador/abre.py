"""Abre a cópia e responde: 'ok' (abriu) ou 'corrompido' (apareceu o aviso; clica Não)."""
import subprocess, time, sys
sys.path.insert(0, '.')
import excel
def tentar(arquivo):
    L = object.__new__(excel.Livro); L.nome = arquivo; L.caminho = excel.os.path.join(excel.Livro.PASTA, arquivo)
    excel.shutil.copy(arquivo, L.caminho)
    p = subprocess.Popen(['osascript', '-e', f'tell application "Microsoft Excel" to open (POSIX file "{L.caminho}")'])
    for _ in range(60):
        time.sleep(1)
        bt = subprocess.run(['osascript', '-e', 'tell application "System Events" to tell process "Microsoft Excel" to get name of every button of every window'], capture_output=True, text=True).stdout
        if 'Não' in bt and 'Sim' in bt:
            subprocess.run(['osascript', '-e', 'tell application "System Events" to tell process "Microsoft Excel" to click button "Não" of window 1'])
            p.wait(); return 'corrompido'
        if L._achar():
            p.wait(); L.fechar(); return 'ok'
    return 'tempo'
if __name__ == '__main__':
    print(tentar(sys.argv[1]))
