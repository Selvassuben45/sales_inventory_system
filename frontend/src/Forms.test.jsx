// @vitest-environment jsdom
import { it, expect, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Login } from './Forms'
afterEach(cleanup)
it('offers registration without privileged role selection', async () => {
  render(<Login customer />)
  await userEvent.click(screen.getByText('Create customer account'))
  expect(screen.getByLabelText('Full name').required).toBe(true)
  expect(screen.queryByRole('combobox')).toBeNull()
  expect(screen.getByLabelText('Password').minLength).toBe(10)
})
