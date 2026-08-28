export const MAX_TERMINALS_PER_SERVER = 8

export type TerminalTabStatus = 'creating' | 'running' | 'exited' | 'error'

export interface TerminalTabState {
  id: string
  index: number
  status: TerminalTabStatus
  error?: string
}

export function getNextActiveTerminalId(
  tabs: TerminalTabState[],
  closingId: string,
  activeId: string,
): string | null {
  if (closingId !== activeId) return activeId
  const closingIndex = tabs.findIndex(tab => tab.id === closingId)
  if (closingIndex < 0) return activeId
  return tabs[closingIndex + 1]?.id ?? tabs[closingIndex - 1]?.id ?? null
}
