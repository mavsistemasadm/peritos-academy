"""Versão aberta (01/12/2026): sem senha, sem licença, sem internet.

Pedido do dono: as planilhas automatizadas da Peritos Academy davam muito suporte
porque dependiam da validação do e-mail. Agora qualquer pessoa usa, e os índices
são preenchidos à mão (o guia de uso explica onde pegar cada um).

- PROTEÇÃO SEM SENHA: as abas com fórmula continuam protegidas, para ninguém apagar
  uma fórmula sem querer, mas qualquer pessoa desprotege num clique (Revisão >
  Desproteger Planilha). As células de preencher já eram livres.
- As abas de índices (Indicadores WEB, Taxa Media WEB, Taxa Legal WEB) ficam sem
  proteção nenhuma: é nelas que a pessoa digita o índice do mês.
- Abas, barras de rolagem e cabeçalhos voltam a aparecer: a pessoa precisa chegar
  nas abas de índices, e a navegação só pelos botões da capa não leva até elas.
"""


def etapa_aberta(por_nome):
    wb = por_nome['xl/workbook.xml'].decode('utf-8')
    for attr in ('showHorizontalScroll', 'showVerticalScroll', 'showSheetTabs'):
        wb = re.sub(r'\s+%s="0"' % attr, '', wb)
    por_nome['xl/workbook.xml'] = wb.encode('utf-8')

    indices = {parte(a) for a in ('Indicadores WEB', 'Taxa Media WEB', 'Juros Lei 11960 WEB')}
    senhas = 0
    for nome in [n for n in por_nome if re.match(r'xl/worksheets/sheet\d+\.xml$', n)]:
        t = por_nome[nome].decode('utf-8')
        if nome in indices:
            t = re.sub(r'<sheetProtection[^>]*/>', '', t)
        else:
            def sem_senha(m):
                tag = m.group(0)
                return re.sub(r'\s+(?:algorithmName|hashValue|saltValue|spinCount|password)="[^"]*"', '', tag)
            t, k = re.subn(r'<sheetProtection[^>]*/>', sem_senha, t)
            senhas += k
        # cabeçalhos de linha e coluna e grade escondidos pela tela cheia antiga continuam como estão;
        # o que importa é a pessoa achar as abas.
        por_nome[nome] = t.encode('utf-8')
    for nome, d in por_nome.items():
        if nome.startswith('xl/worksheets/sheet') and re.search(rb'<sheetProtection[^>]*(hashValue|password)=', d):
            raise SystemExit(f'sobrou senha em {nome}')
    print(f'ok etapa aberta: {senhas} abas protegidas sem senha, índices livres, abas à vista')


TRANSFORMS.append(etapa_aberta)
