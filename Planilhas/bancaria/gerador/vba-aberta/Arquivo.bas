Attribute VB_Name = "Arquivo"
' Salvar e sair (versão aberta). Os botões "Salvar cálculo no computador" e "Sair da planilha" chamam estas rotinas.
Option Explicit

Sub SalvarPlanilhaComOpcaoCancelar()
    Dim nome As Variant
#If Mac Then
    ' No Mac quem escolhe o lugar é o diálogo do próprio Excel: com um caminho
    ' escolhido pela macro, o Excel pede "Conceder Acesso" a cada pasta nova.
    If Not Application.Dialogs(xlDialogSaveAs).Show(ThisWorkbook.Name, 52) Then Exit Sub
    nome = ThisWorkbook.FullName
#Else
    nome = Application.GetSaveAsFilename(InitialFilename:="Cálculo revisional.xlsm", FileFilter:="Pasta de Trabalho Habilitada para Macro (*.xlsm), *.xlsm")
    If VarType(nome) = vbBoolean Then Exit Sub
    If InStrRev(nome, ".") > InStrRev(nome, "\") Then nome = Left(nome, InStrRev(nome, ".") - 1)
    nome = nome & ".xlsm"
    On Error Resume Next
    ThisWorkbook.SaveAs Filename:=nome, FileFormat:=52
    If Err.Number <> 0 Then
        MsgBox "Não foi possível salvar em:" & vbCrLf & nome, vbExclamation, "Salvar"
        Exit Sub
    End If
    On Error GoTo 0
#End If
    MsgBox "Cálculo salvo em:" & vbCrLf & nome, vbInformation, "Salvo com sucesso"
End Sub

' Fecha só esta planilha (o Excel pergunta se quer salvar).
Sub FecharExcel()
    ThisWorkbook.Close
End Sub

' Os índices são digitados à mão nas abas de índices; aqui só se recalcula tudo.
Sub Atualizartudo()
    Application.CalculateFull
End Sub
