import sys; sys.path.insert(0, '.')
from excel import Livro
L = Livro('pb-v24-teste.xlsx')
C, D, S = 'Configurações iniciais', 'Dados do Processo', 'Síntese do Contrato'
for aba, ref, v in [(C,'H17','Método PRICE'),(C,'N21','Não'),(C,'P23','Encargos contratuais'),(C,'L25','Não'),
  (D,'J20','IPCA'),(D,'J21','A partir do vencimento de cada parcela'),(D,'J22','1% a.m.'),(D,'J23','Não há'),
  (D,'J13','=DATE(2016,3,10)'),(D,'J14','=DATE(2016,4,10)'),(D,'J15','=DATE(2016,9,10)'),(D,'J29','=DATE(2026,2,15)'),
  (S,'J7','Empréstimo Pessoal'),(S,'J8','Pessoa física'),(S,'J10',50000),(S,'J11',0),(S,'J22',0),(S,'J24',4033.10),
  (S,'J25','=DATE(2016,1,10)'),(S,'J26','=DATE(2016,2,10)'),(S,'J28',120),(S,'J31',0.08),(S,'J35',0.01),(S,'J37',0.02),(S,'J40',120),(S,'J42','Não')]:
    L.por(aba, ref, v)
L.calcular()
III = 'III - PAGTO A MAIOR'
for n in (147, 148, 149):
    print(n, [L.ler(III, f'{c}{n}') for c in ('C', 'D', 'O', 'Q', 'R', 'S', 'T')])
q = sum(float(L.ler(III, f'Q{n}') or 0) for n in range(30, 150))
print('soma Q30:Q149 =', round(q, 2), '| Q150 =', L.ler(III, 'Q150'), '| Resumo D30 =', L.ler('Resumo Geral', 'D30'))
L.fechar()
