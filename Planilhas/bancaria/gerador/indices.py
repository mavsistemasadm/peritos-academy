"""Etapa 4 da v2.4: índices, taxa média e taxa legal automáticos.

- O Power Query sai. Quem atualiza é a macro (módulo Indices), que baixa os CSVs do
  Nexxus (/api/planilha-bancaria/indicadores, /taxa-media e /taxa-legal, montados
  com os dados do Banco Central e as regras do AnyCalc) e grava nas tabelas.
  Motivo: no Excel do Mac, a planilha com consultas fechada e reaberta na mesma
  sessão abria com "problema no conteúdo" (também na 2.3.4), e o relatório de
  reparo apontava só as consultas. As tabelas ficam, como tabelas comuns.
- O arquivo já sai com os valores de hoje gravados: sem internet, a planilha usa
  o que veio no arquivo. A aba da Lei 11.960 vira "Taxa Legal WEB".
- A coluna D da tabela de juros de mora lê a taxa legal da aba de dados.
"""
import csv, os

BASE_URL = os.environ.get('PB_BASE', 'https://www.nexxuspericial.com.br/api/planilha-bancaria/')
ABA_TL_VELHA, ABA_TL = 'Juros Lei 11960 WEB', 'Taxa Legal WEB'

def ler_csv(nome):
    linhas = list(csv.reader(open(os.path.join(AQUI, nome), encoding='utf-8', newline='')))
    def num(s):
        s = s.strip().replace('%', '').replace(',', '.')
        return float(s) / 100 if s else None
    def data(m):
        mes, ano = map(int, m.split('/'))
        return serial(datetime.date(ano, mes, 1))
    return [(data(r[0]), [num(x) for x in r[1:]]) for r in linhas[1:]]


def reescrever_dados(xml, linhas, ncols, ultima_linha):
    """Troca as linhas 2..N da aba de dados pelos valores novos (A = data, demais = fração)."""
    cols = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[:ncols + 1]
    novas = []
    for i, (d, vals) in enumerate(linhas):
        r = i + 2
        cel = [f'<c r="A{r}" s="128"><v>{d}</v></c>']
        cel += [f'<c r="{c}{r}"><v>{repr(v)}</v></c>' for c, v in zip(cols[1:], vals) if v is not None]
        novas.append(f'<row r="{r}" spans="1:{ncols + 1}">{"".join(cel)}</row>')
    ini = xml.index('<row r="2"')
    fim = xml.index('</sheetData>')
    xml = xml[:ini] + ''.join(novas) + xml[fim:]
    return re.sub(r'<dimension ref="[^"]*"/>', f'<dimension ref="A1:{cols[-1]}{ultima_linha}"/>', xml)


def tirar_power_query(por_nome):
    """Consultas, conexões e o pacote do Power Query saem; as tabelas viram comuns."""
    fora = [n for n in por_nome if n.startswith('xl/queryTables/') or n == 'xl/connections.xml' or n.startswith('customXml/')]
    if len([n for n in fora if n.startswith('xl/queryTables/')]) != 3:
        raise SystemExit('esperava 3 consultas do Power Query')
    for n in fora:
        del por_nome[n]
    for n in list(por_nome):
        d = por_nome[n]
        if n.startswith('xl/tables/_rels/'):
            d = re.sub(rb'<Relationship[^>]*queryTable[^>]*/>', b'', d)
            if b'<Relationship ' not in d:
                del por_nome[n]
                continue
        elif n.startswith('xl/tables/table'):
            d = re.sub(rb' queryTableFieldId="\d+"', b'', d.replace(b' tableType="queryTable"', b''))
        elif n == '[Content_Types].xml':
            d = re.sub(rb'<Override[^>]*(queryTable|connections|customXml)[^>]*/>', b'', d)
        elif n == 'xl/_rels/workbook.xml.rels':
            d = re.sub(rb'<Relationship[^>]*(connections|customXml)[^>]*/>', b'', d)
        elif n == '_rels/.rels':
            d = re.sub(rb'<Relationship[^>]*customXml[^>]*/>', b'', d)
        por_nome[n] = d
    # os nomes que marcavam o intervalo de cada consulta
    wb = por_nome['xl/workbook.xml'].decode('utf-8')
    wb, k = re.subn(r'<definedName name="DadosExternos_\d+"[^>]*>[^<]*</definedName>', '', wb)
    if k != 3:
        raise SystemExit(f'nomes das consultas: achei {k}')
    por_nome['xl/workbook.xml'] = wb.encode('utf-8')
    for n, d in por_nome.items():
        if n.endswith(('.xml', '.rels')) and (b'queryTable' in d or b'connections.xml' in d):
            raise SystemExit(f'sobrou Power Query em {n}')


def etapa_indices(por_nome):
    # 1 e 2. sem Power Query (quem atualiza é a macro)
    tirar_power_query(por_nome)

    # 3. os valores de hoje já em cache
    ind, tm, tl = ler_csv('ind_novo.csv'), ler_csv('taxa_nova.csv'), ler_csv('taxalegal_nova.csv')
    if len(ind) != 661 or len(tm) != 238:
        raise SystemExit(f'CSVs com tamanho inesperado: {len(ind)}, {len(tm)}')
    for aba, linhas, n in (('Indicadores WEB', ind, 7), ('Taxa Media WEB', tm, 11)):
        pp = parte(aba)
        por_nome[pp] = reescrever_dados(por_nome[pp].decode('utf-8'), linhas, n, len(linhas) + 1).encode('utf-8')
    ultima_tl = len(tl) + 1
    pp = parte(ABA_TL_VELHA)
    por_nome[pp] = reescrever_dados(por_nome[pp].decode('utf-8'), tl, 1, ultima_tl).encode('utf-8')

    # 4. a tabela da taxa legal encolhe para o tamanho dos dados
    for nome in [n for n in por_nome if n.startswith('xl/tables/table')]:
        t = por_nome[nome].decode('utf-8')
        if 'ref="A1:B400"' in t:
            por_nome[nome] = t.replace('ref="A1:B400"', f'ref="A1:B{ultima_tl}"').encode('utf-8')
            break
    else:
        raise SystemExit('tabela da taxa legal não encontrada')

    # 5. o nome da aba
    wb = por_nome['xl/workbook.xml'].decode('utf-8')
    for velho, novo in ((f'<sheet name="{ABA_TL_VELHA}"', f'<sheet name="{ABA_TL}"'),):
        if wb.count(velho) != 1:
            raise SystemExit(f'workbook: {velho}')
        wb = wb.replace(velho, novo)
    por_nome['xl/workbook.xml'] = wb.encode('utf-8')
    app = por_nome['docProps/app.xml'].decode('utf-8')
    por_nome['docProps/app.xml'] = app.replace(f'<vt:lpstr>{ABA_TL_VELHA}</vt:lpstr>', f'<vt:lpstr>{ABA_TL}</vt:lpstr>').encode('utf-8')

    # 6. a tabela de juros de mora lê a taxa legal da aba de dados
    p_tab = parte(ABA_VELHA)
    t = por_nome[p_tab].decode('utf-8')
    def d_formula(m):
        n = m.group(1)
        f = (f"IF(B{n}&lt;DATE(2024,8,1),\"\",IFERROR(IF(VLOOKUP(DATE(YEAR(B{n}),MONTH(B{n}),1),'{ABA_TL}'!$A:$B,2,FALSE)=\"\",\"\","
             f"VLOOKUP(DATE(YEAR(B{n}),MONTH(B{n}),1),'{ABA_TL}'!$A:$B,2,FALSE)),\"\"))")
        return f'<c r="D{n}" s="185"><f>{f}</f></c>'
    t, k = re.subn(r'<c r="D(\d+)" s="185"(?:/>|><v>[^<]*</v></c>)', d_formula, t)
    if k < 500:
        raise SystemExit(f'coluna D da tabela de mora: só {k} células')
    por_nome[p_tab] = t.encode('utf-8')

    # 7. nada mais lê o Google
    for nome, dados in por_nome.items():
        if nome.endswith('.xml') and b'docs.google.com' in dados and nome != 'customXml/item1.xml':
            raise SystemExit(f'ainda cita o Google: {nome}')
    print('ok etapa índices: sem Power Query; a macro atualiza de', BASE_URL)


TRANSFORMS.append(etapa_indices)
