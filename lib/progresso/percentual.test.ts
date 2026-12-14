// Rodar: node --test lib/progresso/percentual.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
// @ts-ignore extensão explícita para o runner do Node
import { percentualDoCurso, soObrigatorios } from './percentual.ts'

test('caso Solange: aulas todas feitas e prova pendente não é 100%', () => {
  const p = percentualDoCurso({ aulas: 17, aulasFeitas: 17, provas: 5, provasAprovadas: 4 })
  assert.ok(p > 0 && p < 100)
  // e vence o curso em que ela caiu por engano
  assert.ok(p > percentualDoCurso({ aulas: 9, aulasFeitas: 1, provas: 0, provasAprovadas: 0 }))
})
test('100 só sem nada pendente, 0 só sem nada feito', () => {
  assert.equal(percentualDoCurso({ aulas: 300, aulasFeitas: 299, provas: 0, provasAprovadas: 0 }), 99)
  assert.equal(percentualDoCurso({ aulas: 300, aulasFeitas: 1, provas: 0, provasAprovadas: 0 }), 1)
  assert.equal(percentualDoCurso({ aulas: 10, aulasFeitas: 10, provas: 2, provasAprovadas: 2 }), 100)
  assert.equal(percentualDoCurso({ aulas: 10, aulasFeitas: 0, provas: 2, provasAprovadas: 0 }), 0)
  assert.equal(percentualDoCurso({ aulas: 0, aulasFeitas: 0, provas: 0, provasAprovadas: 0 }), 0)
})
test('opcional não entra quando há obrigatório; etapa só de opcionais continua valendo', () => {
  const a = { id: 'excel-basico', obrigatorio: false }, b = { id: 'excel-judicial', obrigatorio: true }
  assert.deepEqual(soObrigatorios([a, b]), [b])
  assert.deepEqual(soObrigatorios([a]), [a])
})
