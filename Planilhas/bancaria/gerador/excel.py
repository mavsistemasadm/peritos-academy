"""Comanda o Excel do Mac por AppleScript: abrir uma cópia, preencher, recalcular e ler.

Só toca em arquivos da pasta de teste. Nunca no arquivo que o dono tem aberto.

TRAVA: se o open falhar, `workbook "nome"` cai no livro ATIVO em silêncio (foi
assim que dados de teste foram parar na planilha original). Por isso todo
comando endereça o livro pelo índice achado pelo CAMINHO COMPLETO, conferido
antes de cada operação, e aborta se não achar.
"""
import os, shutil, subprocess

AQUI = os.path.dirname(os.path.abspath(__file__))


def osa(script, timeout=300):
    r = subprocess.run(['osascript', '-e', script], capture_output=True, text=True, timeout=timeout)
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip())
    return r.stdout.strip()


def q(s):
    return '"' + str(s).replace('\\', '\\\\').replace('"', '\\"') + '"'


class Livro:
    PASTA = os.path.expanduser('~/Library/Containers/com.microsoft.Excel/Data/teste-planilha-bancaria')

    def __init__(self, arquivo):
        os.makedirs(self.PASTA, exist_ok=True)
        self.caminho = os.path.join(self.PASTA, arquivo)
        shutil.copy(os.path.join(AQUI, arquivo), self.caminho)
        self.nome = arquivo
        if self._achar():
            raise SystemExit('ABORTADO: já existe um livro com esse caminho aberto; feche antes.')
        try:
            osa(f'with timeout of 120 seconds\ntell application "Microsoft Excel" to open (POSIX file {q(self.caminho)})\nend timeout', timeout=150)
        except Exception as e:
            print('open respondeu erro (confiro abaixo):', e)
        self._wb()  # aborta se não abriu

    @classmethod
    def anexar(cls, arquivo):
        """Usa uma cópia de teste que já está aberta (aberta com macros, por exemplo)."""
        self = cls.__new__(cls)
        self.caminho = os.path.join(cls.PASTA, arquivo)
        self.nome = arquivo
        self._wb()  # aborta se não estiver aberta
        return self

    def _wb(self):
        """Devolve 'workbook N' do livro cujo caminho completo é o da cópia de teste."""
        r = self._achar()
        if not r:
            raise SystemExit('ABORTADO: a cópia de teste não está aberta.')
        return r

    def _achar(self):
        nomes = osa('tell application "Microsoft Excel"\nset r to ""\nrepeat with i from 1 to (count of workbooks)\nset w to workbook i\nset r to r & (path of w) & "/" & (name of w) & linefeed\nend repeat\nreturn r\nend tell')
        linhas = [l for l in nomes.split('\n') if l.strip()]
        for i, l in enumerate(linhas, 1):
            posix = l if l.startswith('/') else '/' + '/'.join(l.split(':')[1:])
            if os.path.realpath(posix) == os.path.realpath(self.caminho):
                return f'workbook {i}'
        return None

    def _rng(self, aba, ref):
        return f'range {q(ref)} of worksheet {q(aba)} of {self._wb()}'

    def por(self, aba, ref, valor):
        if isinstance(valor, str) and valor.startswith('='):
            osa(f'tell application "Microsoft Excel" to set formula of {self._rng(aba, ref)} to {q(valor)}')
        elif isinstance(valor, (int, float)):
            osa(f'tell application "Microsoft Excel" to set value of {self._rng(aba, ref)} to {valor}')
        else:
            osa(f'tell application "Microsoft Excel" to set value of {self._rng(aba, ref)} to {q(valor)}')

    def calcular(self):
        self._wb()
        osa('tell application "Microsoft Excel" to calculate')

    def ler(self, aba, ref):
        return osa(f'tell application "Microsoft Excel" to get value of {self._rng(aba, ref)}')

    def fechar(self):
        osa(f'tell application "Microsoft Excel" to close {self._wb()} saving no')
