// @vitest-environment jsdom
import { it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import Outbox from './Outbox'

it('filters by IST date and confirms only failed messages for retry', () => {
  const show = vi.fn(),
    retry = vi.fn()
  const row = {
    recipient: 'demo@example.org',
    subject: 'Approval',
    message: 'Private preview',
    created_at: '2026-12-15T19:00:00',
    attempts: 6,
  }
  const rows = [
    { ...row, id: 1, status: 'FAILED' },
    { ...row, id: 2, status: 'SENT' },
  ]
  render(<Outbox rows={rows} show={show} retry={retry} />)
  fireEvent.change(screen.getByLabelText('Created from'), {
    target: { value: '2026-12-16' },
  })
  expect(screen.getAllByText('Approval')).toHaveLength(2)
  fireEvent.change(screen.getByLabelText('Status'), {
    target: { value: 'SENT' },
  })
  expect(screen.queryByText('Retry')).toBeNull()
  fireEvent.click(screen.getByText('Reset'))
  fireEvent.click(screen.getByText('Retry'))
  expect(retry).not.toHaveBeenCalled()
  render(show.mock.calls[0][0].body)
  expect(screen.getByText('Private preview')).toBeTruthy()
  fireEvent.click(screen.getByText('Queue one retry'))
  expect(retry).toHaveBeenCalledWith(1)
})
