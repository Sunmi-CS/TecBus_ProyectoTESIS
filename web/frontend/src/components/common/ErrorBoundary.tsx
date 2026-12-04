import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary capturó un error:', error, errorInfo);
  }

  private handleReload = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '60vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '32px',
            textAlign: 'center',
            fontFamily: 'system-ui, -apple-system, sans-serif'
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              backgroundColor: '#FEE2E2',
              color: '#DC2626',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '16px'
            }}
          >
            <AlertTriangle size={28} />
          </div>
          <h2 style={{ color: '#182B5C', margin: '0 0 8px 0', fontSize: '1.25rem', fontWeight: 700 }}>
            {this.props.fallbackTitle || 'Ocurrió un inconveniente al cargar el módulo'}
          </h2>
          <p style={{ color: '#6B7280', maxWidth: '480px', fontSize: '0.88rem', margin: '0 0 20px 0' }}>
            Se ha producido un error durante el renderizado del componente. Puede intentar recargar la vista para reanudar la operación.
          </p>
          {this.state.error && (
            <pre
              style={{
                background: '#F8FAFC',
                border: '1px solid #E2E8F0',
                padding: '12px 16px',
                borderRadius: '8px',
                fontSize: '0.78rem',
                color: '#B91C1C',
                maxWidth: '600px',
                overflowX: 'auto',
                marginBottom: '20px',
                textAlign: 'left'
              }}
            >
              {this.state.error.message}
            </pre>
          )}
          <button
            onClick={this.handleReload}
            style={{
              padding: '10px 20px',
              borderRadius: '8px',
              background: '#182B5C',
              color: '#FFFFFF',
              border: 'none',
              fontWeight: 600,
              fontSize: '0.88rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <RefreshCw size={16} /> Recargar Vista
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
