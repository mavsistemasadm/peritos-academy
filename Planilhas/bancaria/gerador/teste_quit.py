"""Quitação antecipada: lê a aba V da cópia aberta ($1), depois de preencher o cenário."""
import sys
from excel import Livro
L = Livro.anexar(sys.argv[1])
C, D, S = 'Configurações iniciais', 'Dados do Processo', 'Síntese do Contrato'
for crit in sys.argv[2:]:
    for aba, ref, v in [(C,'H17','Método PRICE'),(C,'N21','Sim'),(C,'P23','Encargos contratuais'),(C,'L25','Não'),
      (D,'J20','IPCA'),(D,'J21','A partir do vencimento de cada parcela'),(D,'J22','1% a.m.'),(D,'J23','Não há'),
      (D,'J13','=DATE(2025,3,10)'),(D,'J14','=DATE(2025,4,10)'),(D,'J15','=DATE(2025,9,10)'),(D,'J29','=DATE(2026,2,15)'),
      (S,'J7','Empréstimo Pessoal'),(S,'J8','Pessoa física'),(S,'J10',10000),(S,'J11',0),(S,'J22',0),(S,'J24',724.71),
      (S,'J25','=DATE(2024,1,10)'),(S,'J26','=DATE(2024,2,10)'),(S,'J28',24),(S,'J31',0.05),(S,'J35',0.01),(S,'J37',0.02),(S,'J40',12),(S,'J42','Sim')]:
        L.por(aba, ref, v)
    L.calcular()
    V = 'V - QUIT. ANTEC.'
    print(sys.argv[1][:12], 'G6=', L.ler(V,'G6'), [L.ler(V, r)[:14] for r in ('F19','G19','F25','G25','G11','H14')])
