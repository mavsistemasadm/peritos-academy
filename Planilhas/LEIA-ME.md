# Planilhas automatizadas: versão aberta (começou em 01/12/2026)

## O pedido do dono

As planilhas da seção "Planilhas automatizadas" da Peritos Academy davam muito
suporte: elas ficavam trancadas e dependiam da validação do e-mail. Decisão do
dono, nas palavras dele: *"deixar elas sem senha, sem nada, e quem quiser usar
pode usar"*. A pessoa preenche os índices à mão.

Para **cada curso** da seção (cada um tem uma planilha e um guia de uso):

1. tirar trava de e-mail, senha e licença;
2. deixar a planilha o mais usável possível;
3. reescrever o guia de uso com as mudanças;
4. trocar os dois arquivos na aula do curso, no lugar da versão antiga.

**Ordem: começar pela bancária.** As outras ainda não foram olhadas:

| Curso na Academy | Situação |
|---|---|
| Kit Bancário Profissional (`planilha-de-calculos-revisionais-bancarios-automatica`) | **em andamento**, ver abaixo |
| Planilha Automática de Revisão de Cheque Especial | não começada |
| Planilha automática dos cálculos de RMC e RCC | não começada |
| Planilha automática dos cálculos de Super Endividamento | não começada |
| Planilha Automática de Cartão Ponto | não começada |
| Planilha automática e inteligente de Cálculos Trabalhistas | não começada |
| Planilha de cálculo automática de revisão do SFH | não começada |
| Planilha de Cálculo da Revisão do FGTS (TR x INPC) | não começada |
| Planilha de Cálculos da Revisão da Vida Toda | não começada |

Os arquivos ficam no bucket `materiais-aulas`, tabela `aula_materiais` (coluna
`arquivo_url`), na aula "Baixar Planilha" e na aula "Guia passo a passo" de cada
curso.

## As três decisões do dono (01/12/2026), valem para todas

1. **Base corrigida, quando existir.** Na bancária, a base é a v2.4 (outubro), e
   não a 2.3.4 publicada: a 2.3.4 erra o laudo sem avisar (juros da Lei 11.960 em
   `#REF!` e zerados no resumo, TR que não corrige, honorários em % zerados, o
   120º pagamento fora da conta, índices parados desde 02/2026).
2. **Índices só à mão.** Nada é buscado na internet. As abas de índices ficam
   livres para digitar, e o guia explica onde pegar cada índice todo mês.
3. **Protegida sem senha.** As abas com fórmula continuam protegidas, para
   ninguém apagar uma fórmula sem querer; qualquer pessoa desprotege num clique,
   sem senha. As células de preencher e as abas de índices ficam livres.

E a planilha precisa funcionar **inteira com as macros desligadas**: nenhuma aba
escondida, nada dependendo de macro para abrir. A macro fica só como atalho
(gerar PDF, esconder as linhas vazias, salvar).

## Bancária: onde parou (01/12/2026, 10h20)

Pasta: `Planilhas/bancaria/`.

| Pasta | O que é |
|---|---|
| `original/` | O que está publicado hoje: `Planilha_Bancaria_V2.3.4.zip`, o guia em PDF e os termos de uso. |
| `gerador/` | O gerador da v2.4 com a etapa nova `aberta.py`. `python3 v24.py` gera `pb-v24.xlsm` e `pb-v24-teste.xlsx` a partir de `pb.xlsm` (a 2.3.4), editando o XML. `relatorio.md` é a análise técnica completa da 2.3.4. |
| `gerador/vba-aberta/` | As macros novas: sem Licenca, sem Indices, sem tela cheia forçada, sem gravação própria. Ao salvar, só congela a data do cálculo (J29). |
| `gerador/build_vba_aberta.py` | Monta os módulos para importar no Excel. O código das abas sai de `vba.txt` (VBA da 2.3.4) com `Unprotect`/`Protect` **sem senha**. |
| `ferramentas/` | Scripts de automação do Excel do Mac (da v2.4). |
| `nexus-patch/` | O código da v2.4 que monta os CSVs de índices a partir do Banco Central (`lib/planilha-bancaria/indices.ts`). Usado só para atualizar os valores que vão gravados no arquivo. |

**Pronto:**
- Índices gravados no arquivo atualizados em 01/12/2026: correção até 11/2026,
  taxa média do Banco Central até 10/2026, taxa legal até 12/2026
  (`ind_novo.csv`, `taxa_nova.csv`, `taxalegal_nova.csv`).
- `final.py`: todas as 22 abas visíveis, capa ativa.
- `aberta.py`: 18 abas protegidas sem senha; Indicadores WEB, Taxa Media WEB e
  Taxa Legal WEB sem proteção; abas e barras de rolagem visíveis (a 2.3.4
  escondia tudo, e sem as abas ninguém chega nas abas de índices).
- Macros novas escritas (`vba-aberta/`, `build_vba_aberta.py`).

**Bloqueio:** o Excel do Mac do dono **não está ativado** ("Ativar o Microsoft 365
para Criar e Editar"). Ele abre só para leitura: a troca dos módulos aconteceu,
mas o Excel recusou salvar (`Método 'Save' do objeto '_Workbook' falhou`), e sem
edição não dá para testar. Precisa ativar o Microsoft 365 no Excel antes de seguir.

**Falta, nesta ordem:**
1. Ativar o Excel. Depois montar as macros:
   ```
   cd Planilhas/bancaria/gerador
   mkdir -p x && (cd x && unzip -o -q ../pb.xlsm)      # xl.py lê daqui
   VBA_BIN=<vbaProject.bin da v2.4> python3 v24.py      # base com o projeto da v2.4
   cp pb-v24.xlsm ~/Library/Containers/com.microsoft.Excel/Data/teste-planilha-bancaria/pb-v24-mac2.xlsm
   python3 build_vba_aberta.py
   printf 'Licenca\nIndices\n' > ~/Library/Containers/com.microsoft.Excel/Data/teste-planilha-bancaria/vba/novo/remover.txt
   ```
   No Excel: abrir `ajudante.xlsm` (na mesma pasta do contêiner), rodar
   `ajudante.xlsm!AbrirAlvo` (abre a mac2 sem rodar a abertura dela), rodar
   `ajudante.xlsm!Importar`, salvar, extrair `xl/vbaProject.bin` da mac2 e
   gerar de novo com `VBA_BIN=<esse bin> python3 v24.py`.
   O projeto da v2.4 está em `~/Projetos/planilha-bancaria-v24/vbabin6/vbaProject.bin`.
   ⚠️ No Excel do Mac, o clique do System Events em "Habilitar Macros" não pegou
   em 01/12: o que funcionou foi `ferramentas/clique` nas coordenadas do botão.
   ⚠️ `limpo.sh` fecha o Excel à força: conferir antes se o dono tem algo aberto.
2. Testar um cálculo de ponta a ponta no Excel: configurações, dados do processo,
   contrato, pagamentos, visualizar, gerar PDF e salvar. Abrir também com as
   macros desligadas e conferir que tudo calcula.
3. Arrumar os links da capa ("Vamos começar!"): um aponta para o curso na
   plataforma antiga (`cursos.peritosacademy.com.br/area/produto/item/1266438`,
   Ensinio, não existe mais) e o "Instruções passo a passo" aponta para um arquivo
   no Google Drive (`19yhxnwSxLqAW5t2kCAl8Hub7_DXYGMz6`). Os dois devem ir para o
   curso na Academy nova, onde o guia novo estará.
4. Reescrever o guia de uso (o atual é `original/Guia_uso_Planilha_Bancaria.pdf`):
   sem e-mail e sem senha, como habilitar ou não as macros, e um capítulo de
   **como atualizar os índices à mão**: em qual aba, em qual linha (uma por mês,
   na posição fixa, até 12/2030), em que formato, e onde pegar cada um (Banco
   Central e IBGE). Mês sem índice conta como 0%: o guia precisa dizer isso.
5. Publicar a planilha e o guia na aula "Baixar Planilha" e na aula "Guia passo a
   passo" do Kit Bancário Profissional, no lugar da 2.3.4.

## ⚠️ Segurança: a 2.3.4 publicada carrega uma chave do Google

O VBA da 2.3.4 (módulo da verificação de e-mail) tem escrita a chave de API do
Google e o ID da planilha com a lista de cerca de mil e-mails de clientes. Quem
tem o arquivo lê a lista. Trocar a planilha não resolve para quem já baixou:
**a chave precisa ser desativada no Google Cloud.** A cópia do VBA guardada aqui
(`gerador/vba.txt`) está com a chave removida. Os arquivos `.xlsm` desta pasta
(inclusive `pb.xlsm` e o `Planilha Bancaria V2.3.4.xlsm`) ainda a carregam por
dentro, e por isso ficam fora do git.
