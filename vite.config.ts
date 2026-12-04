import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const localSourceWorkbooks = new Set([
  'Relatório de Estoque (1).xlsx',
  'Relatório de Venda por Produto_Janeiro24 até Outubro26 (1).xlsx',
  'Relatório de Vendas_Janeiro24 até Outubro26 (1).xlsx',
])

const sourceWorkbookGuard: Plugin = {
  name: 'fictional-prototype-source-workbook-guard',
  enforce: 'pre',
  configureServer(server) {
    server.middlewares.use((request, response, next) => {
      let pathname = request.url?.split('?')[0] ?? ''
      try {
        pathname = decodeURIComponent(pathname)
      } catch {
        response.statusCode = 400
        response.end('Bad request')
        return
      }
      const basename = pathname.split('/').pop()
      if (basename && localSourceWorkbooks.has(basename)) {
        response.statusCode = 404
        response.end('Not found')
        return
      }
      next()
    })
  },
}

export default defineConfig({
  plugins: [sourceWorkbookGuard, tailwindcss(), tanstackStart(), react()],
})
