import { Component, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

class AppErrorBoundary extends Component {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, info) {
    console.error('GenSecNet failed to render:', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return (
        <main role="alert" className="grid min-h-screen place-items-center bg-[#080b14] px-6 text-slate-100">
          <section className="max-w-lg rounded-lg border border-[#20283a] bg-[#111729] p-6">
            <h1 className="text-lg font-semibold">GenSecNet could not load</h1>
            <p className="mt-2 text-sm text-slate-400">
              A page error stopped the app from rendering. Check the browser developer console for details, then refresh the page.
            </p>
          </section>
        </main>
      )
    }

    return this.props.children
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
)
