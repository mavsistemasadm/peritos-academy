"""Versão 2.4 da Planilha Bancária: correções aplicadas direto no XML do .xlsm.

Nunca passa por openpyxl ao salvar: ele apagaria logo, imagens, botões e o
Power Query. Cada edição troca um texto exato e falha se não o encontrar.

Uso: python3 v24.py            -> gera pb-v24.xlsm e pb-v24-teste.xlsx (sem VBA)
"""
import os, re, shutil, zipfile

AQUI = os.path.dirname(os.path.abspath(__file__))
ORIGEM = os.path.join(AQUI, 'pb.xlsm')
exec(open(os.path.join(AQUI, 'xl.py')).read().split('if __name__')[0])  # sheets{nome: caminho em x/}


def ler_zip(caminho):
    with zipfile.ZipFile(caminho) as z:
        return [(i, z.read(i.filename)) for i in z.infolist()]


def parte(nome_aba):
    return 'xl/' + sheets[nome_aba].split('/xl/', 1)[1]


TRANSFORMS = []  # funções (por_nome) aplicadas depois das trocas
EDICOES = []  # (parte, antigo, novo, quantas_vezes ou None = todas, exigir>=1)


def troca(parte_xml, antigo, novo, vezes=1):
    EDICOES.append((parte_xml, antigo, novo, vezes))


# 1. TR: a fórmula testava "TaxaReferencial" e a lista oferece "Taxa Referencial".
troca(parte('Indicadores Calculo'), '$D$7="TaxaReferencial"', '$D$7="Taxa Referencial"', vezes=None)

# 2. Honorários em %: D46 usava L15 (valor em R$) no lugar de L16 (o %).
troca(parte('Resumo Geral'), '(L15*(D30+D34-D38-D42))', '(L16*(D30+D34-D38-D42))', vezes=2)

# 3. Abusividade (decisão do dono, 25/10/2026): vale a taxa da decisão judicial
#    (Configurações O27) quando preenchida; senão a menor entre pactuada (H5) e
#    efetiva (H6); e, se essa menor passar 30% acima da média do BACEN (H7), a média.
troca(parte('Recálculo PRICE'),
      "<f>IFERROR(IF('Configurações iniciais'!O27&gt;0,'Configurações iniciais'!O27,IF(H9&gt;=30%,MIN(H5:H8),MIN(H5:H8))),0)</f>",
      "<f>IFERROR(IF(N('Configurações iniciais'!O27)&gt;0,'Configurações iniciais'!O27,"
      "IF(AND(N(H7)&gt;0,MIN(H5:H6)&gt;1.3*H7),H7,MIN(H5:H6))),0)</f>")
# O valor em cache (#VALUE!) sai junto com a marca de erro: sem t="e", um
# texto de erro em <v> é número inválido e o Excel acusa arquivo corrompido.
troca(parte('Recálculo PRICE'), '<c r="H9" s="269" t="e"><f>(H5/MIN(H6:H8)-1)</f><v>#VALUE!</v>',
      '<c r="H9" s="269"><f>IFERROR(MIN(H5:H6)/H7-1,0)</f><v>0</v>')


if 'mora' not in os.environ.get('PB_PULA', '').split(','): exec(open(os.path.join(AQUI, 'mora.py')).read())
if 'linha149' not in os.environ.get('PB_PULA', '').split(','): exec(open(os.path.join(AQUI, 'linha149.py')).read())
if 'dobra' not in os.environ.get('PB_PULA', '').split(','): exec(open(os.path.join(AQUI, 'dobra.py')).read())
if 'indices' not in os.environ.get('PB_PULA', '').split(','): exec(open(os.path.join(AQUI, 'indices.py')).read())
if 'nomes' not in os.environ.get('PB_PULA', '').split(','): exec(open(os.path.join(AQUI, 'nomes.py')).read())
if 'final' not in os.environ.get('PB_PULA', '').split(','): exec(open(os.path.join(AQUI, 'final.py')).read())
exec(open(os.path.join(AQUI, 'aberta.py')).read())


def aplicar(arquivos):
    por_nome = {i.filename: dados for i, dados in arquivos}
    for p, antigo, novo, vezes in EDICOES:
        texto = por_nome[p].decode('utf-8')
        n = texto.count(antigo)
        if n == 0 or (vezes is not None and n != vezes):
            raise SystemExit(f'edição não casou em {p}: achei {n}x, esperava {vezes or ">=1"}: {antigo[:80]}')
        por_nome[p] = texto.replace(antigo, novo).encode('utf-8')
        print(f'ok {p}: {n}x  {antigo[:60]}')
    for t in TRANSFORMS:
        t(por_nome)
    # Recalcular tudo ao abrir (os valores em cache são do modelo em branco) e
    # descartar a cadeia de cálculo, que o Excel remonta.
    wb = por_nome['xl/workbook.xml'].decode('utf-8')
    wb = re.sub(r'<calcPr([^>]*?)(/?)>', lambda m: '<calcPr' + re.sub(r'\s*fullCalcOnLoad="[^"]*"', '', m.group(1)) + ' fullCalcOnLoad="1"' + m.group(2) + '>', wb, count=1)
    por_nome['xl/workbook.xml'] = wb.encode('utf-8')
    por_nome.pop('xl/calcChain.xml', None)
    for p in ('[Content_Types].xml', 'xl/_rels/workbook.xml.rels'):
        t = por_nome[p].decode('utf-8')
        t = re.sub(r'<Override[^>]*calcChain[^>]*/>', '', t)
        t = re.sub(r'<Relationship[^>]*calcChain[^>]*/>', '', t)
        por_nome[p] = t.encode('utf-8')
    return por_nome


def gravar(destino, arquivos, por_nome, sem_vba=False):
    with zipfile.ZipFile(destino, 'w', zipfile.ZIP_DEFLATED) as z:
        for info, _ in arquivos:
            nome = info.filename
            if nome not in por_nome:
                continue
            dados = por_nome[nome]
            if sem_vba:
                if nome == 'xl/vbaProject.bin':
                    continue
                if nome == '[Content_Types].xml':
                    t = dados.decode('utf-8').replace('application/vnd.ms-excel.sheet.macroEnabled.main+xml',
                                                      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml')
                    t = re.sub(r'<(Default|Override)[^>]*vbaProject[^>]*/>', '', t)
                    dados = t.encode('utf-8')
                if nome == 'xl/_rels/workbook.xml.rels':
                    dados = re.sub(rb'<Relationship[^>]*vbaProject[^>]*/>', b'', dados)
            z.writestr(info, dados)


if __name__ == '__main__':
    arquivos = ler_zip(ORIGEM)
    por_nome = aplicar(arquivos)
    if not os.environ.get('PB_SAIDA'): gravar(os.path.join(AQUI, 'pb-v24.xlsm'), arquivos, por_nome)
    gravar(os.environ.get('PB_SAIDA') or os.path.join(AQUI, 'pb-v24-teste.xlsx'), arquivos, por_nome, sem_vba=True)
    print('gerados: pb-v24.xlsm e pb-v24-teste.xlsx')
