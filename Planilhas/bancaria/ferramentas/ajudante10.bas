' Ajudante da Planilha Bancária: exporta e importa os módulos do VBA da cópia de teste.
' Fica numa pasta em branco, separada. Não mexe em nenhuma outra planilha.
Const PASTA As String = "/Users/marloshenrique/Library/Containers/com.microsoft.Excel/Data/teste-planilha-bancaria/vba/"
Const ALVO As String = "pb-v24-mac2.xlsm"

Sub Exportar()
    Dim c As Object, ext As String
    Dim falhas As String
    For Each c In Workbooks(ALVO).VBProject.VBComponents
        If c.Type = 3 Then GoTo proximo ' formulário: o Mac não exporta, e a planilha não usa
        Select Case c.Type
            Case 1: ext = ".bas"
            Case 2: ext = ".cls"
            Case 3: ext = ".frm"
            Case Else: ext = ".doc.cls"
        End Select
        On Error Resume Next
        c.Export PASTA & "exportado/" & c.Name & ext
        If Err.Number <> 0 Then falhas = falhas & c.Name & " ": Err.Clear
        On Error GoTo 0
proximo:
    Next
    ThisWorkbook.Sheets(1).Range("A1").Value = "exportado " & Now & IIf(falhas <> "", " | falhas: " & falhas, "")
End Sub

Sub Importar()
    Dim wb As Workbook, f As String, nome As String, c As Object, cm As Object, registro As String, linha As String, n As Integer
    Set wb = Workbooks(ALVO)
    ' remover.txt: um nome de módulo por linha
    If Dir(PASTA & "novo/remover.txt") <> "" Then
        n = FreeFile: Open PASTA & "novo/remover.txt" For Input As #n
        Do While Not EOF(n)
            Line Input #n, linha
            linha = Trim(linha)
            ' Cada linha é um padrão do Like ("M?dulo6"): nomes com acento vindos do Windows não casam por igualdade no Mac.
            If linha <> "" Then
                Dim alvos As New Collection, k As Variant
                Set alvos = New Collection
                ' "conteudo:TEXTO" remove o módulo cujo código contém TEXTO (para nomes que não casam no Mac).
                For Each c In wb.VBProject.VBComponents
                    If Left(linha, 9) = "conteudo:" Then
                        If c.Type = 1 Then
                            If c.CodeModule.CountOfLines > 0 Then
                                If InStr(c.CodeModule.Lines(1, c.CodeModule.CountOfLines), Mid(linha, 10)) > 0 Then alvos.Add c
                            End If
                        End If
                    ElseIf c.Name Like linha Then
                        alvos.Add c
                    End If
                Next
                For Each k In alvos
                    registro = registro & "-" & k.Name & " "
                    k.Name = "x" & Format(Timer * 100, "0") & alvos.Count
                    wb.VBProject.VBComponents.Remove k
                Next
            End If
        Loop
        Close #n
    End If
    f = Dir(PASTA & "novo/")
    Do While f <> ""
        If f Like "*.bas" Then
            nome = Left(f, Len(f) - 4)
            Set c = Nothing: On Error Resume Next: Set c = wb.VBProject.VBComponents(nome): On Error GoTo 0
            If Not c Is Nothing Then c.Name = c.Name & "_x": wb.VBProject.VBComponents.Remove c
            wb.VBProject.VBComponents.Import PASTA & "novo/" & f
            registro = registro & "+" & nome & " "
        ElseIf f Like "*.doc.txt" Then
            nome = Left(f, Len(f) - 8)
            Set cm = wb.VBProject.VBComponents(nome).CodeModule
            If cm.CountOfLines > 0 Then cm.DeleteLines 1, cm.CountOfLines
            cm.AddFromFile PASTA & "novo/" & f
            registro = registro & "*" & nome & " "
        End If
        f = Dir()
    Loop
    wb.Save
    ThisWorkbook.Sheets(1).Range("A2").Value = "importado " & Now & ": " & registro
End Sub

Sub TesteMac()
    Dim s As String
#If Mac Then
    s = "Mac=True"
#Else
    s = "Mac=False"
#End If
#If VBA7 Then
    s = s & " VBA7"
#End If
    ThisWorkbook.Sheets(1).Range("A3").Value = s
End Sub

Sub LimparLicenca()
    On Error Resume Next
    DeleteSetting "PlanilhaBancariaPA"
    ThisWorkbook.Sheets(1).Range("A5").Value = "limpo " & Now & " token=[" & GetSetting("PlanilhaBancariaPA", "Licenca", "token", "") & "]"
End Sub

Sub LerLicenca()
    ThisWorkbook.Sheets(1).Range("A6").Value = "token=" & Left(GetSetting("PlanilhaBancariaPA", "Licenca", "token", ""), 8) & " ate=" & GetSetting("PlanilhaBancariaPA", "Licenca", "ate", "") & " email=" & GetSetting("PlanilhaBancariaPA", "Licenca", "email", "")
End Sub

Sub PorLicenca(chave As String, valor As String)
    SaveSetting "PlanilhaBancariaPA", "Licenca", chave, valor
End Sub

Sub Abas()
    Dim ws As Worksheet, r As String
    For Each ws In Workbooks("pb-teste-stub.xlsm").Worksheets
        r = r & ws.Name & "=" & ws.Visible & "; "
    Next
    ThisWorkbook.Sheets(1).Range("A7").Value = r
    ThisWorkbook.Sheets(1).Range("A8").Value = "ativa=" & Workbooks("pb-teste-stub.xlsm").ActiveSheet.Name & " J29=" & Workbooks("pb-teste-stub.xlsm").Worksheets("Dados do Processo").Range("J29").Formula
End Sub

Const ALVO2 As String = "pb-teste-stub.xlsm"

Sub ExpAbas()
    Dim ws As Worksheet
    For Each ws In Workbooks(ALVO2).Worksheets
        ws.Visible = xlSheetVisible
    Next
End Sub

Sub ExpTela()
    Workbooks(ALVO2).Activate
    Application.DisplayFullScreen = True
    ActiveWindow.DisplayWorkbookTabs = False
    ActiveWindow.DisplayHorizontalScrollBar = False
    ActiveWindow.DisplayVerticalScrollBar = False
    ActiveWindow.DisplayHeadings = False
    ActiveWindow.DisplayFormulas = False
    ActiveWindow.DisplayGridlines = False
End Sub

Sub ExpCurl()
    Dim s As String
    s = MacScript("do shell script ""curl -s -m 25 --data 'acao=validar&token=x' 'http://127.0.0.1:8767/'""")
    ThisWorkbook.Sheets(1).Range("A9").Value = s
End Sub

Sub ExpSetting()
    SaveSetting "PlanilhaBancariaPA", "Teste", "x", "1"
End Sub

Sub AbrirAlvo()
    Application.EnableEvents = False
    Workbooks.Open PASTA & "../" & ALVO
    Application.EnableEvents = True
End Sub

Sub AteVencido()
    SaveSetting "PlanilhaBancariaPA", "Licenca", "ate", "2020-01-01"
End Sub
Sub TokenFalso()
    SaveSetting "PlanilhaBancariaPA", "Licenca", "token", String(64, "a")
End Sub

Sub TesteSave()
    Application.EnableEvents = False
    On Error Resume Next
    Workbooks(ALVO).Save
    ThisWorkbook.Sheets(1).Range("A10").Value = "save err=" & Err.Number & " " & Err.Description & " saved=" & Workbooks(ALVO).Saved
    Application.EnableEvents = True
End Sub
