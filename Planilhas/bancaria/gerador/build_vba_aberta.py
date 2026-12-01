"""Monta o pacote que a macro auxiliar importa (versão aberta): vba/novo/ na pasta do Excel, em MacRoman.

Sem Licenca e sem Indices. O código das abas sai do VBA da 2.3.4 (vba.txt), com as
correções da v2.4 e a proteção SEM SENHA: Unprotect/Protect sem argumento.
"""
import os, re, shutil
AQUI = os.path.dirname(os.path.abspath(__file__))
C = os.path.expanduser('~/Library/Containers/com.microsoft.Excel/Data/teste-planilha-bancaria/vba')
NOVO = f'{C}/novo'
shutil.rmtree(NOVO, ignore_errors=True); os.makedirs(NOVO)
VBA = open(f'{AQUI}/vba.txt', encoding='utf-8').read()
SENHA = ' "peritosaca_banc_2504"'

def gravar(nome, texto):
    open(f'{NOVO}/{nome}', 'w', encoding='mac_roman', newline='\n').write(texto)

def codigo_da_aba(nome):
    m = re.search(r'VBA MACRO %s\.cls \n.*?\n- - [- ]*\n(.*?)\n-{20,}' % nome, VBA, re.S)
    if not m: raise SystemExit(f'aba {nome} não achada no vba.txt')
    return m.group(1).replace(SENHA, '')

def trocar(texto, velho, novo, vezes):
    if texto.count(velho) != vezes:
        raise SystemExit(f'esperava {vezes}x "{velho}", achei {texto.count(velho)}')
    return texto.replace(velho, novo)

for f in ('Botoes.bas', 'Arquivo.bas'):
    gravar(f, open(f'{AQUI}/vba-aberta/{f}', encoding='utf-8').read())
gravar('EstaPastaDeTrabalho.doc.txt', open(f'{AQUI}/vba-aberta/EstaPastaDeTrabalho.txt', encoding='utf-8').read())
p7 = codigo_da_aba('Planilha7')
p7 = trocar(p7, 'c29:c148', 'c29:c149', 2)
p7 = trocar(p7, 'For i = 29 To 148', 'For i = 29 To 149', 1)
gravar('Planilha7.doc.txt', p7)
gravar('Planilha8.doc.txt', trocar(codigo_da_aba('Planilha8'), 'Planilha5.Protect', 'Planilha8.Protect', 1))
for aba in ('Planilha5', 'Planilha6', 'Planilha9', 'Planilha14', 'Planilha16', 'Planilha17'):
    gravar(f'{aba}.doc.txt', codigo_da_aba(aba))
for f in os.listdir(NOVO):
    if 'peritosaca' in open(f'{NOVO}/{f}', encoding='mac_roman').read():
        raise SystemExit(f'sobrou senha em {f}')
print(sorted(os.listdir(NOVO)))
