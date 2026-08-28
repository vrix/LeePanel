import { describe, expect, it } from 'vitest'
import { getNextActiveTerminalId, type TerminalTabState } from '../src/components/terminalTabState'

const tabs: TerminalTabState[] = [
  { id: 'terminal-1', index: 1, status: 'running' },
  { id: 'terminal-2', index: 2, status: 'running' },
  { id: 'terminal-3', index: 3, status: 'running' },
]

describe('terminal tab selection', () => {
  it('keeps the current terminal when closing an inactive tab', () => {
    expect(getNextActiveTerminalId(tabs, 'terminal-1', 'terminal-2')).toBe('terminal-2')
  })

  it('selects the next terminal when closing the active tab', () => {
    expect(getNextActiveTerminalId(tabs, 'terminal-2', 'terminal-2')).toBe('terminal-3')
  })

  it('selects the previous terminal when closing the last active tab', () => {
    expect(getNextActiveTerminalId(tabs, 'terminal-3', 'terminal-3')).toBe('terminal-2')
  })

  it('returns null when the only terminal is closed', () => {
    expect(getNextActiveTerminalId([tabs[0]], 'terminal-1', 'terminal-1')).toBeNull()
  })
})
