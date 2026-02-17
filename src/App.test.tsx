import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import App from './App'

describe('App', () => {
  it('renders OpenClaw Session Monitor heading', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'OpenClaw Session Monitor'
    )
  })

  it('renders the subtitle', () => {
    render(<App />)
    expect(
      screen.getByText(/Real-time visualization of active OpenClaw sessions/i)
    ).toBeInTheDocument()
  })

  it('renders the main content area', () => {
    render(<App />)
    expect(
      screen.getByText(/Session visualization coming soon/i)
    ).toBeInTheDocument()
  })
})
