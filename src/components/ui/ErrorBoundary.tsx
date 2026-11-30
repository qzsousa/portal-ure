import { Component, ReactNode, ErrorInfo } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[ErrorBoundary]', error, errorInfo)
  }

  tentarNovamente = () => this.setState({ hasError: false, error: null })

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback

      return (
        <div className="flex min-h-[50vh] items-center justify-center px-4">
          <div className="text-center max-w-md">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-crit-soft text-crit-text">
              <AlertTriangle className="h-8 w-8" />
            </div>
            <h2 className="mb-2 text-lg font-bold text-ink-primary">Algo deu errado</h2>
            <p className="mb-4 text-sm text-ink-muted">
              Ocorreu um erro inesperado ao exibir esta área. Tente carregar o conteúdo novamente.
            </p>
            {this.state.error && (
              <details className="mb-4 text-left rounded-xl bg-surface-muted p-3 text-[11px] text-ink-secondary">
                <summary className="cursor-pointer font-semibold text-ink-primary">Detalhes técnicos</summary>
                <pre className="mt-2 overflow-auto">{this.state.error.message}</pre>
              </details>
            )}
            <button onClick={this.tentarNovamente} className="btn btn-primary">
              <RefreshCw className="h-4 w-4" /> Tentar novamente
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}