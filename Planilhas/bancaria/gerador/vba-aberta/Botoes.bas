Attribute VB_Name = "Botoes"
' Logo, "Visualizar cálculo" e "Gerar PDF" (v2.4).
'
' Até a v2.3.4 o visualizar e o PDF tinham 24 ramos cada um, um por combinação de
' método, quitação, atraso e honorários, e dois deles mostravam a aba errada (EJS
' saía como PRICE ou GAUSS). Agora as duas rotinas montam a lista de abas pelas
' mesmas quatro respostas, num lugar só. Os nomes das macros continuam os mesmos,
' porque os botões da planilha apontam para eles.
Option Explicit

' Abas que recebem a logo no cabeçalho de impressão.
Private Function AbasComLogo() As Variant
    AbasComLogo = Array(Planilha15, Planilha20, Planilha5, Planilha6, Planilha16, Planilha17, Planilha7, Planilha8, Planilha9, Planilha13)
End Function

Sub teste_imagem2()
    Dim Filename As Variant, ws As Variant
#If Mac Then
    Filename = Application.GetOpenFilename(, , "Selecione a imagem da logo (JPG)")
#Else
    Filename = Application.GetOpenFilename("Formato JPEG (*.jpg),*.jpg", 1, "Selecione a imagem")
#End If
    ' Cancelar devolve False (lógico); comparar um caminho com False dá erro de tipo.
    If VarType(Filename) = vbBoolean Then
        MsgBox "Nenhum arquivo foi selecionado."
        Exit Sub
    End If

    For Each ws In AbasComLogo()
        ws.PageSetup.CenterHeaderPicture.Filename = Filename
        With ws.PageSetup
            .PrintTitleRows = ""
            .PrintTitleColumns = ""
        End With
        With ws.PageSetup.CenterHeaderPicture
            .Height = 70.5
            .Width = 70.5
        End With
        With ws.PageSetup
            .CenterHeader = "&G"
            .LeftHeader = ""
            .RightHeader = ""
        End With
    Next

    ' A prévia da logo na tela de Configurações (controle do Windows; no Mac não existe).
    ' A prévia da logo usa um controle do Windows (Image1) e LoadPicture, que o
    ' compilador do Mac recusa até dentro de #If Not Mac. Por isso ela mora no
    ' módulo PreviaLogo, que só existe na versão Windows; no Mac a chamada falha calada.
    On Error Resume Next
    Application.Run "PreviaLogo.Mostrar", CStr(Filename)
End Sub

Sub Retângulo18_Clique()
    Dim ws As Variant
    For Each ws In AbasComLogo()
        With ws.PageSetup
            .CenterHeader = ""
            .LeftHeader = ""
            .RightHeader = ""
        End With
    Next
    On Error Resume Next
    Application.Run "PreviaLogo.Mostrar", ""
End Sub

Sub Agrupar7_Clique()
End Sub

' ---------------------------------------------------------------- as quatro respostas
Private Function Metodo() As String
    Metodo = Planilha18.Range("h17").Value
End Function

Private Function ComQuitacao() As Boolean
    ComQuitacao = (Planilha18.Range("n21").Value = "Sim")
End Function

Private Function ComAtraso() As Boolean
    ComAtraso = (Val(Planilha15.Range("j45").Value) > 0)
End Function

' Honorários entram quando há honorários fixados, em R$ OU em %. Antes a condição
' era "valor em R$ > 0", e os honorários em % nunca saíam na prévia nem no PDF.
Private Function ComHonorarios() As Boolean
    Dim t As String
    t = Planilha10.Range("j23").Value
    ComHonorarios = (t <> "" And t <> "Não há")
End Function

Private Function AbaDoRecalculo() As String
    Select Case Metodo()
        Case "Método PRICE": AbaDoRecalculo = "Recálculo PRICE"
        Case "Método de GAUSS": AbaDoRecalculo = "Recálculo GAUSS"
        Case "Método de Equivalência de Juros Simples": AbaDoRecalculo = "Recálculo EJS"
    End Select
End Function

' As abas do cálculo, na ordem em que saem na prévia e no PDF.
Private Function AbasDoCalculo() As Variant
    Dim l As String
    l = "Resumo Geral|Síntese do Contrato|Cálculo Inst. Financeira|" & AbaDoRecalculo() & "|III - PAGTO A MAIOR"
    If ComAtraso() Then l = l & "|IV - PARC ATRASO"
    If ComQuitacao() Then l = l & "|V - QUIT. ANTEC."
    If ComHonorarios() Then l = l & "|VI - HONORÁRIOS"
    AbasDoCalculo = Split(l, "|")
End Function

' Esconde as linhas vazias de cada aba que vai sair (as rotinas ajusta_* de cada aba).
Private Sub AjustarAbas()
    Planilha5.ajusta_calc_banc
    Select Case Metodo()
        Case "Método PRICE": Planilha6.ajusta_recalc_price
        Case "Método de GAUSS": Planilha16.ajusta_recalc_gauss
        Case "Método de Equivalência de Juros Simples": Planilha17.ajusta_recalc_ejs
    End Select
    Planilha7.ajusta_pgto_maior
    If ComAtraso() Then Planilha8.ajusta_parc_atraso
    If ComQuitacao() Then Planilha9.ajusta_quit_antec
End Sub

Private Function PodeCalcular() As Boolean
    If AbaDoRecalculo() = "" Then
        MsgBox "Escolha o método de recálculo em Configurações iniciais.", vbExclamation
        Exit Function
    End If
    PodeCalcular = True
End Function

' ---------------------------------------------------------------- botões
Sub visualizar()
    If Not PodeCalcular() Then Exit Sub
    AjustarAbas
    Worksheets(AbasDoCalculo()).PrintPreview
    Sheets("Síntese do Contrato").Select
    Atualizartudo
End Sub

Sub Imagem10_Clique()
    Dim NomeArq As String, caminho As String, pasta As String
    If Not PodeCalcular() Then Exit Sub
    ' Antes o PDF não ajustava as linhas: sem ter clicado em "Visualizar", saía com
    ' centenas de linhas vazias.
    AjustarAbas
    Sheets(AbasDoCalculo()).Select
    Sheets("Resumo Geral").Activate

    NomeArq = "Cálculo_Revisional_Bancário_" & Format(Now, "yyyymmdd_hhnnss")
    pasta = ActiveWorkbook.Path
    If pasta = "" Then pasta = CurDir
    caminho = pasta & Application.PathSeparator & NomeArq & ".pdf"

    ActiveSheet.ExportAsFixedFormat Type:=xlTypePDF, Filename:=caminho, _
        Quality:=xlQualityStandard, IncludeDocProperties:=True, IgnorePrintAreas:=False, _
        OpenAfterPublish:=True

    Sheets("Configurações iniciais").Select
    ActiveWindow.SmallScroll Down:=-2
    MsgBox "PDF do cálculo gerado com sucesso!", vbOKOnly, "Salvar"
End Sub
