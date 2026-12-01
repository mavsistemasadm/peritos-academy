import sys, time, subprocess; sys.path.insert(0, '.')
import abre, excel
L = object.__new__(excel.Livro); L.nome = 'pb-v24-teste.xlsx'; L.caminho = excel.os.path.join(excel.Livro.PASTA, L.nome)
excel.shutil.copy(L.nome, L.caminho)
p = subprocess.Popen(['osascript', '-e', f'tell application "Microsoft Excel" to open (POSIX file "{L.caminho}")'])
achou = None
for i in range(90):
    time.sleep(1)
    bt = subprocess.run(['osascript', '-e', 'tell application "System Events" to tell process "Microsoft Excel" to get {name, title} of every window'], capture_output=True, text=True).stdout.strip()
    if i % 5 == 0: print(i, 'janelas:', bt[:200])
    if 'Sim' in subprocess.run(['osascript', '-e', 'tell application "System Events" to tell process "Microsoft Excel" to get name of every button of every window'], capture_output=True, text=True).stdout:
        print('AVISO na tela'); break
    if L._achar():
        achou = i
        break
print('aberto em', achou)
if achou is not None:
    for _ in range(20):
        time.sleep(2)
        r = L.ler('Indicadores WEB', 'B636'); a = L.ler('Indicadores WEB', 'A636')
        print('A636', a[:40], 'B636', r)
        if r and float(r) > 0.09: print('ATUALIZOU pelo servidor local'); break
