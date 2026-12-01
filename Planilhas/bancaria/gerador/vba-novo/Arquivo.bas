Attribute VB_Name = "Arquivo"
' Salvar e sair (v2.4). Os botões "Salvar cálculo no computador" e "Sair da planilha" chamam estas rotinas.
Option Explicit

Sub SalvarPlanilhaComOpcaoCancelar()
    Dim nome As Variant
#If Mac Then
    ' No Mac quem escolhe o lugar é o diálogo do próprio Excel. Com um caminho
    ' escolhido pela macro, o Excel (que roda em área restrita) pede "Conceder
    ' Acesso" a cada pasta nova, e sem o acesso a gravação falha.
    If Not Gravar(True) Then Exit Sub
    nome = ThisWorkbook.FullName
#Else
    nome = Application.GetSaveAsFilename(InitialFilename:="Cálculo revisional.xlsm", FileFilter:="Pasta de Trabalho Habilitada para Macro (*.xlsm), *.xlsm")
    ' Cancelar devolve False (o valor lógico), em qualquer idioma do Excel.
    If VarType(nome) = vbBoolean Then Exit Sub
    ' A extensão escolhida (".xlsx", por exemplo) é trocada, não somada: o arquivo tem macros.
    If InStrRev(nome, ".") > InStrRev(nome, "\") Then nome = Left(nome, InStrRev(nome, ".") - 1)
    nome = nome & ".xlsm"
    If Not Gravar(False, CStr(nome)) Then
        MsgBox "Não foi possível salvar em:" & vbCrLf & nome, vbExclamation, "Salvar"
        Exit Sub
    End If
#End If
    MsgBox "Cálculo salvo em:" & vbCrLf & nome, vbInformation, "Salvo com sucesso"
End Sub

Sub FecharExcel()
    Application.Quit
End Sub

' Índices e taxas do servidor: uma vez por sessão (a abertura já costuma ter feito).
Sub Atualizartudo()
    AtualizarIndices
End Sub
