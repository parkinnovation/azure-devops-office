import { WORK_ITEM_STATES, type Team, type WorkItem, type WorkItemState, type WorkItemType } from './types'

export const TEAMS: Team[] = [
  { id: 'phoenix', name: 'Phoenix', area: 'Pagamentos' },
  { id: 'atlas', name: 'Atlas', area: 'Plataforma' },
  { id: 'nebula', name: 'Nebula', area: 'Mobile' },
]

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const TITLES: Record<WorkItemType, string[]> = {
  Epic: [
    'Nova experiência de checkout',
    'Migração para arquitetura de eventos',
    'Programa de fidelidade 2.0',
    'Observabilidade ponta a ponta',
    'Onboarding digital sem fricção',
    'Plataforma de notificações',
    'Internacionalização do produto',
  ],
  Feature: [
    'Pagamento com Pix recorrente',
    'Login com SSO corporativo',
    'Dashboard de métricas em tempo real',
    'Cache distribuído de sessões',
    'Modo offline no app',
    'Exportação de relatórios em CSV',
    'Feature flags por segmento',
    'Pipeline de deploy canário',
    'Busca com autocomplete',
    'Push notifications segmentadas',
    'Carteira digital integrada',
  ],
  'User Story': [
    'Como usuário quero salvar meu cartão',
    'Exibir histórico de pedidos',
    'Validar CPF no cadastro',
    'Reenviar código de verificação',
    'Ajustar contraste do tema escuro',
    'Paginação na lista de faturas',
    'Filtrar transações por período',
    'Mostrar status de entrega',
    'Adicionar retry nas chamadas de API',
    'Criar endpoint de health check',
    'Corrigir layout no iPhone SE',
    'Log estruturado no serviço de auth',
    'Testes de contrato do gateway',
    'Atalho para repetir pedido',
    'Tela de preferências de e-mail',
    'Limitar tentativas de login',
    'Otimizar consulta de saldo',
    'Upload de foto de perfil',
    'Exibir cupom aplicado no resumo',
    'Banner de manutenção programada',
  ],
}

const PEOPLE = [
  'Ana Souza', 'Bruno Lima', 'Carla Mendes', 'Diego Rocha', 'Eduarda Alves',
  'Felipe Costa', 'Gabriela Nunes', 'Henrique Dias', 'Isabela Martins', 'João Pereira',
  'Karina Ribeiro', 'Lucas Ferreira', 'Mariana Gomes', 'Nicolas Barros', 'Olivia Carvalho',
  'Pedro Santos', 'Rafaela Teixeira', 'Samuel Araújo', 'Tatiana Lopes', 'Vinícius Moura',
]

const TAGS = ['backend', 'frontend', 'mobile', 'api', 'ux', 'segurança', 'performance', 'infra', 'débito técnico']

const COUNT_RANGE: Record<WorkItemState, [number, number]> = {
  New: [4, 7],
  Active: [6, 9],
  Resolved: [3, 6],
  'Ready for QA': [3, 6],
  Testing: [4, 7],
  Closed: [5, 8],
}

function pick<T>(rand: () => number, list: readonly T[]): T {
  return list[Math.floor(rand() * list.length)]
}

function pickType(rand: () => number): WorkItemType {
  const r = rand()
  if (r < 0.12) return 'Epic'
  if (r < 0.4) return 'Feature'
  return 'User Story'
}

export function createNewWorkItem(id: number, teamId: string): WorkItem {
  const rand = Math.random
  const type = pickType(rand)
  return {
    id,
    title: pick(rand, TITLES[type]),
    type,
    state: 'New',
    teamId,
    assignee: pick(rand, PEOPLE),
    iteration: 'Sprint 43',
    priority: (1 + Math.floor(rand() * 4)) as WorkItem['priority'],
    effort: type === 'User Story' ? pick(rand, [1, 2, 3, 5, 8]) : type === 'Feature' ? pick(rand, [13, 21]) : 55,
    tags: [pick(rand, TAGS)],
    createdAt: '2026-11-29',
    progress: 0,
  }
}

export function createMockWorkItems(): WorkItem[] {
  const rand = mulberry32(42)
  const items: WorkItem[] = []
  let nextId = 18240

  for (const team of TEAMS) {
    for (const state of WORK_ITEM_STATES) {
      const [min, max] = COUNT_RANGE[state]
      const count = min + Math.floor(rand() * (max - min + 1))
      for (let i = 0; i < count; i++) {
        const type = pickType(rand)
        const stateIndex = WORK_ITEM_STATES.indexOf(state)
        const day = 1 + Math.floor(rand() * 27)
        const month = 9 + Math.floor(rand() * 2)
        const tagCount = 1 + Math.floor(rand() * 2)
        const tags = Array.from(new Set(Array.from({ length: tagCount }, () => pick(rand, TAGS))))
        items.push({
          id: nextId++,
          title: pick(rand, TITLES[type]),
          type,
          state,
          teamId: team.id,
          assignee: pick(rand, PEOPLE),
          iteration: `Sprint ${42 + Math.floor(rand() * 2)}`,
          priority: (1 + Math.floor(rand() * 4)) as WorkItem['priority'],
          effort: type === 'User Story' ? pick(rand, [1, 2, 3, 5, 8, 13]) : type === 'Feature' ? pick(rand, [13, 21, 34]) : pick(rand, [55, 89]),
          tags,
          createdAt: `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
          progress: Math.min(100, Math.round((stateIndex / 5) * 100 + rand() * 12)),
          unresolvedBugs: type === 'User Story' && rand() < 0.18 ? 1 + Math.floor(rand() * 3) : 0,
        })
      }
    }
  }
  return items
}
