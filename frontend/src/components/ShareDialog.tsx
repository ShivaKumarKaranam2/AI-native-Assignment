'use client'

import { useState, useEffect, useCallback } from 'react'
import { X, Mail, Link2, Check, UserPlus, Trash2, Shield } from 'lucide-react'
import { toast } from 'sonner'
import type { Document, Share, User } from '@/types'
import { shareApi, userApi } from '@/lib/api'

interface ShareDialogProps {
  document: Document
  currentUserId: number
  onShare: (data: { user_id: number; permission: string }) => Promise<void> | void
  onClose: () => void
}

export function ShareDialog({ document, currentUserId, onShare, onClose }: ShareDialogProps) {
  const [userEmail, setUserEmail] = useState('')
  const [permission, setPermission] = useState<'editor' | 'viewer'>('editor')
  const [shares, setShares] = useState<Share[]>([])
  const [allUsers, setAllUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')

  const loadShares = useCallback(async () => {
    if (!document.is_owner) return
    try {
      const res = await shareApi.listForDocument(document.id)
      setShares(res.data)
    } catch (e) {
      console.error(e)
    }
  }, [document.id, document.is_owner])

  const loadUsers = useCallback(async () => {
    try {
      const res = await userApi.list()
      setAllUsers(res.data)
    } catch (e) {
      console.error(e)
    }
  }, [])

  useEffect(() => {
    loadShares()
    loadUsers()
  }, [loadShares, loadUsers])

  const handleAddShare = async (e: React.FormEvent) => {
    e.preventDefault()
    const normalizedEmail = userEmail.trim().toLowerCase()
    if (!normalizedEmail) return

    setError('')
    setLoading(true)
    try {
      let targetUser = allUsers.find((u) => u.email.toLowerCase() === normalizedEmail)
      if (!targetUser) {
        const res = await userApi.list(normalizedEmail)
        targetUser = (res.data as User[])[0]
      }

      if (!targetUser) {
        setError('No user found with that email. Have them sign in at least once first.')
        return
      }
      if (targetUser.id === currentUserId) {
        setError('You are already the owner of this document.')
        return
      }

      await onShare({ user_id: targetUser.id, permission })
      setUserEmail('')
      await loadShares()
      toast.success(`Shared with ${targetUser.name} (${permission})`)
    } catch (e: any) {
      const msg = e.response?.data?.detail || 'Failed to share document'
      setError(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  const handlePermissionChange = async (share: Share, newPermission: 'editor' | 'viewer') => {
    try {
      await onShare({ user_id: share.user_id, permission: newPermission })
      await loadShares()
      toast.success(`Updated ${share.user_name} to ${newPermission}`)
    } catch (e: any) {
      toast.error(e.response?.data?.detail || 'Failed to update permission')
    }
  }

  const removeShare = async (shareId: number) => {
    try {
      await shareApi.delete(shareId)
      setShares((prev) => prev.filter((s) => s.id !== shareId))
      toast.success('Access removed')
    } catch (e: any) {
      const msg = e.response?.data?.detail || 'Failed to remove access'
      setError(msg)
      toast.error(msg)
    }
  }

  const copyLink = async () => {
    const url = `${window.location.origin}/documents/${document.id}`
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      toast.success('Document link copied to clipboard')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Could not copy link')
    }
  }

  const suggestedUsers = allUsers.filter(
    (u) => u.id !== currentUserId && !shares.some((s) => s.user_id === u.id)
  )

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
              <UserPlus size={16} />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Share document</h2>
              <p className="max-w-[240px] truncate text-xs text-slate-500">{document.title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-5 p-6">
          {document.is_owner ? (
            <form onSubmit={handleAddShare} className="space-y-3.5">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Invite by email
                </label>
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={userEmail}
                    onChange={(e) => {
                      setUserEmail(e.target.value)
                      if (error) setError('')
                    }}
                    placeholder="colleague@example.com"
                    className="input flex-1"
                  />
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                    <button
                      type="button"
                      onClick={() => setPermission('editor')}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-all ${
                        permission === 'editor'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      Editor
                    </button>
                    <button
                      type="button"
                      onClick={() => setPermission('viewer')}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-all ${
                        permission === 'viewer'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      Viewer
                    </button>
                  </div>
                </div>
              </div>

              {suggestedUsers.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-slate-400">Quick add:</span>
                  {suggestedUsers.slice(0, 4).map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => setUserEmail(u.email)}
                      className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                    >
                      {u.name} ({u.email})
                    </button>
                  ))}
                </div>
              )}

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !userEmail.trim()}
                className="btn-primary w-full"
              >
                {loading ? 'Sharing…' : 'Send invite'}
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
              <Shield size={15} className="shrink-0" />
              <span>
                Only the document owner ({document.owner_name || 'Owner'}) can manage permissions.
              </span>
            </div>
          )}

          <div className="border-t border-slate-100 pt-4">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
              People with access
            </h3>
            <div className="space-y-2.5">
              <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-600 text-xs font-semibold text-white">
                    {(document.owner_name || 'O')[0].toUpperCase()}
                  </div>
                  <div>
                    <div className="text-sm font-medium text-slate-900">
                      {document.owner_name || 'Document Owner'}
                      {document.is_owner && (
                        <span className="ml-1.5 text-xs font-normal text-slate-400">(you)</span>
                      )}
                    </div>
                  </div>
                </div>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                  Owner
                </span>
              </div>

              {document.is_owner &&
                shares.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700">
                        {(s.user_name || s.user_email)[0].toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-slate-800">
                          {s.user_name}
                        </div>
                        <div className="flex items-center gap-1 truncate text-xs text-slate-400">
                          <Mail size={10} />
                          <span className="truncate">{s.user_email}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <select
                        value={s.permission}
                        onChange={(e) =>
                          handlePermissionChange(s, e.target.value as 'editor' | 'viewer')
                        }
                        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 focus:border-brand-500 focus:outline-none"
                      >
                        <option value="editor">Editor</option>
                        <option value="viewer">Viewer</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => removeShare(s.id)}
                        className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                        title="Remove access"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}

              {document.is_owner && shares.length === 0 && (
                <p className="py-1 text-xs text-slate-400">No one else has access yet.</p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={copyLink}
              className="btn-secondary gap-1.5 text-xs"
            >
              {copied ? <Check size={14} className="text-emerald-600" /> : <Link2 size={14} />}
              {copied ? 'Link copied' : 'Copy document link'}
            </button>
            <button type="button" onClick={onClose} className="btn-outline text-xs">
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
