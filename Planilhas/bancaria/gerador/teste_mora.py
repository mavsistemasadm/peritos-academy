import datetime, calendar, sys
sys.path.insert(0, '.')
from excel import Livro
exec(open('mora.py').read().split('# ---------- a tabela')[0].split('import datetime, html, re')[1].replace('TRANSFORMS.append(etapa_mora)', ''))

MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro']
def base(d):
    import re as _re
    m = _re.search(r'(\d+) de (\w+) de (\d{4})', d)
    if m: return datetime.date(int(m.group(3)), MESES.index(m.group(2)) + 1, int(m.group(1)))
    return datetime.date(1899, 12, 30) + datetime.timedelta(days=int(float(d)))

def taxa(d, crit, outra):
    if crit == 1: return 0.005
    if crit == 2: return 0.01
    if crit == 4: return outra
    if d < MARCO: return 0.01
    k = (d.year, d.month)
    conhecidas = [v for kk, v in sorted(TAXA_LEGAL.items()) if kk <= k]
    return conhecidas[-1] / 100

def juros(ini, fim, crit, outra):
    tot, d = 0.0, ini
    while d < fim:
        tot += taxa(d, crit, outra) / calendar.monthrange(d.year, d.month)[1]
        d += datetime.timedelta(days=1)
    return tot

L = Livro('pb-v24-teste.xlsx')
C, D, S = 'Configurações iniciais', 'Dados do Processo', 'Síntese do Contrato'
for aba, ref, v in [(C,'H17','Método PRICE'),(C,'N21','Não'),(C,'P23','Encargos contratuais'),(C,'L25','Não'),
  (D,'J20','IPCA'),(D,'J21','A partir do vencimento de cada parcela'),(D,'J23','% fixado judicialmente'),(D,'J24',0),(D,'J25',0.10),(D,'J26',1),
  (D,'J13','=DATE(2025,3,10)'),(D,'J14','=DATE(2025,4,10)'),(D,'J15','=DATE(2025,9,10)'),(D,'J29','=DATE(2026,2,15)'),
  (S,'J7','Empréstimo Pessoal'),(S,'J8','Pessoa física'),(S,'J10',10000),(S,'J11',0),(S,'J22',0),(S,'J24',946.84),
  (S,'J25','=DATE(2024,1,10)'),(S,'J26','=DATE(2024,2,10)'),(S,'J28',24),(S,'J31',0.08),(S,'J35',0.01),(S,'J37',0.02),(S,'J40',24),(S,'J42','Não')]:
    L.por(aba, ref, v)
III = 'III - PAGTO A MAIOR'
fim = datetime.date(2026, 2, 15)
for nome, crit, outra in [('Não há', 0, 0), ('0,5% a.m.', 1, 0), ('1% a.m.', 2, 0), (OP_LEI, 3, 0), (OP_OUTRA, 4, 0.02)]:
    L.por(D, 'J22', nome)
    if crit == 4: L.por(D, 'J27', outra)
    L.calcular()
    pior, linhas = 0, 0
    for n in range(30, 54):
        e, r = L.ler(III, f'E{n}'), L.ler(III, f'R{n}')
        if not e: continue
        esperado = juros(base(e), fim, crit, outra) if crit else 0
        pior = max(pior, abs(float(r) - esperado)); linhas += 1
    print(f'{nome:32} linhas={linhas} R30={L.ler(III,"R30")} maior diferença={pior:.2e} | Resumo E16={L.ler("Resumo Geral","E16")} D34={L.ler("Resumo Geral","D34")}')
L.fechar()
