from excel import Livro
L=Livro('pb-v24-teste.xlsx')
C,D,S='Configurações iniciais','Dados do Processo','Síntese do Contrato'
for aba,ref,v in [(C,'H17','Método PRICE'),(C,'N21','Não'),(C,'P23','Encargos contratuais'),(C,'L25','Não'),
  (D,'J20','IPCA'),(D,'J21','A partir do vencimento de cada parcela'),(D,'J22','1% a.m.'),(D,'J23','% fixado judicialmente'),(D,'J24',0),(D,'J25',0.10),(D,'J26',1),
  (D,'J13','=DATE(2025,3,10)'),(D,'J14','=DATE(2025,4,10)'),(D,'J15','=DATE(2025,9,10)'),(D,'J29','=DATE(2026,2,15)'),
  (S,'J7','Empréstimo Pessoal'),(S,'J8','Pessoa física'),(S,'J10',10000),(S,'J11',0),(S,'J22',0),(S,'J24',724.71),
  (S,'J25','=DATE(2024,1,10)'),(S,'J26','=DATE(2024,2,10)'),(S,'J28',24),(S,'J31',0.05),(S,'J35',0.01),(S,'J37',0.02),(S,'J40',24),(S,'J42','Não')]:
    L.por(aba,ref,v)
L.calcular()
P='Recálculo PRICE'
for ref in ['H5','H6','H7','H9','F9','F11']: print(P,ref,L.ler(P,ref))
R='Resumo Geral'
for ref in ['D30','D34','D46','G24','I45']: print(R,ref,L.ler(R,ref))
print('Indicadores D7',L.ler('Indicadores Calculo','D7'))
