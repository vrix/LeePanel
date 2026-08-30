import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Terminal, { type TerminalHandle } from './Terminal'
import {
  getNextActiveTerminalId,
  MAX_TERMINALS_PER_SERVER,
  type TerminalTabState,
  type TerminalTabStatus,
} from './terminalTabState'

interface TerminalTabsProps {
  sessionId: string | null
  isActive: boolean
  theme: string
  onShowToast?: (message: string) => void
}

export default forwardRef<TerminalHandle, TerminalTabsProps>(function TerminalTabs(
  { sessionId, isActive, theme, onShowToast },
  ref,
) {
  const { t } = useTranslation()
  const [tabs, setTabs] = useState<TerminalTabState[]>([
    { id: 'terminal-1', index: 1, status: 'creating' },
  ])
  const [activeId, setActiveId] = useState('terminal-1')
  const activeIdRef = useRef(activeId)
  const nextIndexRef = useRef(2)
  const terminalRefs = useRef(new Map<string, TerminalHandle | null>())

  useEffect(() => {
    activeIdRef.current = activeId
  }, [activeId])

  useImperativeHandle(ref, () => ({
    sendCommand: (command: string) => terminalRefs.current.get(activeIdRef.current)?.sendCommand(command),
    typeCommand: (command: string) => terminalRefs.current.get(activeIdRef.current)?.typeCommand(command),
    focus: () => terminalRefs.current.get(activeIdRef.current)?.focus(),
    clear: () => terminalRefs.current.get(activeIdRef.current)?.clear(),
    restart: () => terminalRefs.current.get(activeIdRef.current)?.restart(),
  }), [])

  const addTerminal = useCallback(() => {
    setTabs(current => {
      if (current.length >= MAX_TERMINALS_PER_SERVER) {
        onShowToast?.(`A server can have at most ${MAX_TERMINALS_PER_SERVER} terminals`)
        return current
      }
      const index = nextIndexRef.current++
      const tab = { id: `terminal-${index}`, index, status: 'creating' as const }
      setActiveId(tab.id)
      return [...current, tab]
    })
  }, [onShowToast])

  const closeTerminal = useCallback((terminalId: string) => {
    setTabs(current => {
      if (current.length === 1) return current
      const nextActiveId = getNextActiveTerminalId(current, terminalId, activeIdRef.current)
      if (nextActiveId) setActiveId(nextActiveId)
      terminalRefs.current.delete(terminalId)
      return current.filter(tab => tab.id !== terminalId)
    })
  }, [])

  const updateStatus = useCallback((terminalId: string, status: TerminalTabStatus, message?: string) => {
    setTabs(current => current.map(tab => (
      tab.id === terminalId ? { ...tab, status, error: message } : tab
    )))
    if (status === 'error' && message) onShowToast?.(message)
  }, [onShowToast])

  useEffect(() => {
    if (!isActive) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || !event.shiftKey) return
      if (event.key.toLowerCase() === 't') {
        event.preventDefault()
        addTerminal()
      } else if (event.key.toLowerCase() === 'w') {
        event.preventDefault()
        closeTerminal(activeIdRef.current)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [addTerminal, closeTerminal, isActive])

  return (
    <div className="terminal-tabs-layout">
      <div className="terminal-tabs-bar">
        <div className="terminal-tabs-scroll">
          {tabs.map(tab => (
            <button
              key={tab.id}
              type="button"
              className={`terminal-tab ${tab.id === activeId ? 'active' : ''}`}
              onClick={() => setActiveId(tab.id)}
              title={tab.error || `${t('nav.terminal')} ${tab.index}`}
            >
              <span className={`terminal-tab-status ${tab.status}`} />
              <span className="terminal-tab-name">{t('nav.terminal')} {tab.index}</span>
              {(tab.status === 'exited' || tab.status === 'error') && (
                <span
                  className="terminal-tab-restart"
                  role="button"
                  title="Restart"
                  onClick={(event) => {
                    event.stopPropagation()
                    terminalRefs.current.get(tab.id)?.restart()
                  }}
                >↻</span>
              )}
              {tabs.length > 1 && (
                <span
                  className="terminal-tab-close"
                  role="button"
                  aria-label={t('common.close')}
                  onClick={(event) => {
                    event.stopPropagation()
                    closeTerminal(tab.id)
                  }}
                >×</span>
              )}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="terminal-tab-add"
          onClick={addTerminal}
          disabled={tabs.length >= MAX_TERMINALS_PER_SERVER}
          title={`Ctrl+Shift+T (${tabs.length}/${MAX_TERMINALS_PER_SERVER})`}
        >+</button>
      </div>
      <div className="terminal-tabs-content">
        {tabs.map(tab => (
          <div
            key={tab.id}
            className="terminal-tab-panel"
            style={{ display: tab.id === activeId ? 'block' : 'none' }}
          >
            <Terminal
              ref={(handle) => { terminalRefs.current.set(tab.id, handle) }}
              sessionId={sessionId}
              terminalId={tab.id}
              isActive={isActive && tab.id === activeId}
              theme={theme}
              onStatusChange={(status, message) => updateStatus(tab.id, status, message)}
            />
          </div>
        ))}
      </div>
    </div>
  )
})
