# Kit Bancário Profissional (pb.xlsm): relatório técnico

Análise feita em 25/10/2026 sobre a cópia de trabalho `pb.xlsm`. Li o XML cru, todas as fórmulas (openpyxl), os valores em cache (`data_only=True`), o VBA (olevba), o código M do Power Query (DataMashup em `customXml/item1.xml`) e as três fontes publicadas no Google. A original não foi tocada.

**Limitação de método.** O arquivo está em branco (modelo), então os valores em cache são zeros e `#VALUE!`. Não dá para conferir um caso real pelo cache. Conferi as fórmulas lendo cada uma e refazendo PRICE, Gauss e EJS em Python. Abrir no Excel com um caso de teste é o próximo passo recomendado.

---

## 0. Resumo executivo

**O que precisa de correção logo (afeta o resultado do laudo)**
1. **Juros pela Lei 11.960 quebram o cálculo.** `III - PAGTO A MAIOR!R30:R148` usa `VLOOKUP(E30,'Juros Lei 11960 Calculo'!$B$7:$E$318,6,TRUE)`: a coluna 6 não existe num intervalo de 4 colunas, e o resultado é `#REF!`. O `Resumo Geral!D34` tem `IFERROR(...,0)`, então **os juros de mora somem do resumo sem nenhum aviso**.
2. **TR não corrige nada.** `Indicadores Calculo!J10:J417` testa `"TaxaReferencial"` (sem espaço), e a lista da tela oferece `"Taxa Referencial"`. O IF devolve FALSE, e FALSE+1 = 1. Correção zero, sem erro.
3. **Honorários em % saem zerados.** `Resumo Geral!D46` multiplica `L15` (o valor em R$, `Dados do Processo!J24`) e não `L16` (o %, `J25`). Com "% fixado judicialmente" e J24 = 0, os honorários dão R$ 0. E o `visualizar` só imprime a aba de honorários quando `J24 > 0`.
4. **Índices desatualizados, e o usuário nunca os atualiza.** Correção vai até 02/2026 (INPC, IPCA) ou 03/2026. A Taxa Média do BACEN vai até 08/2025, e três modalidades até 09/2024. Os juros da Lei 11.960 estão em 0% desde 07/2025. Nenhuma consulta atualiza ao abrir, e a macro `Atualizartudo` não está ligada a nenhum botão. Cada comprador usa os dados congelados do dia em que o arquivo foi salvo. Meses sem índice contam como 0% e corrigem a menos, sem aviso.
5. **Não há Lei 14.905/2024** (IPCA e taxa legal SELIC − IPCA), nem série SELIC.
6. **O limite real é de 120 parcelas, não 240.** Vários lookups param na linha 134 (ver §5.3).
7. **`=TODAY()` na data do cálculo** (`Dados do Processo!J29`, e J30 = J29). Reabrir um cálculo salvo muda o resultado.

**Licença (hoje)**
- A licença tem quatro furos: abrir com macros desabilitadas, abrir no Mac, abrir sem internet, e `InStr`, que aceita qualquer pedaço de texto ("a", "@gmail.com"). Não existe prazo de acesso.
- A chave de API do Google e o ID da planilha de clientes estão escritos no VBA. Com eles, qualquer pessoa lê a coluna F da aba "Ensinio": hoje são 986 e-mails de clientes. Conferi só a contagem, sem ler o conteúdo. Isso é risco de LGPD.

---

## 1. Fluxo de uso

A navegação usa hiperlinks e formas no menu lateral (B8 a B29), repetido em cada aba de preenchimento. As guias ficam escondidas (`showSheetTabs="0"` e `DisplayWorkbookTabs = False`), e o Excel abre em tela cheia.

| Passo | Aba | Entradas (células desbloqueadas) | Validações |
|---|---|---|---|
| 0 | (abertura) | InputBox de e-mail (`Workbook_Open` → `VerificarEFechar`) | consulta ao Google Sheets |
| 1 | **Configurações iniciais** | H17 método de recálculo; N21 quitação antecipada; P23 critério de mora; L25 recálculo do IOF; O27 taxa própria; J32:J34 nome, registro e e-mail do profissional | listas: H17 (PRICE, GAUSS, EJS); N21 e L25 (Sim/Não); P23 (Encargos contratuais / Comissão de Permanência). Botões: "Enviar logo" (`teste_imagem2`) e "Excluir imagem" (`Retângulo18_Clique`) |
| 2 | **Dados do Processo** | J6:J10 vara, nº, autor, CPF/CNPJ, réu; J13:J17 datas; J20 índice; J21 termo inicial dos juros; J22 taxa de juros; J23:J26 honorários; J29 e J30 datas do cálculo | J20: INPC, IGP-M, IPCA, IPCA-e, Taxa Referencial, Justiça Federal; J21: 5 termos; J22: Não há, 0,5% a.m., 1% a.m., Lei 11960/2009; J23: Não há, %, Valor |
| 3 | **Síntese do Contrato** | J7 modalidade; J8 PF/PJ; J9 nº do contrato; J10/J11 valor e entrada; J13:J21 tarifas, cada uma com N13:N21 "Excluir do recálculo?"; J22 IOF financiado; J24 parcela; J25 assinatura; J26 1ª parcela; J28 nº de parcelas; J29 e J30 sistema e cláusula de capitalização; J31 taxa mensal; J35:J37 mora, comissão, multa; J40 parcelas pagas; J42 há atraso? | J7: 8 modalidades; J29: Não informado/PRICE/SAC; J30: capitalização |
| 4 | **Pagamentos** | C13:D251 data e valor pagos (239 linhas) | já vem preenchida com fórmulas (data paga = vencimento, valor = parcela contratada). O usuário digita por cima |
| 5 | "Visualizar cálculo" | botão → macro `visualizar` | |
| 6 | "Gerar PDF" | botão → `Imagem10_Clique` | |
| 7 | "Salvar" / "Sair" | `SalvarPlanilhaComOpcaoCancelar` / `FecharExcel` | |

Campos coletados e **nunca usados em fórmula**:
- Síntese: J9 (nº do contrato, que nem aparece no resumo), J29 (sistema de amortização), J30 (capitalização), J36 (comissão de permanência pactuada).
- Dados do Processo: J16 (prescrição, só exibida no resumo; nenhum corte é aplicado) e J17 (trânsito em julgado).
- Configurações: Z6:Z8.

Validações órfãs:
- `Dados do Processo!J37` (cheque especial PF/PJ, conta garantida) não está ligada a nada.
- `IV - PARC ATRASO!G10:H10` (Comissão / Critério Legal) também não.

O que cada aba entrega:

| Aba | Entrega |
|---|---|
| Resumo Geral | tela final e capa do PDF: saldo a favor de quem, total da condenação, honorários, gráficos de evolução e diferença de parcela |
| Cálculo Inst. Financeira | evolução do contrato como o banco fez |
| Recálculo PRICE / GAUSS / EJS | contrato refeito pelo método escolhido |
| III | o que foi pago a mais, corrigido e com juros |
| IV | as parcelas em atraso, recalculadas |
| V | o valor para quitar antes do prazo |
| VI | os honorários fixados em valor, atualizados |
| IOF | IOF recalculado |

---

## 2. Metodologia de cálculo, aba por aba

### 2.1 Cálculo Inst. Financeira (o que o banco fez)

- `F5 = Síntese!J23`: o capital total (valor − entrada + juros de carência + tarifas + IOF financiado).
- `F6` é a parcela, e `F8 = RATE(F7,F6,F5)` é a **taxa efetiva implícita**.
- `F10 = F8/F9 − 1` é o "% de juros cobrado a mais".
- A tabela PRICE, das linhas 15 a 254 (240 parcelas):
  - juros `G = F8 × saldo anterior`;
  - amortização `F = parcela − juros`;
  - saldo `I = I − H + G`.
- A matemática está certa.
- **Ressalva:** `RATE` supõe 30 dias até a 1ª parcela. Se a 1ª parcela vence em 45 ou 60 dias, a taxa "cobrada" sai **inflada**. No meu teste, com 60 dias, o banco cobra 2% e a planilha diz 2,18%. Isso infla F10 e pode afetar a escolha da taxa.
- Os vencimentos (D16:D254) vêm de `IOF Não Financiado!J7:J245`, que trata vencimento no dia 29, 30 ou 31 com `EDATE($F$6,n)`. Funciona, mas a coluna H dessa aba compara com referência relativa que "escorrega" (`H7` usa G5, `H8` usa G6). É inofensivo porque o EDATE a partir da 1ª data já corrige.

### 2.2 Taxa de recálculo (Recálculo PRICE!F9, usada pelos três métodos)

```
F9 = IF(Config!O27>0, O27, IF(H9>=30%, MIN(H5:H8), MIN(H5:H8)))
H5 pactuada | H6 efetiva (RATE) | H7 Taxa Média BC na assinatura | H8 taxa informada
```

- Os dois ramos do IF são iguais. A regra dos 30% nunca foi implementada.
- Na prática a regra é: **sempre a menor entre pactuada, efetiva e taxa média**.
- Não existe tolerância de abusividade, como "média + 50%" ou o critério do REsp 1.061.530. Se a pactuada estiver 1% acima da média, a planilha já troca pela média. Isso é uma escolha jurídica que a tela não declara.
- **Risco de dados:** H7 vem de `Síntese!J47` (VLOOKUP no 1º dia do mês da assinatura). Para assinatura depois de 08/2025 ele vale 0, vira `""`, e o MIN ignora. **Sem aviso, a taxa média deixa de limitar.**
- J47 mapeia 8 modalidades para as colunas B a I de `Taxa Media BC`. Cheque especial e conta garantida existem na fonte (J a L), mas a planilha não as usa.

### 2.3 Recálculo PRICE

- `F8 = capital + IOF (cobrado, ou o menor entre cobrado e recalculado se L25 = Sim) + tarifas não excluídas (Síntese!R22)`.
- `F11 = PMT(F9,F10,F8)`. A tabela é a amortização francesa padrão.
- Correta.

### 2.4 Recálculo GAUSS

- `K8 = F8·(1+i·n) / (n·(1+i·(n−1)/2))`. É a fórmula de Gauss (juros simples) **correta**. Refeita: 10.000 a 2% em 24 parcelas dá 501,36.
- Os juros são distribuídos pela soma dos dígitos: `K6 = juros totais / (n(n+1)/2)`, e na parcela k entram (n−k+1)·K6 (regra 78, decrescente). É uma convenção válida, mas o laudo deveria dizer qual foi usada.
- Rótulos trocados: K5 "Taxa efetiva" e K6 "Taxa BC" são índices auxiliares. `D254` aponta para C253 (inofensivo).

### 2.5 Recálculo EJS (juros simples por equivalência, MAJS)

- `G11 = PV / Σ 1/(1+i·k)`, com a soma montada em Y:AA.
- Amortização da parcela k = `PMT/(1+i·k)`.
- **Correto**: 10.000 a 2% em 24 parcelas dá 514,38.
- As colunas de juros (J:M) só demonstram o acumulado, sem capitalizar.

### 2.6 III: Pagamento a mais

Linhas 30 a 148. Para cada parcela paga:
- F: dias de atraso, por `DAYS360(vencimento, pagamento)`.
- G: a parcela recalculada.
- Parcela paga em atraso:
  - pelo critério "Encargos": H/I corrigem pelo índice (cumulado K do mês do pagamento ÷ mês do vencimento − 1); J são juros de mora simples (`J35/30 × dias`); L é a multa;
  - pelo critério "Comissão de permanência": usa a taxa recalculada por dia (`F9/30 × dias`), sem juros nem multa juntos (Súmula 472, correto).
- O: diferença = pago (Pagamentos!D) − devido.
- P: fator de correção até a data-base (`Indicadores Calculo!L`).
- R: juros de mora sobre a diferença.
  - Termo inicial em `O153`. O código 1 ("a partir do vencimento") devolve o número **5** (um truque: "data" 05/01/1900), e assim cada parcela usa a própria data de pagamento.
  - Códigos 2, 3 e 4 usam ajuizamento, citação ou sentença. Se essas datas estiverem como "Não informado", o resultado é `#VALUE!`.
  - Taxa: 0,5% ou 1% a.m. simples, por DAYS360/30. A Lei 11.960 está **quebrada** (item 0.1).
- T: diferença + juros. Totais na linha 150.
- **Não há repetição em dobro** (art. 42, parágrafo único, do CDC), nem opção para ela.
- **A prescrição informada não corta nada.**

### 2.7 IV: Parcelas em atraso

- Da 1ª parcela atrasada até `ultima_parcela_atraso` (L14), atualizadas até `Dados do Processo!J30`.
- Pelo critério "Encargos":
  - M = parcela recalculada × fator do índice;
  - N = **meses inteiros** (`DATEDIF "m"`) × juros a.m.;
  - P = multa sobre M.
- Pelo critério "Comissão": K = parcela × (taxa/30 × dias), sem cumular juros e multa (correto).
- **Inconsistência:** a III conta juros por dia (DAYS360/30) e a IV por mês inteiro. A célula G18 "30 dias" é só texto.
- R (valor pago) está fixo em 0.
- A aba está **desprotegida** (ver o bug do `ajusta_parc_atraso` no §4).

### 2.8 V: Quitação antecipada

- Começa na parcela seguinte às pagas (ou depois da última atrasada).
- PRICE: `PV(i, E, 0, parcela)`, desconto composto. GAUSS e EJS: `parcela/(1+i·E)`, desconto racional simples. A ideia está certa.
- `E = DATEDIF(data-base, vencimento,"m") + 1` desconta **um mês a mais** (uma parcela que vence em 15 dias é descontada por 1 mês). Isso favorece o devedor. Verificar se é intencional.
- `D20 = DATE(ANO, MÊS+1, DIA(D19))` desliza nas parcelas de dia 29, 30 ou 31 (31/01 vira 03/03).
- `criterio_recalc`, nome em `V!G6`, devolve 2 para EJS e para GAUSS. Está correto (os dois descontam por juros simples).

### 2.9 IOF (Não Financiado e Financiado)

- O IOF de cada parcela é `amortização × (alíquota diária × min(dias,365)) + amortização × 0,38%`. Alíquota diária: 0,0082% (PF) ou 0,0041% (PJ), em `IOF Não Financiado!C13`. É o modelo do Decreto 6.306/2007, certo.
- O IOF financiado faz **uma única iteração** de "gross-up" (base = financiado + tarifas + IOF não financiado). O valor exato exige ponto fixo, então sai um pouco abaixo.
- A taxa usada é sempre a do **Recálculo PRICE**, mesmo quando o método é GAUSS ou EJS.
- **Atualização legal a conferir:** desde 06/2025 (Decretos 12.466 e 12.499/2025) o IOF de crédito para **PJ** passou a 0,0082% ao dia e o adicional a 0,95%. A planilha tem 0,0041% e 0,38% fixos.

### 2.10 Correção monetária (Indicadores Calculo)

- Uma linha por mês, de 01/1997 a 12/2030.
- Para cada mês, `J = 1 + índice escolhido` e `K = produto acumulado`.
- O fator de correção é `L = K(mês da data-base) ÷ K(mês do evento)`. Ele inclui o índice do mês da data-base e exclui o do mês do evento.
- É uma convenção aceitável, mas o laudo não diz qual foi usada.
- Contratos ou pagamentos **antes de 1997** caem fora.
- Índices disponíveis: INPC, IPCA, TR (quebrada), IPCA-E, IGP-M, "Justiça Federal". A coluna "MODULAÇÃO SFT" (o certo seria STF) vem da fonte e **não é usada**.

### 2.11 Juros Lei 11.960 Calculo

- A taxa mensal de juros da poupança é somada, em juros simples, do mês até a data do cálculo (coluna E, de trás para a frente).
- Até 06/2009 os valores estão escritos à mão (0,5%). De 07/2009 em diante vêm da fonte.
- Defeitos:
  - `E2 = data_base_juros` aponta para `Dados do Processo!H36`, que é um **código de 0 a 4**, não uma data. O filtro da coluna D nunca filtra (é inofensivo, porque quem consulta escolhe a linha).
  - `E318` tem `#REF!`.
  - **10/2024 = 0,06%** na fonte. É erro de digitação: a fonte registra "SELIC 1,08%" naquele mês, e o certo seria 10,75%, logo 0,5%.
  - De 07/2025 em diante tudo é 0%.

### 2.12 VI: Honorários e Resumo Geral

- A VI atualiza **apenas** o valor fixado (J24), da data da sentença (J15) até hoje, pelo índice. Das 18 mil fórmulas, **11.824 têm `#REF!`**: são blocos mortos de uma versão antiga, nas linhas 193 a 2859, repetidos 10 vezes.
- A III também tem um bloco morto com 816 `#REF!` (linhas 330 a 431).
- Resumo:
  - `G24 = D30 + D34 − D38 − D42 + D46` é o saldo líquido;
  - `I45 = D30 + D34 + D38 + D42 + D46` é o "Total da condenação". Ele **soma** atraso e quitação, que são dívidas do autor, enquanto G24 as subtrai. Os sinais não batem;
  - os honorários D46 têm o bug do item 0.3;
  - o "e-mail" do rodapé (C54) mostra o e-mail do profissional, mas o **hiperlink está fixo em `mailto:marlos@mhcalculos.com.br`**, que vai junto no PDF do cliente.

---

## 3. Fontes de dados externas: contrato atual e como trocar

### 3.1 Como a planilha lê o Google hoje

- **São três consultas do Power Query** (conexões "Consulta - …", OLE DB Mashup). Cada uma alimenta uma QueryTable/Tabela:
  - `Indicadores WEB!A1:H662`;
  - `Juros Lei 11960 WEB!A1:B400`;
  - `Taxa Media WEB!A1:L239`.
- Código M (o mesmo padrão nas três):
  ```
  Csv.Document(Web.Contents("https://docs.google.com/spreadsheets/d/e/2PACX-…/pub?output=csv"),
               [Delimiter=",", Columns=N, Encoding=65001, QuoteStyle=QuoteStyle.None])
  → Table.PromoteHeaders → Table.TransformColumnTypes (date, Percentage.Type)   // cultura pt-BR
  ```
  Ou seja: CSV de uma planilha do Google "publicada na web", sem autenticação.
- **Quando atualiza:** só com "Atualizar tudo" manual. A conexão não tem `refreshOnLoad`, e a macro `Atualizartudo` (`ActiveWorkbook.RefreshAll`) **não está ligada a botão nenhum**. A tela cheia esconde a faixa de opções. Na prática, **os dados que o comprador usa são os do dia em que o dono salvou o arquivo** (última impressão registrada: 06/03/2026, o que bate com os índices até 02 e 03/2026).
- **Sem internet:** nada acontece. O cálculo usa os dados em cache, sem avisar a idade deles.
- Conferi as três URLs hoje. O conteúdo online é **igual** ao cache: as fontes estão paradas.

### 3.2 Contrato de dados (o que o código depende, além das colunas)

| Fonte (aba WEB) | Colunas | Formato | Quem lê | Como lê |
|---|---|---|---|---|
| Indicadores WEB | `Mês/ano, INPC, IPCA, TR, IPCA-E, IGP-M, MODULAÇÃO SFT, MANUAL JUSTIÇA FEDERAL` | `MM/AAAA`; valores `"0,330%"` (vírgula decimal e %, entre aspas) | Indicadores Calculo C:H | **por endereço fixo de célula**: `C10='Indicadores WEB'!B255` (01/1997) … `C417=…!B662` (12/2030) |
| Juros Lei 11960 WEB | `(vazia), Mês/ano, Meta Taxa SELIC ANO, Meta mensalizada, % de juros (a.m.)`. O M remove as três do meio e fica só `Mês/ano` + `% de juros` | idem | Juros Lei 11960 Calculo C61:C318 | **por endereço fixo**: `C61='…WEB'!B143` (07/2009) … B400 |
| Taxa Media WEB | `DATA` + 11 modalidades (cap. giro ≤ e > 365, empréstimo pessoal, veículos, consignado INSS, público, privado, composição de dívida, conta garantida, cheque especial PJ e PF) | idem, % a.m. | Taxa Media BC B:I | por linha da Tabela (`Taxa_Media_WEB[[#This Row],[…]]`), mas **as datas da coluna A da aba BC estão escritas à mão** |

**Regras implícitas que uma fonte nova precisa respeitar, senão o cálculo erra sem erro aparente:**
1. Uma linha por mês, na **mesma posição** de hoje: Indicadores começa em 01/1976 (com o salto de 1979 que existe hoje), Juros em 10/1997, Taxa Média em 03/2011. Uma linha a mais ou a menos desloca todos os índices um mês.
2. As linhas futuras já existem e vão até **12/2030**. Os cálculos param ali.
3. Mês ainda sem dado vem vazio ou 0, e a planilha o trata como **0%**, não como faltante.
4. Os nomes dos cabeçalhos precisam bater: o M e a Tabela os citam pelo nome.

### 3.3 Séries usadas, periodicidade e última linha com dado (cache = online, 25/10/2026)

| Série | Periodicidade | Desde | Último dado | Usada? |
|---|---|---|---|---|
| INPC | mensal | 01/1976 | **02/2026** | sim |
| IPCA | mensal | 02/1980 | **02/2026** | sim |
| TR | mensal | 07/1988 | 03/2026 | sim, mas **quebrada** |
| IPCA-E | mensal | 01/1992 | 03/2026 | sim |
| IGP-M | mensal | 06/1989 | 03/2026 | sim |
| "Modulação STF" | mensal | 05/1996 | 03/2026 | **não** |
| Manual Justiça Federal | mensal | 01/2006 | 02/2026 | sim |
| Juros Lei 11.960 (poupança: 0,5% ou 70% da SELIC) | mensal | 10/1997 | **06/2025** (07/2025 em diante = 0; 10/2024 errado) | sim, mas **quebrada** na III |
| Meta SELIC anual e mensalizada | mensal | | 06/2025 | só na fonte, o M descarta |
| Taxa média BACEN, 8 modalidades (cap. giro ≤ e > 365, emp. pessoal, veículos, consig. INSS, público, privado, composição de dívida) | mensal | 03/2011 | **08/2025** | sim |
| Taxa média: conta garantida, cheque especial PJ e PF | mensal | 03/2011 | **09/2024** | **não** |
| SELIC (série própria), taxa legal (Lei 14.905/2024), CDI, IPCA-15 | | | | **não existem** |

### 3.4 Trocar a fonte por um endpoint HTTPS nosso

- **A troca mais barata e segura é um CSV com o mesmo formato.**
  - Basta trocar a URL dentro do `Web.Contents` nas três consultas. Isso exige abrir o Power Query no Excel do Windows e salvar uma versão nova do arquivo.
  - O endpoint precisa devolver **exatamente** as mesmas colunas, a mesma ordem de linhas e o mesmo formato pt-BR (`"0,33%"`). Também pode devolver número com ponto, se o passo `TransformColumnTypes` for ajustado para a cultura en-US.
  - Os dados podem vir da API SGS do BACEN. Códigos que conheço (conferir antes de usar): IPCA 433, INPC 188, IGP-M 189, IPCA-E 10764, SELIC mensal 4390, TR 226. As taxas médias por modalidade são séries próprias do SGS.
- **JSON é possível, mas custa mais:**
  - no Power Query, `Json.Document` e o reshape precisam ser reescritos;
  - pelo VBA, o `JsonConverter` do projeto usa `Dictionary`, e o projeto **não referencia** o Scripting Runtime. Ele nem compila hoje, e não existe no Mac.
- **O que muda junto, obrigatoriamente:**
  1. **disparar a atualização**: `RefreshAll` no `Workbook_Open` ou no `visualizar`, com `BackgroundQuery = False` para o cálculo não rodar com dado pela metade (hoje `background="1"`);
  2. mostrar na tela a data do último dado de cada série e avisar quando o mês do cálculo passar dela;
  3. o leitor de endereço fixo das abas "Calculo" e as datas escritas à mão da Taxa Media BC vão até 2030. Ou estendo as duas, ou troco por XLOOKUP/INDEX-MATCH por data, que deixa de depender da posição;
  4. criar as colunas novas (SELIC, taxa legal 14.905) e as opções na lista de `Dados do Processo!J20` e `J22`;
  5. as abas WEB precisam continuar **desprotegidas** (QueryTable não escreve em aba protegida), ou a macro as desprotege e protege de novo em volta do refresh;
  6. Power Query no **Mac**: o suporte a fonte web/CSV é parcial e varia por versão. No Excel Online e no Google Sheets a consulta não atualiza. Conferir no Mac antes de prometer "automático" para todos.

---

## 4. Macros

Mapa de nomes: Planilha1 = Vamos começar!, 10 = Dados do Processo, 15 = Síntese, 18 = Configurações, 20 = Resumo, 5 = Cálculo IF, 6 = PRICE, 16 = GAUSS, 17 = EJS, 7 = III, 8 = IV, 9 = V, 13 = VI, 14 = Pagamentos, 4 = IOF Não Fin.

### 4.1 Licença (como é hoje)

- `EstaPastaDeTrabalho.Workbook_Open` liga a tela cheia, esconde guias e barras e chama `Módulo6.VerificarEFechar`.
- `VerificarEFechar` pede o e-mail por `InputBox`:
  - vazio: fecha sem salvar;
  - `VerificarAcesso(email)`: abre;
  - qualquer outra resposta: mensagem com o WhatsApp **(48) 99614-0126** (fixo no código) e fecha.
- `VerificarAcesso`:
  - faz `CreateObject("MSXML2.XMLHTTP")` e GET síncrono em `https://sheets.googleapis.com/v4/spreadsheets/<ID>/values/Ensinio!F:F?key=<CHAVE>`;
  - **a chave de API e o ID estão escritos no código**;
  - faz `InStr(resposta, email) > 0`.
- O UserForm1 **não** é a tela de login. É resto de uma versão antiga (ver 4.4).

Fragilidades da licença:

| Situação | O que acontece |
|---|---|
| Macros desabilitadas (o padrão para arquivo baixado da internet) | nenhuma verificação. A planilha abre inteira |
| Excel no **Mac** | `MSXML2.XMLHTTP` não existe → erro 429 sem tratamento → a macro para, **a planilha fica aberta e utilizável** |
| **Sem internet** ou Google fora | `request.send` dá erro de execução → mesmo resultado: **libera** |
| Google responde 403 ou cota estourada | o InStr não acha → **fecha** (barra quem pagou) |
| Lista com maiúsculas ou espaços (22 e 7 entradas hoje) | `InStr` diferencia maiúsculas: quem digita em minúscula é barrado |
| Qualquer pedaço de texto ("a", "gmail.com", "values") | **libera**: InStr busca substring no JSON inteiro |
| Prazo | **não existe**. Só a presença na coluna F. Tirar o acesso exige apagar a linha à mão |
| Privacidade | com a chave do código, qualquer pessoa baixa a coluna F. Hoje são 986 e-mails (planilha compartilhada por link) |

**Para "ativar uma vez e bloquear sozinha quando o acesso acabar":**
- endpoint nosso, `POST /licenca` com e-mail (normalizado em minúsculas e sem espaços) e um id da máquina, que devolve `{ok, expira_em, assinatura}` (HMAC/Ed25519);
- a macro guarda o token numa propriedade do documento ou num nome oculto e confere a assinatura e a data **offline** a cada abertura;
- revalida online a cada N dias, e com o token vencido bloqueia;
- tratar erro sempre (`On Error`) e decidir de propósito o que fazer offline: liberar até `expira_em`.
- No **Mac** não há MSXML/WinHttp. As saídas são `AppleScriptTask` (exige instalar um script na pasta do Excel), `MacScript("do shell script ""curl …""")` (obsoleto), ou deixar o Power Query buscar a licença. Isso precisa de teste.
- **Limite honesto:** qualquer licença em VBA cai se a pessoa desabilitar as macros. Para dificultar, as abas de cálculo precisam ficar `xlSheetVeryHidden` e só aparecer pela macro depois da licença validada. Hoje todas estão "visíveis", só com as guias escondidas.

### 4.2 Os três recursos a preservar: como funcionam e o que pode quebrar

**(a) PDF com a logo**
- "Enviar logo" (`Módulo4.teste_imagem2`):
  - abre `GetOpenFilename` (só .jpg) e grava a imagem como **cabeçalho de página** (`PageSetup.CenterHeaderPicture`, `CenterHeader = "&G"`, 70,5 pt) em 10 abas: Síntese, Resumo, Cálculo IF, PRICE, GAUSS, EJS, III, IV, V, VI;
  - também mostra a imagem no controle `Image1` da aba Configurações (`LoadPicture`).
- "Excluir imagem" (`Retângulo18_Clique`) limpa os cabeçalhos.
- "Gerar PDF" (`Imagem10_Clique`):
  - escolhe as abas pelas mesmas 24 combinações do `visualizar` (método, quitação, `Síntese!J45` atraso, `Dados!J24` honorários);
  - seleciona o grupo e faz `ExportAsFixedFormat xlTypePDF` em `ActiveWorkbook.Path & "\" & "Cálculo_Revisional_Bancário_<data>.pdf"`, e abre o PDF;
  - a logo sai porque está no cabeçalho de impressão.
- Já quebrado hoje:
  - `Imagem10_Clique` **não** chama os `ajusta_*`. Sem ter clicado em "Visualizar" antes, o PDF sai com centenas de linhas vazias e `#VALUE!`;
  - no Mac, `ChDrive "C"` e `ChDir "C:\"` dão erro antes de abrir o diálogo, `LoadPicture`/`Image1` (ActiveX) não existem, e o caminho com `\` gera arquivo com nome estranho na pasta errada (mais a permissão do sandbox);
  - se o arquivo nunca foi salvo (aberto direto do e-mail), `Path` aponta para uma pasta temporária.
- Pode quebrar ao trocar a licença ou a fonte se:
  - a licença nova fechar o arquivo offline ou lançar erro antes de o usuário chegar ao botão;
  - as abas forem renomeadas: o PDF e o visualizar citam os **nomes**;
  - as abas de cálculo passarem a `VeryHidden`: o `Sheets(Array(...)).Select` falha com aba oculta, então é preciso exibi-las antes e esconder depois.

**(b) "Visualizar cálculo" (atualiza, esconde linhas, mostra a prévia)**
- `Módulo4.visualizar` tem 24 ramos: método × quitação (`Config!N21`) × atraso (`Síntese!J45`) × honorários (`Dados!J24`).
- Cada ramo chama os `PlanilhaX.ajusta_*` das abas envolvidas:
  - põe o cálculo em manual;
  - chama `Reexibir_*`, que desprotege com a senha e reexibe;
  - desprotege, reexibe a faixa e esconde, linha a linha, as linhas cuja coluna C (B na aba Pagamentos) está vazia;
  - protege de novo e devolve o cálculo ao automático.
- Faixas: Cálculo IF 19 a 254, PRICE 20 a 254, GAUSS 17 a 254, EJS 17 a 255, III 29 a 148, IV 23 a 144, V 20 a 254.
- Depois faz `Worksheets(Array(...)).PrintPreview`.
- A aba Pagamentos esconde as linhas sozinha (`Worksheet_Activate`).
- Defeitos atuais:
  - EJS + quitação + atraso sem honorários (com J40 = 0) mostra **"Recálculo PRICE"** no lugar de EJS;
  - EJS + quitação + atraso + honorários mostra **"Recálculo GAUSS"**;
  - há dois ramos duplicados que nunca rodam;
  - `ajusta_parc_atraso` termina com `Planilha5.Protect` em vez de `Planilha8`, e por isso a IV fica desprotegida;
  - o IOF nunca entra na prévia nem no PDF;
  - honorários em % nunca entram (a condição é J24 > 0);
  - `Planilha14.Reexibir` não desprotege, e dá erro se for chamado.
- Pode quebrar ao trocar a fonte: o refresh das consultas é em segundo plano (`background="1"`). Se a atualização nova for disparada no `visualizar` sem `BackgroundQuery=False`/`RefreshAll` síncrono, o cálculo esconde as linhas e mostra a prévia com dado pela metade. Uma senha de proteção nova precisa ser trocada nas **9 rotinas** que a citam.

**(c) Só as abas de preenchimento ficam editáveis**
- 19 abas têm proteção SHA-512 (100 mil iterações). As células de entrada estão desbloqueadas (Configurações 8, Dados 19, Síntese 45, Pagamentos C:D).
- Sem proteção:
  - as 3 abas WEB, de propósito: o Power Query precisa escrever nelas. Efeito colateral: o usuário pode editar índices;
  - a IV, por bug.
- Guias escondidas pela janela, não pela estrutura: **não há proteção de estrutura da pasta**. As senhas das abas estão em **texto puro** no VBA, e o projeto VBA tem senha (DPB), que é contornável.
- Pode quebrar:
  - se a nova fonte de índices for gravada por VBA nas abas WEB protegidas (precisa desproteger antes);
  - se a licença passar a esconder abas (ver a), e o `visualizar`/PDF precisam exibi-las antes de selecionar.
- Uma proteção de estrutura nova (para impedir reexibir) exige que toda macro que mexe na visibilidade a desproteja antes.

### 4.3 Outras macros úteis

- `SalvarPlanilhaComOpcaoCancelar` ("Salvar"): `GetSaveAsFilename` + `SaveAs`. Compara com `"Falso"` (só funciona com o Excel em português, porque o retorno é Boolean). O filtro `*.xlsm` não existe no Mac.
- `FecharExcel` ("Sair"): `Application.Quit` fecha **todas** as pastas abertas.
- `Workbook_WindowResize` força tela cheia a cada redimensionamento.

### 4.4 Código morto e resíduos

- `Módulo1.Exportar_PDF`, `Módulo2.Salvar_PDF` e `Planilha20.Salvar_PDF_resumo` citam abas que **não existem mais** ("RESUMO GERAL", "SINT. CONTRATO", "I - INST. FINAN. PRICE", "II - RECALC. PARCELAS") e o caminho de rede `\\mh-srv01\PERITOS_ACADEMY\…`.
- `SalvarPDF_Darlan` existe **duas vezes** (Módulo2 e Planilha20). Usa `Módulo3.selecionar` e não está ligada a botão nenhum.
- `Módulo3.selecionar` e `UserForm1` ("Selecionar planilha") leem `Planilha1.G15…G29` ("Vamos começar!"), que estão vazias. Selecionariam abas erradas (inclusive a IOF), sem GAUSS nem EJS.
- `Agrupar7_Clique` está vazio, mas os botões do menu o chamam. A navegação funciona pelo hiperlink.
- Eventos vazios em EstaPastaDeTrabalho. `JsonConverter` (VBA-JSON) não é usado e não compila sem o Scripting Runtime.
- Referências do projeto: stdole, Office, MSForms, este último com caminho `C:\Users\Marlos\AppData\…`.
- Nomes definidos: `pay` (`Cálculo IF!A16:A369`) não é usado (a coluna A está vazia). `criterio_recalc`, `quant_parcela` e `ultima_parcela_atraso` são usados.

---

## 5. Problemas e riscos, por prioridade

### 5.1 Erram o laudo sem avisar (P0)
1. Lei 11.960: `#REF!` em III!R e juros zerados no resumo (§2.6).
2. TR: `"TaxaReferencial"` em Indicadores Calculo!J, correção = 0.
3. Honorários em %: Resumo!D46 usa L15 em vez de L16, e o visualizar/PDF os ignora.
4. Índices parados (02/2026; taxa média 08/2025; juros 06/2025), com mês faltante = 0% e nenhuma atualização no uso.
5. Taxa média = 0 para contratos depois de 08/2025, e o teto de juros some sem aviso.
6. `=TODAY()` faz o cálculo salvo mudar ao reabrir.
7. Juros 10/2024 = 0,06% na fonte.
8. Total da condenação (I45) com sinais incoerentes com o saldo (G24).
9. Na III, a linha 149 não tem fórmula e os totais somam até a 148: o **120º pagamento nunca entra**.

### 5.2 Legais e metodológicos (P1)
- Sem Lei 14.905/2024 (IPCA e taxa legal) e sem SELIC.
- Sem repetição em dobro.
- Prescrição não aplicada.
- Abusividade = qualquer valor acima da média.
- IOF PJ de 2025.
- RATE ignora carência e infla a taxa cobrada.
- Juros por dia na III e por mês na IV.
- O desconto da quitação usa um mês a mais.
- Contrato antes de 1997 fica sem índice.
- Modalidades ausentes: cartão, cheque especial e conta garantida (os dados existem), imobiliário, rural, CDC de bens.
- A opção SAC (Síntese!J29) é coletada, mas não existe recálculo SAC.

### 5.3 Limites de tamanho (P1)
- Tabelas de evolução: 240 parcelas.
- Pagamentos: 239.
- **Mas** vários pontos param em 120:
  - Síntese!J45 (`D14:E134`);
  - IV!C23 (`C14:C134`);
  - V!G13 (`C15:D134`);
  - Resumo E84:G85 (`C14:I134`);
  - III!N30 usa `Pagamentos!$B$13:$D$134` (122 pagamentos), enquanto E30 usa até 254;
  - III calcula até 119 pagamentos.
- **Na prática o arquivo é confiável até 120 parcelas.** Num financiamento de 180 meses ele erra calado, porque o lookup aproximado devolve a última linha.
- Datas: todas as tabelas de índice terminam em **12/2030**.

### 5.4 Licença, segurança e privacidade (P0 para o negócio)
- Os furos do §4.1: macros desligadas, Mac, offline e substring.
- Chave do Google e ID da lista de clientes no código, com 986 e-mails expostos.
- Senhas das abas em texto puro.
- Sem proteção de estrutura. IV e abas WEB editáveis.
- WhatsApp e e-mail do dono fixos no código (VBA e hiperlink do Resumo C54).

### 5.5 Compatibilidade
- **Mac:**
  - a licença falha e libera;
  - "Enviar logo" quebra (ChDrive, ActiveX, LoadPicture);
  - o PDF sai com caminho errado;
  - "Salvar" tem filtro incompatível;
  - refresh do Power Query parcial;
  - tela cheia funciona de outro jeito.
- **Excel Online:** VBA não roda. Sem licença, sem visualizar, sem PDF com seleção de abas, sem esconder linhas. Power Query web com restrições.
- **Google Sheets:** perde macros e Power Query (dados congelados). As referências estruturadas da Taxa Media BC e o `DAYS360` com TRUE podem mudar.
- **LibreOffice:** VBA parcial e Power Query ausente.

### 5.6 Experiência e manutenção (P2)
- Links mortos:
  - "Instruções passo a passo" (`cursos.peritosacademy.com.br/…`) cai em `membros.peritosacademy.com.br`, a plataforma antiga (Ensinio);
  - "Fórum de dúvidas" (`hub.peritosacademy.com.br`): o domínio **não resolve**.
- Os textos de exemplo ficam nas próprias células de entrada ("Informar a taxa…") e geram `#VALUE!` em cascata até tudo ser preenchido.
- A aba Pagamentos é pré-preenchida com fórmulas que o usuário apaga ao digitar. Não há como "resetar" a aba.
- Blocos `#REF!` mortos (12 mil fórmulas) deixam o arquivo pesado.
- Rótulos errados ("SFT", K5 e K6 na GAUSS).
- `FecharExcel` fecha todas as pastas abertas, não só esta.

---

## 6. Oportunidades

**Correções de bug (pequenas, alto impacto)**
- III!R: trocar o índice 6 por 4 e conferir E2 e E318 da aba de juros.
- `"TaxaReferencial"` → `"Taxa Referencial"`.
- D46 → L16. Condição de honorários no visualizar e no PDF por `J23`, não por `J24`.
- Corrigir os dois ramos EJS do `visualizar`, e o `Planilha5.Protect` → `Planilha8`.
- Ampliar os lookups de `$134` para `$254`, a fórmula da linha 149 e os totais da III, e as faixas dos `ajusta_*`.
- Corrigir 10/2024 na fonte.
- `Imagem10_Clique` chamar o mesmo preparo do `visualizar` antes de exportar.
- Data do cálculo como valor (botão "usar hoje"), não `TODAY()`.
- Hiperlink do Resumo C54 a partir de J34. Links de ajuda para a Academy nova.
- Apagar o código morto e os blocos `#REF!`.

**Evolução de produto**
- Licença por endpoint próprio: token assinado com validade, funcionando offline até a data, revalidação periódica, abas de cálculo `VeryHidden` até validar, tratamento de erro e caminho para Mac.
- Índices por endpoint nosso alimentado pela API do BACEN, atualizado ao abrir e no visualizar, com a data do último dado em tela e aviso de defasagem. Lookups por data, não por posição.
- Lei 14.905/2024 (IPCA e taxa legal), SELIC, IOF PJ 2025, repetição em dobro opcional, prescrição aplicada, critério de abusividade configurável (média, média + X%), recálculo SAC, carência no RATE, mais modalidades de taxa média.
- Limite de parcelas configurável (360 para imobiliário) e um "novo cálculo" que zera as entradas.
- No longo prazo, a mesma lógica como app web (sem VBA) resolve de uma vez Mac, Online, licença e índices.
