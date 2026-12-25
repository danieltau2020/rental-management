import { Component } from 'react'
import { AlertTriangle } from 'lucide-react'

class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    // Logs the real cause to console so we can debug
    console.error('[ErrorBoundary] caught render error:', error, info)
  }

  handleReset = () => this.setState({ hasError: false, error: null })

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex items-center justify-center min-h-[60vh] p-6">
          <div className="max-w-md w-full bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center">
            <div className="mx-auto h-14 w-14 rounded-full bg-error-100 flex items-center justify-center mb-4">
              <AlertTriangle className="h-7 w-7 text-error-500" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Something went wrong</h2>
            <p className="text-sm text-gray-600 mb-1">
              This page hit an unexpected error. The rest of the app is still working —
              use the menu on the left or try again below.
            </p>
            {this.state.error?.message && (
              <p className="text-xs text-gray-400 mt-3 font-mono break-words">
                {this.state.error.message}
              </p>
            )}
            <div className="mt-6 flex items-center justify-center space-x-3">
              <button
                onClick={this.handleReset}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
              >
                Try again
              </button>
              <a
                href="/dashboard"
                className="px-4 py-2 text-sm font-medium text-white bg-primary-500 rounded-lg hover:bg-primary-600"
              >
                Back to Dashboard
              </a>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

export default ErrorBoundary