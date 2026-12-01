"""Etapa final da versão aberta (01/12/2026): nada escondido, nada trancado por licença.

Decisão do dono: a planilha fica livre para quem quiser usar, sem e-mail, sem senha
e sem buscar nada na internet. As abas ficam todas visíveis (a 2.3.4 e a v2.4 as
escondiam até a licença validar); a capa continua sendo a aba ativa.
O VBA vem de um projeto NOVO, montado no Excel do Mac (VBA_BIN=caminho/do/vbaProject.bin),
sem os módulos de licença e de índices.
"""
CAPA = 'Vamos começar!'


def etapa_final(por_nome):
    wb = por_nome['xl/workbook.xml'].decode('utf-8')
    # todas as abas visíveis: nenhuma depende de licença
    wb = re.sub(r'\s+state="(?:hidden|veryHidden)"', '', wb)
    n = len(re.findall(r'<sheet [^>]*/>', wb))
    # a aba ativa precisa ser a capa (uma aba oculta não pode ser a ativa)
    nomes = re.findall(r'<sheet [^>]*?name="([^"]+)"', wb)
    i = nomes.index(CAPA)
    wb = re.sub(r'activeTab="\d+"', f'activeTab="{i}"', wb)
    wb = re.sub(r'firstSheet="\d+"', f'firstSheet="{i}"', wb)
    por_nome['xl/workbook.xml'] = wb.encode('utf-8')
    # só a capa marcada como selecionada
    for nome in list(por_nome):
        if nome.startswith('xl/worksheets/sheet'):
            t = por_nome[nome].decode('utf-8')
            t2 = t.replace(' tabSelected="1"', '')
            por_nome[nome] = t2.encode('utf-8')
    capa = parte(CAPA)
    t = por_nome[capa].decode('utf-8')
    t = re.sub(r'<sheetView ', '<sheetView tabSelected="1" ', t, count=1)
    por_nome[capa] = t.encode('utf-8')

    vba = os.environ.get('VBA_BIN')
    if vba:
        por_nome['xl/vbaProject.bin'] = open(vba, 'rb').read()
        tirar_image1(por_nome)
        print('ok etapa final: VBA novo de', vba)
    else:
        print('ok etapa final: (VBA antigo; defina VBA_BIN para o projeto novo)')
    print(f'ok etapa final: {n} abas visíveis, capa ativa')


def tirar_image1(por_nome):
    """Tira o controle ActiveX Image1 (prévia da logo em Configurações).

    Ele vinha do projeto antigo, gravado no Windows. O projeto VBA novo não o
    conhece, e o Excel do Mac acusa "problema no conteúdo" ao abrir o arquivo com
    o controle sem dono (é o mesmo que ele descarta ao salvar). No Mac o controle
    nem existe; a versão Windows recoloca a prévia pelo módulo PreviaLogo.
    """
    vml = [n for n in por_nome if n.startswith('xl/drawings/vmlDrawing') and b'v:shape id="Image1"' in por_nome[n]]
    if len(vml) != 1:
        raise SystemExit(f'Image1: esperava 1 desenho, achei {len(vml)}')
    vml = vml[0]
    alvo = '../drawings/' + vml.rsplit('/', 1)[1]
    rels = [n for n in por_nome if n.startswith('xl/worksheets/_rels/') and alvo.encode() in por_nome[n]]
    if len(rels) != 1:
        raise SystemExit('Image1: aba dona não encontrada')
    r = por_nome[rels[0]].decode('utf-8')
    rid = re.search(r'<Relationship Id="(rId\d+)"[^>]*Target="' + re.escape(alvo) + '"[^>]*/>', r)
    por_nome[rels[0]] = r.replace(rid.group(0), '').encode('utf-8')
    aba = 'xl/worksheets/' + rels[0].rsplit('/', 1)[1][:-5]
    t = por_nome[aba].decode('utf-8')
    tag = f'<legacyDrawing r:id="{rid.group(1)}"/>'
    if t.count(tag) != 1:
        raise SystemExit('Image1: legacyDrawing não encontrado')
    por_nome[aba] = t.replace(tag, '').encode('utf-8')
    # o desenho, as relações dele e a imagem, se ninguém mais a usa
    vml_rels = vml.replace('drawings/', 'drawings/_rels/') + '.rels'
    imagens = re.findall(r'Target="\.\./media/([^"]+)"', por_nome.pop(vml_rels, b'').decode('utf-8'))
    por_nome.pop(vml)
    for img in imagens:
        usada = any(('media/' + img).encode() in d for n, d in por_nome.items() if n.endswith('.rels'))
        if not usada:
            por_nome.pop('xl/media/' + img, None)
    print(f'ok etapa final: Image1 removido ({aba}, {vml})')


TRANSFORMS.append(etapa_final)
