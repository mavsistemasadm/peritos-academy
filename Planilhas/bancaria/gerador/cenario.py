"""Preenche um cenário de cálculo na cópia de teste aberta. Uso: cenario.py METODO QUIT HON ATRASO"""
import sys
from excel import Livro
metodo, quit_, hon, atraso = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
L = Livro.anexar('pb-teste-stub.xlsm')
C, D, S = 'Configurações iniciais', 'Dados do Processo', 'Síntese do Contrato'
for aba, ref, v in [(C,'H17',metodo),(C,'N21',quit_),(C,'P23','Encargos contratuais'),(C,'L25','Não'),
  (D,'J20','IPCA'),(D,'J21','A partir do vencimento de cada parcela'),(D,'J22','1% a.m.'),(D,'J23',hon),(D,'J24',0),(D,'J25',0.10),(D,'J26',1),
  (D,'J13','=DATE(2025,3,10)'),(D,'J14','=DATE(2025,4,10)'),(D,'J15','=DATE(2025,9,10)'),(D,'J29','=DATE(2026,2,15)'),
  (S,'J7','Empréstimo Pessoal'),(S,'J8','Pessoa física'),(S,'J10',10000),(S,'J11',0),(S,'J22',0),(S,'J24',724.71),
  (S,'J25','=DATE(2024,1,10)'),(S,'J26','=DATE(2024,2,10)'),(S,'J28',24),(S,'J31',0.08),(S,'J35',0.01),(S,'J37',0.02),(S,'J40',int(atraso) and 20 or 24),(S,'J42',int(atraso) and 'Sim' or 'Não')]:
    L.por(aba, ref, v)
L.calcular()
print('J45 atraso =', L.ler(S, 'J45'), '| D30 =', L.ler('Resumo Geral', 'D30'), '| D46 =', L.ler('Resumo Geral', 'D46'))
