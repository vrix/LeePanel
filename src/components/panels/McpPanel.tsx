import { useCallback, useEffect, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { useTranslation } from 'react-i18next'

interface McpStatus {
  codex_found: boolean
  codex_path: string
  registered: boolean
  current: boolean
  registered_path: string
  version: string
  enabled: boolean
}

interface McpPermission {
  profile_id: string
  name: string
  host: string
  port: number
  username: string
  permission_level: 'none' | 'read' | 'manage' | 'system'
}

interface McpAuditEntry {
  id: number
  created_at: string
  profile_id: string
  method: string
  target: string
  success: boolean
  message: string
}

export default function McpPanel() {
  const { t } = useTranslation()
  const [status, setStatus] = useState<McpStatus | null>(null)
  const [permissions, setPermissions] = useState<McpPermission[]>([])
  const [audit, setAudit] = useState<McpAuditEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [nextStatus, nextPermissions, nextAudit] = await Promise.all([
        invoke<McpStatus>('mcp_get_status'),
        invoke<McpPermission[]>('mcp_list_permissions'),
        invoke<McpAuditEntry[]>('mcp_list_audit'),
      ])
      setStatus(nextStatus)
      setPermissions(nextPermissions)
      setAudit(nextAudit)
    } catch (e) {
      setError(String(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const runRegistration = async (command: 'mcp_register' | 'mcp_unregister') => {
    setBusy(true)
    setError('')
    try {
      await invoke(command)
      await load()
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy(false)
    }
  }

  const updatePermission = async (permission: McpPermission, permissionLevel: McpPermission['permission_level']) => {
    const next = { ...permission, permission_level: permissionLevel }
    setPermissions(current => current.map(item => item.profile_id === next.profile_id ? next : item))
    try {
      await invoke('mcp_set_server_permission', {
        profileId: next.profile_id,
        permissionLevel: next.permission_level,
      })
    } catch (e) {
      setError(String(e))
      await load()
    }
  }

  const statusLabel = !status?.codex_found ? t('mcp.codexMissing')
    : status.current && status.enabled ? t('mcp.registered')
      : status.current ? t('mcp.registeredDisabled')
        : status.registered ? t('mcp.outdated') : t('mcp.unregistered')

  return (
    <div className="settings-panel mcp-panel">
      <h2 className="settings-panel-title">{t('mcp.title')}</h2>
      {error && <div className="settings-error">{t('mcp.error')}: {error}</div>}

      <div className="settings-card">
        <div className="settings-card-header">{t('mcp.registration')}</div>
        <div className="settings-card-body">
          <div className="settings-row">
            <span className="settings-label">{loading ? t('mcp.loading') : statusLabel}</span>
            <span className={`mcp-status-dot ${status?.current && status.enabled ? 'active' : ''}`} />
          </div>
          {status?.codex_path && <div className="settings-row"><span className="settings-label">{t('mcp.codex')}</span><code>{status.codex_path}</code></div>}
          {status?.registered_path && <div className="settings-row"><span className="settings-label">{t('mcp.path')}</span><code>{status.registered_path}</code></div>}
          {status?.version && <div className="settings-row"><span className="settings-label">{t('mcp.version')}</span><code>{status.version}</code></div>}
          <div className="settings-hint">{t('mcp.restartHint')}</div>
          <div className="settings-btn-row">
            <button className="svc-cfg-btn" onClick={load} disabled={loading || busy}>{t('mcp.refresh')}</button>
            {(!status?.current || !status.enabled) && (
              <button className="svc-cfg-btn primary" onClick={() => runRegistration('mcp_register')} disabled={busy || !status?.codex_found}>
                {status?.registered ? t('mcp.reregister') : t('mcp.register')}
              </button>
            )}
            {(status?.registered || status?.enabled) && (
              <button className="svc-cfg-btn danger" onClick={() => runRegistration('mcp_unregister')} disabled={busy}>{t('mcp.unregister')}</button>
            )}
          </div>
        </div>
      </div>

      <div className="settings-card">
        <div className="settings-card-header">{t('mcp.permissions')}</div>
        <div className="settings-card-body">
          <div className="settings-hint">{t('mcp.permissionHint')}</div>
          {permissions.length === 0 && <div className="settings-muted">{t('mcp.noServers')}</div>}
          {permissions.map(permission => (
            <div className="mcp-server-permission" key={permission.profile_id}>
              <div className="mcp-server-title">
                <strong>{permission.name}</strong>
                <span>{permission.username}@{permission.host}:{permission.port}</span>
                {permission.username === 'root' && <em>{t('mcp.rootWarning')}</em>}
              </div>
              <div className="mcp-permission-level">
                <label htmlFor={`mcp-level-${permission.profile_id}`}>{t('mcp.level')}</label>
                <select
                  id={`mcp-level-${permission.profile_id}`}
                  value={permission.permission_level}
                  onChange={event => updatePermission(permission, event.target.value as McpPermission['permission_level'])}
                  disabled={!status?.current || !status.enabled}
                >
                  <option value="none">{t('mcp.none')}</option>
                  <option value="read">{t('mcp.read')}</option>
                  <option value="manage">{t('mcp.manage')}</option>
                  <option value="system">{t('mcp.system')}</option>
                </select>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="settings-card">
        <div className="settings-card-header">{t('mcp.audit')}</div>
        <div className="settings-card-body mcp-audit-list">
          {audit.length === 0 && <div className="settings-muted">{t('mcp.noAudit')}</div>}
          {audit.map(entry => (
            <div className="mcp-audit-row" key={entry.id}>
              <span>{entry.created_at}</span>
              <code>{entry.method}</code>
              <span>{entry.target || entry.profile_id || '—'}</span>
              <strong className={entry.success ? 'success' : 'failed'}>{entry.success ? t('mcp.success') : t('mcp.failed')}</strong>
              {!entry.success && <small title={entry.message}>{entry.message}</small>}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
