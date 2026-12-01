"""Etapa 2 da v2.4: a parcela 120 (linha 149 da aba III) passa a ser calculada.

As fórmulas iam até a linha 148 e os totais da 150 somavam 30:148; num contrato
de 120 parcelas a última sumia. A linha 149 recebe as fórmulas da linha 30 com
as referências relativas de linha trocadas de 30 para 149, e os estilos da 148.
"""


def deslocar(f, de, para):
    # só referência relativa de linha (C30, $E30); $G$14, /30 e DAYS360 ficam
    return re.sub(r'(?<![A-Za-z0-9_$.])(\$?[A-Z]{1,3})%d(?![0-9])' % de, lambda m: m.group(1) + str(para), f)


def etapa_linha149(por_nome):
    p3 = parte('III - PAGTO A MAIOR')
    t = por_nome[p3].decode('utf-8')
    r30 = re.search(r'<row r="30"[^>]*>(.*?)</row>', t, re.S).group(1)
    r148 = re.search(r'<row r="148"[^>]*>(.*?)</row>', t, re.S).group(1)
    estilo = dict(re.findall(r'<c r="([A-Z]+)148" s="(\d+)"', r148))
    m149 = re.search(r'(<row r="149"[^>]*>)(.*?)</row>', t, re.S)
    if not m149:
        raise SystemExit('linha 149 não existe')
    estilo.update(re.findall(r'<c r="([A-Z]+)149" s="(\d+)"', m149.group(2)))
    novas = []
    for col in 'DEFGHIJKLMNOPQRST':
        m = re.search(r'<c r="%s30"([^>]*)><f[^>]*>(.*?)</f>' % col, r30, re.S)
        if not m:
            raise SystemExit(f'{col}30 sem fórmula')
        tipo = ' t="str"' if 't="str"' in m.group(1) else ''
        f = deslocar(html.unescape(m.group(2)), 30, 149)
        novas.append(f'<c r="{col}149" s="{estilo[col]}"{tipo}><f>{esc(f)}</f></c>')
    corpo = m149.group(2)
    a = re.search(r'<c r="A149"[^>]*?(?:/>|>.*?</c>)', corpo, re.S).group(0)
    c = re.search(r'<c r="C149"[^>]*?(?:/>|>.*?</c>)', corpo, re.S).group(0)
    v = re.search(r'<c r="V149"[^>]*?(?:/>|>.*?</c>)', corpo, re.S).group(0)
    t = t[:m149.start()] + m149.group(1) + a + c + ''.join(novas) + v + '</row>' + t[m149.end():]
    for col in 'QST':
        velho = f'SUM({col}30:{col}148)'
        if t.count(velho) != 1:
            raise SystemExit(f'total {velho} não casou')
        t = t.replace(velho, f'SUM({col}30:{col}149)')
    por_nome[p3] = t.encode('utf-8')
    print('ok etapa linha 149')


TRANSFORMS.append(etapa_linha149)
