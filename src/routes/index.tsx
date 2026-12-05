import { createFileRoute } from '@tanstack/react-router'
import { ExecutiveDashboard } from '../components/dashboard/ExecutiveDashboard'

export const Route = createFileRoute('/')({
  head: () => ({
    meta: [
      { title: 'Executive overview | Café Apuí' },
      { name: 'description', content: 'Executive view of expiry risk, blocked records, reserved stock, buyer follow-ups and route trade-offs.' },
    ],
  }),
  component: ExecutiveDashboard,
})
