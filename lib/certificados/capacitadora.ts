// lib/certificados/capacitadora.ts
// Quem emite o certificado perante o Conselho Federal de Contabilidade.
//
// A Peritos Academy está cadastrada no CFC em nome da MH Cálculos (dado do
// dono em 01/12/2026). O CRC só valida pontos de EPC se o certificado nomear a
// capacitadora com o seu cadastro, por isso isto vai na frente e no verso.
// Mora aqui e mais em lugar nenhum: trocar um dígito em um lugar só.
export const CAPACITADORA = {
  razaoSocial: 'MH Cálculos Assessoria Ltda.',
  cnpj: '97.534.785/0001-14',
  codigoCfc: 'SC-00050',
  responsavel: 'Marlos Henrique',
  modalidade: 'a distância (EAD)',
} as const

/** "Capacitadora MH Cálculos Assessoria Ltda. · CNPJ ... · Cadastro CFC SC-00050" */
export function linhaCapacitadora() {
  return `Capacitadora ${CAPACITADORA.razaoSocial} · CNPJ ${CAPACITADORA.cnpj} · Cadastro CFC ${CAPACITADORA.codigoCfc}`
}
