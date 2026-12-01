"""Etapa 3 da v2.4: repetição do indébito em dobro (art. 42, parágrafo único, do CDC).

Pergunta em Configurações iniciais!N29: Não / Sim (todo o período) / Sim (a partir
de 30/03/2021). A data é a da modulação do STJ (EAREsp 676.608): nos contratos
bancários, a dobra sem prova de má-fé vale para cobranças a partir dela.

O resumo dobra o pago a maior (D30) e os juros (D34) das parcelas pagas a partir
do corte, só onde a diferença é a favor do autor. Total, condenação e honorários
acompanham sozinhos, porque já somam D30 e D34. A aba III continua mostrando o
valor simples; a nota abaixo do total diz que houve dobra.
"""
OP_DOBRA = ['Não', 'Sim (todo o período)', 'Sim (a partir de 30/03/2021)']


def etapa_dobra(por_nome):
    pula = set(os.environ.get('DOBRA_PULA', '').split(','))
    pc = parte('Configurações iniciais')
    t = por_nome[pc].decode('utf-8')
    if 'cfg' not in pula:
     t = celula(t, 'H29', inline('H29', 363, 'Aplicar a repetição do indébito em dobro (art. 42 do CDC)?'))
     t = celula(t, 'N29', inline('N29', 450, 'Não'))
     for col in 'OPQR':
        t = celula(t, f'{col}29', f'<c r="{col}29" s="451"/>')
     t = celula(t, 'S29', '<c r="S29" s="452"/>')
    if 'ht' not in pula:
     t = re.sub(r'<row r="29"( spans="[^"]*")?', lambda m: f'<row r="29"{m.group(1) or ""} ht="15" customHeight="1"', t, count=1)
    if 'merge' not in pula:
     t = re.sub(r'<mergeCells count="(\d+)">', lambda m: f'<mergeCells count="{int(m.group(1)) + 1}"><mergeCell ref="N29:S29"/>', t, count=1)
    lista = ','.join(OP_DOBRA)
    if 'dv' not in pula:
     t = re.sub(r'<dataValidations count="(\d+)">',
               lambda m: f'<dataValidations count="{int(m.group(1)) + 1}">'
                         '<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1" '
                         'promptTitle="Repetição em dobro" prompt="Nos contratos bancários, o STJ (EAREsp 676.608) aplica a dobra às cobranças feitas a partir de 30/03/2021." '
                         f'sqref="N29:S29"><formula1>"{esc(lista)}"</formula1></dataValidation>', t, count=1)
    por_nome[pc] = t.encode('utf-8')

    cfg = "'Configurações iniciais'!$N$29"
    corte = f'IF({cfg}="{OP_DOBRA[2]}",DATE(2021,3,30),IF({cfg}="{OP_DOBRA[1]}",1,0))'
    iii = "'III - PAGTO A MAIOR'!"
    def extra(col):
        return (f'IF($Q$30>0,SUMIFS({iii}${col}$30:${col}$149,{iii}$E$30:$E$149,">="&$Q$30,'
                f'{iii}$T$30:$T$149,">0"),0)')
    pr = parte('Resumo Geral')
    t = por_nome[pr].decode('utf-8')
    # Q30 (fora da área de impressão): a data de corte, 0 = sem dobra
    if 'q30' not in pula:
     t = re.sub(r'(<row r="30"[^>]*>.*?)(</row>)', lambda m: m.group(1) + form('Q30', 0, corte).replace(' s="0"', '') + m.group(2), t, count=1, flags=re.S)
    if 'd' not in pula:
     t = celula(t, 'D30', form('D30', 218, f"IFERROR({iii}Q150+{extra('Q')},0)"))
     t = celula(t, 'D34', form('D34', 230, f"IFERROR({iii}S150+{extra('S')},0)"))
    if 'c' not in pula:
     t = celula(t, 'C30', form('C30', 217, 'IF($Q$30>0,"Pago a maior atualizado, em dobro","Valor atualizado pago a maior")', 'str'))
     t = celula(t, 'C34', form('C34', 229, 'IF($Q$30>0,"Juros (pagto. a maior), em dobro","Valor dos juros (pagto. a maior)")', 'str'))
    nota = ('IF($Q$30=0,"maior atualizados acrescidos de juros moratórios",IF($Q$30=1,'
            '"maior atualizados e juros, em dobro (art. 42 do CDC)",'
            '"maior atualizados e juros, em dobro a partir de 30/03/2021 (art. 42 do CDC)"))')
    m = re.search(r'<c r="C26" s="(\d+)"', t)
    if 'c26' not in pula:
     t = celula(t, 'C26', form('C26', m.group(1), nota, 'str'))
    por_nome[pr] = t.encode('utf-8')
    print('ok etapa dobra')


TRANSFORMS.append(etapa_dobra)
