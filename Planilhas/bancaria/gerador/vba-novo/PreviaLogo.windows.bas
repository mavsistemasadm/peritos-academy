Attribute VB_Name = "PreviaLogo"
' Só na versão Windows: prévia da logo na tela de Configurações (controle Image1).
' Fica fora do Mac porque o compilador de lá recusa LoadPicture.
Option Explicit

Public Sub Mostrar(caminho As String)
    On Error Resume Next
    If caminho = "" Then
        Planilha18.Image1.Picture = LoadPicture()
    Else
        Planilha18.Image1.Picture = LoadPicture(caminho)
    End If
End Sub
