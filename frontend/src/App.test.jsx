import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';

// Mock the api module so tests never hit a real backend
vi.mock('./api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  }
}))

import api from './api';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Alerts from './pages/Alerts';
import SettingsPage from './pages/SettingsPage';
import Register from './pages/Register';
import Reports from './pages/Reports';

// ─────────────────────────────────────────────
// Login Page Tests
// ─────────────────────────────────────────────
describe('Login Page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('renders login form with email and password fields', () => {
    render(<BrowserRouter><Login setAuth={() => {}} /></BrowserRouter>)
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeDefined()
    expect(screen.getByLabelText('Email address')).toBeDefined()
    expect(screen.getByLabelText('Password')).toBeDefined()
  })

  it('calls POST /auth/login on submit', async () => {
    api.post.mockResolvedValueOnce({ data: { access_token: 'test.jwt.token' } })
    const setAuth = vi.fn()
    render(<BrowserRouter><Login setAuth={setAuth} /></BrowserRouter>)
    await userEvent.type(screen.getByLabelText('Email address'), 'user@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'password123')
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/auth/login', expect.any(Object)))
  })

  it('shows error message on invalid credentials', async () => {
    api.post.mockRejectedValueOnce({ response: { data: { detail: 'Invalid credentials' } } })
    render(<BrowserRouter><Login setAuth={() => {}} /></BrowserRouter>)
    await userEvent.type(screen.getByLabelText('Email address'), 'bad@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'wrong')
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }))
    await waitFor(() => expect(screen.getByText(/invalid credentials/i)).toBeDefined())
  })
})

describe('Registration Page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders the registration form and sign-in link', () => {
    render(<BrowserRouter><Register /></BrowserRouter>)
    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeDefined()
    expect(screen.getByLabelText('Email address')).toBeDefined()
    expect(screen.getByLabelText('Password')).toBeDefined()
    expect(screen.getByLabelText('Confirm password')).toBeDefined()
    expect(screen.getByLabelText('Account role')).toHaveValue('viewer')
    expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe('/login')
  })

  it('registers an account with the selected role and shows a sign-in link', async () => {
    api.post.mockResolvedValueOnce({
      data: { id: 'new-user', email: 'new@example.com', role: 'viewer', is_active: true }
    })
    render(<BrowserRouter><Register /></BrowserRouter>)
    await userEvent.type(screen.getByLabelText('Email address'), 'new@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'a-unique-password')
    await userEvent.type(screen.getByLabelText('Confirm password'), 'a-unique-password')
    await userEvent.selectOptions(screen.getByLabelText('Account role'), 'analyst')
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))

    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/auth/register', {
      email: 'new@example.com',
      password: 'a-unique-password',
      role: 'analyst'
    }))
    expect(await screen.findByRole('heading', { name: 'Account created' })).toBeDefined()
    expect(screen.getByRole('link', { name: 'Continue to sign in' }).getAttribute('href')).toBe('/login')
  })

  it('shows an error when the passwords do not match', async () => {
    render(<BrowserRouter><Register /></BrowserRouter>)
    await userEvent.type(screen.getByLabelText('Email address'), 'new@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'a-unique-password')
    await userEvent.type(screen.getByLabelText('Confirm password'), 'a-different-password')
    await userEvent.selectOptions(screen.getByLabelText('Account role'), 'admin')
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Passwords do not match.')
    expect(screen.getByText(/only choose this role for a trusted administrator/i)).toBeDefined()
    expect(api.post).not.toHaveBeenCalled()
  })
})

describe('Incident Reports Page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders object-valued audit details without crashing', async () => {
    api.get
      .mockResolvedValueOnce({
        data: [{ id: 'incident-1', title: 'DDoS incident', severity: 'High', status: 'open' }]
      })
      .mockResolvedValueOnce({
        data: {
          id: 'incident-1',
          title: 'DDoS incident',
          severity: 'High',
          status: 'open',
          threat_category: 'DDoS',
          alerts: [],
          ml_evidence: [],
          timeline: [],
          ai_report: null,
          response_actions: [],
          audit_logs: [{
            id: 'audit-1',
            action: 'response.executed',
            user_id: 'user-1',
            timestamp: '2026-10-09T00:00:00Z',
            details: { result: 'Simulated block_ip successfully.' }
          }]
        }
      })

    render(<Reports />)
    await userEvent.click(await screen.findByRole('button', { name: 'View evidence' }))

    expect(await screen.findByText(/"result": "Simulated block_ip successfully\."/)).toBeDefined()
    expect(screen.getByRole('heading', { name: 'Audit events (1)' })).toBeDefined()
  })
})

// ─────────────────────────────────────────────
// Dashboard Tests
// ─────────────────────────────────────────────
describe('Dashboard Page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.setItem('token', 'test.jwt.token')
  })

  it('renders dashboard content while data is loading', () => {
    api.get.mockReturnValue(new Promise(() => {})) // never resolves — shows loading state
    render(<BrowserRouter><Dashboard /></BrowserRouter>)
    expect(screen.getByRole('status').textContent).toMatch(/loading live dashboard data/i)
    expect(screen.getByText('Total Events')).toBeDefined()
  })

  it('renders stat cards after API response', async () => {
    api.get.mockResolvedValue({
      data: {
        total_events: 100,
        total_alerts: 5,
        total_incidents: 2,
        total_predictions: 95,
        high_severity_alerts: 3,
        generated_at: '2026-10-01T00:00:00'
      }
    })
    render(<BrowserRouter><Dashboard /></BrowserRouter>)
    await waitFor(() => {
      expect(screen.getByText('Total Events')).toBeDefined()
    })
  })

  it('renders without crashing on API failure', async () => {
    api.get.mockRejectedValue(new Error('Network Error'))
    render(<BrowserRouter><Dashboard /></BrowserRouter>)
    // Give it time to attempt the fetch and fail
    await new Promise(r => setTimeout(r, 200))
    expect(document.body).toBeDefined()
  })
})

// ─────────────────────────────────────────────
// Alerts Page Tests
// ─────────────────────────────────────────────
describe('Alerts Page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.setItem('token', 'test.jwt.token')
  })

  it('renders Alerts heading', () => {
    api.get.mockReturnValue(new Promise(() => {}))
    render(<BrowserRouter><Alerts /></BrowserRouter>)
    expect(screen.getByText('Live Alerts')).toBeDefined()
  })

  it('renders alert rows when API returns data', async () => {
    api.get.mockResolvedValue({
      data: [{
        id: 'alert-1',
        threat_category: 'DDoS',
        severity: 'High',
        confidence: 0.99,
        status: 'open',
        source_ip: '10.0.0.1',
        timestamp: '2026-10-01T12:00:00'
      }]
    })
    render(<BrowserRouter><Alerts /></BrowserRouter>)
    await waitFor(() => expect(screen.getByText('DDoS')).toBeDefined())
    expect(screen.getByText('10.0.0.1')).toBeDefined()
    expect(screen.getByText('Not in source')).toBeDefined()
    expect(screen.getByRole('columnheader', { name: 'Actions' }).className).toContain('sticky')
    expect(screen.getByRole('button', { name: 'Details' })).toBeDefined()
  })
})

describe('Admin account management', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.get.mockImplementation(path => Promise.resolve({
      data: path === '/auth/me'
        ? { email: 'admin@example.com', role: 'admin' }
        : path === '/users/' ? [] : {}
    }))
  })

  it('creates a selected-role account from Settings', async () => {
    api.post.mockResolvedValueOnce({
      data: { id: 'user-1', email: 'analyst@example.com', role: 'analyst', is_active: true }
    })
    render(<SettingsPage />)

    await screen.findByRole('heading', { name: 'User Accounts' })
    await userEvent.type(screen.getByLabelText('Email', { selector: 'input' }), 'analyst@example.com')
    await userEvent.type(screen.getByLabelText('Temporary password'), 'a-unique-password')
    await userEvent.selectOptions(screen.getByLabelText('Role'), 'analyst')
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))

    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/users/', {
      email: 'analyst@example.com',
      password: 'a-unique-password',
      role: 'analyst'
    }))
    expect(await screen.findByText('Created analyst account for analyst@example.com.')).toBeDefined()
    expect(screen.getByText('analyst@example.com')).toBeDefined()
  })
})

describe('LLM provider settings', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows OpenAI configuration status and server-side setup guidance', async () => {
    api.get.mockImplementation(path => Promise.resolve({
      data: path === '/auth/me'
        ? { email: 'admin@example.com', role: 'admin' }
        : path === '/users/' ? []
          : path === '/system/status'
            ? { llm: { provider: 'openai', model: 'gpt-4o-mini', configured: false } }
            : {}
    }))
    render(<SettingsPage />)

    expect(await screen.findByText('openai', { selector: 'span' })).toBeDefined()
    expect(screen.getAllByText('Not configured')).toHaveLength(2)
    expect(screen.getByText(/OPENAI_API_KEY/)).toBeDefined()
    expect(screen.getByText(/must not be entered here/i)).toBeDefined()
  })
})
