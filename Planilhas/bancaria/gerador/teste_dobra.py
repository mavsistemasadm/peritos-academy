import sys, datetime; sys.path.insert(0, '.')
from excel import Livro
exec(open('teste_120.py').read().split("L.calcular()")[0])
exec(open('teste_mora.py').read().split("L = Livro")[0].split("def taxa")[0].split("from excel import Livro")[1])
III, R, C = 'III - PAGTO A MAIOR', 'Resumo Geral', 'Configurações iniciais'
for op in ['Não', 'Sim (todo o período)', 'Sim (a partir de 30/03/2021)']:
    L.por(C, 'N29', op); L.calcular()
    corte = datetime.date(2021, 3, 30) if '2021' in op else datetime.date(1900, 1, 1)
    eq = es = 0.0
    for n in range(30, 150):
        e = L.ler(III, f'E{n}')
        if not e or op == 'Não': continue
        if base(e) >= corte and float(L.ler(III, f'T{n}')) > 0:
            eq += float(L.ler(III, f'Q{n}')); es += float(L.ler(III, f'S{n}'))
    q150, s150 = float(L.ler(III, 'Q150')), float(L.ler(III, 'S150'))
    d30, d34 = float(L.ler(R, 'D30')), float(L.ler(R, 'D34'))
    print(f'{op:30} D30={d30:10.2f} esperado={q150+eq:10.2f} | D34={d34:9.2f} esperado={s150+es:9.2f} | G24={float(L.ler(R,"G24")):10.2f}')
    print('   ', L.ler(R, 'C30'), '|', L.ler(R, 'C26'))
L.fechar()
