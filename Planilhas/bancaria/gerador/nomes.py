"""Etapa da v2.4: as fórmulas deixam de usar nomes definidos.

No Excel do Mac, com o VBA carregado (qualquer pasta com macros aberta), fechar
uma planilha desta família faz a próxima pasta aberta na mesma sessão perder três
nomes: criterio_juros, criterio_recalc e data_base_juros viram #NOME?, sem aviso.
Os juros de mora e a quitação antecipada saíam errados no PDF. Acontece também na
2.3.4. Com a referência direta no lugar do nome, não há o que perder.
"""
NOMES_DEFINIDOS = {
    'criterio_juros': "'Dados do Processo'!$H$37",
    'criterio_recalc': "'V - QUIT. ANTEC.'!$G$6",
    'data_base_juros': "'Dados do Processo'!$H$36",
    'pay': None,  # não é usado em fórmula nenhuma
    'quant_parcela': "'Síntese do Contrato'!$J$28",
    'ultima_parcela_atraso': "'IV - PARC ATRASO'!$L$14",
}


def etapa_nomes(por_nome):
    wb = por_nome['xl/workbook.xml'].decode('utf-8')
    for nome, ref in NOMES_DEFINIDOS.items():
        m = re.search(r'<definedName name="%s">([^<]*)</definedName>' % nome, wb)
        if not m:
            raise SystemExit(f'nome {nome} não encontrado')
        if ref is not None and m.group(1) != ref:
            raise SystemExit(f'nome {nome} aponta para {m.group(1)}, esperava {ref}')
        wb = wb.replace(m.group(0), '')
    por_nome['xl/workbook.xml'] = wb.encode('utf-8')

    # aba de cada parte, para a referência à própria aba sair sem o nome dela (como o Excel grava)
    rels = por_nome['xl/_rels/workbook.xml.rels'].decode('utf-8')
    aba_da_parte = {}
    for nome_aba, rid in re.findall(r'<sheet [^>]*?name="([^"]+)"[^>]*r:id="(rId\d+)"', wb):
        alvo = re.search(r'Id="%s"[^>]*Target="([^"]+)"' % rid, rels).group(1)
        aba_da_parte['xl/' + alvo.lstrip('/').replace('xl/', '')] = html.unescape(nome_aba)
    total = 0
    for parte_xml in [n for n in por_nome if n.startswith('xl/worksheets/sheet')]:
        t = por_nome[parte_xml].decode('utf-8')
        propria = "'" + aba_da_parte.get(parte_xml, '?').replace("'", "''") + "'!"
        def na_formula(m):
            nonlocal total
            f = m.group(2)
            for nome, ref in NOMES_DEFINIDOS.items():
                r = ref[len(propria):] if ref and ref.startswith(propria) else ref
                f, k = re.subn(r"(?<![A-Za-z0-9_.\['!\"])" + nome + r"(?![A-Za-z0-9_(])", r.replace('\\', '\\\\') if r else nome, f)
                if k and ref is None:
                    raise SystemExit(f'{nome} é usado em {parte_xml}')
                total += k
            return m.group(1) + f + m.group(3)
        t = re.sub(r'(<f(?: [^>]*)?>)([^<]*)(</f>)', na_formula, t)
        por_nome[parte_xml] = t.encode('utf-8')
    for n, d in por_nome.items():
        if n.endswith('.xml') and n.startswith('xl/'):
            for nome in NOMES_DEFINIDOS:
                if re.search(rb"(?<![A-Za-z0-9_.\['!\"])" + nome.encode() + rb"(?![A-Za-z0-9_(])", d):
                    raise SystemExit(f'sobrou o nome {nome} em {n}')
    print(f'ok etapa nomes: {total} usos trocados pela referência')


TRANSFORMS.append(etapa_nomes)
