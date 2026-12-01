"""Etapa 1 da v2.4: juros de mora (carregado por v24.py com exec).

- J22 ganha: "Lei 14.905/2024 (taxa legal)" e "Outra taxa (informe abaixo)"; sai a Lei 11.960.
- J27 (Dados do Processo) é o campo da outra taxa, em % a.m.
- A aba "Juros Lei 11960 Calculo" vira "Juros de Mora Calculo": uma tabela por
  período com a taxa mensal do critério, a taxa diária (mensal / dias do mês) e
  o acumulado no início do período. Juros entre duas datas = acumulado(fim) -
  acumulado(início), contados por dia. Mês cheio dá a taxa exata.
- Lei 14.905: 1% a.m. até 29/08/2024 e, de 30/08/2024 em diante, a taxa legal
  (SGS 29543) do mês; mês sem taxa publicada usa a última conhecida.
- III - PAGTO A MAIOR!R30:R148 passa a usar a tabela.
"""
import datetime, html, re

OP_LEI = 'Lei 14.905/2024 (taxa legal)'
OP_OUTRA = 'Outra taxa (informe abaixo)'
ABA_TAB = 'Juros de Mora Calculo'
ABA_VELHA = 'Juros Lei 11960 Calculo'

# Taxa legal (% a.m.), SGS 29543, data = mês de referência. Na etapa dos índices
# automáticos esta coluna passa a ler a aba WEB alimentada pelo servidor.
TAXA_LEGAL = {
    (2024, 8): 0.605306, (2024, 9): 0.676227, (2024, 10): 0.704241, (2024, 11): 0.385874,
    (2024, 12): 0.171924, (2025, 1): 0.589427, (2025, 2): 0.902209, (2025, 3): 0.0,
    (2025, 4): 0.321969, (2025, 5): 0.6232, (2025, 6): 0.775982, (2025, 7): 0.83488,
    (2025, 8): 0.942622, (2025, 9): 1.305984, (2025, 10): 0.736394, (2025, 11): 1.093764,
    (2025, 12): 0.851001, (2026, 1): 0.96751, (2026, 2): 0.962232, (2026, 3): 0.155714,
    (2026, 4): 0.768672, (2026, 5): 0.198293, (2026, 6): 0.450641, (2026, 7): 0.706607,
    (2026, 8): 1.154527, (2026, 9): 1.499119, (2026, 10): 0.37902,
}
MARCO = datetime.date(2024, 8, 30)
PRIMEIRA_LINHA = 7


def serial(d):
    return (d - datetime.date(1899, 12, 30)).days


def esc(s):
    return html.escape(s, quote=False)


def celula(xml, ref, nova):
    """Troca a célula `ref` inteira; falha se ela não existir."""
    pad = re.compile(r'<c r="%s"(?: [^>]*?)?(?:/>|>.*?</c>)' % ref, re.S)
    novo, n = pad.subn(lambda m: nova, xml, count=1)
    if n != 1:
        raise SystemExit(f'célula {ref} não encontrada')
    return novo


def inline(ref, s, texto):
    return f'<c r="{ref}" s="{s}" t="inlineStr"><is><t>{esc(texto)}</t></is></c>'


def form(ref, s, f, tipo=''):
    t = f' t="{tipo}"' if tipo else ''
    return f'<c r="{ref}" s="{s}"{t}><f>{esc(f)}</f></c>'


# ---------- a tabela ----------
def periodos():
    linhas, d = [], datetime.date(1994, 1, 1)
    while d <= datetime.date(2035, 12, 1):
        linhas.append(d)
        if (d.year, d.month) == (2024, 8):
            linhas.append(MARCO)
        d = datetime.date(d.year + (d.month == 12), d.month % 12 + 1, 1)
    return linhas


def montar_tabela(xml):
    datas = periodos()
    ultima = PRIMEIRA_LINHA + len(datas) - 1
    rng = f'$B${PRIMEIRA_LINHA}:$H${ultima}'
    linhas = []
    for i, d in enumerate(datas):
        n = PRIMEIRA_LINHA + i
        tl = TAXA_LEGAL.get((d.year, d.month)) if d >= datetime.date(2024, 8, 1) else None
        c = [f'<c r="B{n}" s="184"><v>{serial(d)}</v></c>',
             form(f'C{n}', 185, f'DAY(EOMONTH(B{n},0))').replace('s="185"', 's="174"'),
             f'<c r="D{n}" s="185"><v>{tl / 100}</v></c>' if tl is not None else f'<c r="D{n}" s="185"/>',
             form(f'E{n}', 185, f'IF(D{n}<>"",D{n},0)' if n == PRIMEIRA_LINHA else f'IF(D{n}<>"",D{n},E{n-1})'),
             form(f'F{n}', 185, f'IF(criterio_juros=1,0.5%,IF(criterio_juros=2,1%,IF(criterio_juros=3,'
                                f'IF(B{n}<DATE(2024,8,30),1%,E{n}),IF(criterio_juros=4,N(\'Dados do Processo\'!$J$27),0))))'),
             form(f'G{n}', 185, f'F{n}/C{n}'),
             f'<c r="H{n}" s="185"><v>0</v></c>' if n == PRIMEIRA_LINHA else form(f'H{n}', 185, f'H{n-1}+G{n-1}*(B{n}-B{n-1})')]
        linhas.append(f'<row r="{n}" spans="2:8" ht="15" customHeight="1">{"".join(c)}</row>')
    # tira as linhas antigas da tabela (7 em diante) e põe as novas
    ini = xml.index(f'<row r="{PRIMEIRA_LINHA}"')
    fim = xml.index('</sheetData>')
    xml = xml[:ini] + ''.join(linhas) + xml[fim:]
    xml = re.sub(r'<dimension ref="[^"]*"/>', f'<dimension ref="A1:H{ultima}"/>', xml)
    xml = xml.replace('<col min="8" max="8" width="9.1640625"', '<col min="8" max="8" width="14.5"')
    # título, cabeçalhos e o acumulado na data do cálculo (H2)
    xml = celula(xml, 'B5', inline('B5', 440, 'EVOLUÇÃO DOS JUROS DE MORA (contados por dia)'))
    cab = ['Início do período', 'Dias do mês', 'Taxa legal (BC)', 'Taxa legal aplicada',
           'Taxa do critério (a.m.)', 'Taxa diária', 'Acumulado no início']
    linha6 = ''.join(inline(f'{col}6', 182 if col == 'B' else 183, t) for col, t in zip('BCDEFGH', cab))
    xml = re.sub(r'<row r="6" [^>]*>.*?</row>', f'<row r="6" spans="2:8" ht="28">{linha6}</row>', xml, count=1, flags=re.S)
    acum = (f"VLOOKUP(C2,{rng},7,TRUE)+VLOOKUP(C2,{rng},6,TRUE)*(C2-VLOOKUP(C2,{rng},1,TRUE))")
    xml = xml.replace('<c r="E2" s="179"><f>data_base_juros</f><v>0</v></c>',
                      '<c r="E2" s="179"><f>data_base_juros</f><v>0</v></c>'
                      + inline('G2', 178, 'Acumulado na data do cálculo') + form('H2', 185, acum), 1)
    if 'r="H2"' not in xml:
        raise SystemExit('H2 não entrou')
    return xml, rng


def formula_iii(n, rng):
    ini = f"IF(E{n}<=$O$153,$O$153,E{n})"
    t = f"'{ABA_TAB}'!{rng}"
    acum_ini = f"VLOOKUP({ini},{t},7,TRUE)+VLOOKUP({ini},{t},6,TRUE)*({ini}-VLOOKUP({ini},{t},1,TRUE))"
    return (f"IF(C{n}=\"\",\"\",IF(OR('Dados do Processo'!$J$21=\"Não há\",criterio_juros=0),0,"
            f"MAX(0,'{ABA_TAB}'!$H$2-({acum_ini}))))")


def etapa_mora(por_nome):
    # 1. a tabela
    p_tab = parte(ABA_VELHA)
    xml, rng = montar_tabela(por_nome[p_tab].decode('utf-8'))
    por_nome[p_tab] = xml.encode('utf-8')

    # 2. o nome da aba
    for p in ('xl/workbook.xml', 'docProps/app.xml'):
        t = por_nome[p].decode('utf-8')
        if t.count(ABA_VELHA) != 1:
            raise SystemExit(f'nome da aba: {t.count(ABA_VELHA)}x em {p}')
        por_nome[p] = t.replace(ABA_VELHA, ABA_TAB).encode('utf-8')

    # 3. a coluna R da aba III
    p3 = parte('III - PAGTO A MAIOR')
    t = por_nome[p3].decode('utf-8')
    for n in range(30, 149):
        m = re.search(r'<c r="R%d" (s="\d+") t="str"><f>.*?</f>(?:<v>[^<]*</v>|<v/>)?</c>' % n, t, re.S)
        if not m:
            raise SystemExit(f'R{n} fora do padrão')
        t = t[:m.start()] + f'<c r="R{n}" {m.group(1)} t="str"><f>{esc(formula_iii(n, rng))}</f></c>' + t[m.end():]
    por_nome[p3] = t.encode('utf-8')

    # 4. Dados do Processo: lista, campo da outra taxa, critério
    pd = parte('Dados do Processo')
    t = por_nome[pd].decode('utf-8')
    velha = ('<x12ac:list>Não há,"0,5% a.m.",1% a.m.,Lei 11960/2009</x12ac:list></mc:Choice>'
             '<mc:Fallback><formula1>"Não há,0,5% a.m.,1% a.m.,Lei 11960/2009"</formula1>')
    nova = (f'<x12ac:list>Não há,"0,5% a.m.",1% a.m.,{OP_LEI},{OP_OUTRA}</x12ac:list></mc:Choice>'
            f'<mc:Fallback><formula1>"Não há,0,5% a.m.,1% a.m.,{OP_LEI},{OP_OUTRA}"</formula1>')
    if t.count(velha) != 1:
        raise SystemExit('lista de J22 não casou')
    t = t.replace(velha, nova)
    t = celula(t, 'H27', inline('H27', 390, 'Outra taxa de juros de mora (% a.m.):'))
    t = celula(t, 'J27', '<c r="J27" s="469"/>')
    t = celula(t, 'K27', '<c r="K27" s="469"/>')
    t = celula(t, 'L27', '<c r="L27" s="469"/>')
    t = re.sub(r'<mergeCells count="(\d+)">', lambda m: f'<mergeCells count="{int(m.group(1)) + 1}"><mergeCell ref="J27:L27"/>', t, count=1)
    t = re.sub(r'<dataValidations count="(\d+)">',
               lambda m: f'<dataValidations count="{int(m.group(1)) + 1}">'
                         '<dataValidation type="decimal" allowBlank="1" showInputMessage="1" showErrorMessage="1" '
                         'errorTitle="Taxa inválida" error="Informe a taxa mensal em %, entre 0% e 20%." '
                         'promptTitle="Outra taxa" prompt="Usada só quando o critério de juros de mora for &quot;Outra taxa&quot;." '
                         'sqref="J27:L27"><formula1>0</formula1><formula2>0.2</formula2></dataValidation>', t, count=1)
    t = celula(t, 'H37', form('H37', 115, f'IF(J22="0,5% a.m.",1,IF(J22="1% a.m.",2,IF(J22="{OP_LEI}",3,IF(J22="{OP_OUTRA}",4,0))))'))
    t = celula(t, 'I37', form('I37', 20, 'IF(criterio_juros=1,0.5%,IF(criterio_juros=2,1%,IF(criterio_juros=4,N(J27),0)))'))
    por_nome[pd] = t.encode('utf-8')

    # 5. Resumo: a outra taxa sai com o número, não com "(informe abaixo)"
    pr = parte('Resumo Geral')
    t = por_nome[pr].decode('utf-8')
    t = celula(t, 'E16', form('E16', 414, f"IF('Dados do Processo'!J22=\"{OP_OUTRA}\",FIXED('Dados do Processo'!J27*100,2)&\"% a.m.\",'Dados do Processo'!J22)", 'str'))
    por_nome[pr] = t.encode('utf-8')

    # 6. nada mais pode citar a 11.960 nem a aba antiga
    for nome, dados in por_nome.items():
        if nome.startswith('xl/worksheets/') or nome == 'xl/workbook.xml':
            s = dados.decode('utf-8', 'ignore')
            if ABA_VELHA in s or 'Lei 11960/2009' in s:
                raise SystemExit(f'ainda cita a 11.960: {nome}')
    print('ok etapa mora: tabela', rng)


TRANSFORMS.append(etapa_mora)
