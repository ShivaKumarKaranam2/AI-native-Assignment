import { useState, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useDocuments, getCurrentUserId } from '@/hooks/useDocuments'
import { userApi } from '@/lib/api'
import { FileUpload } from '@/components/FileUpload'
import { ShareDialog } from '@/components/ShareDialog'
import { DoclyLogo } from '@/components/DoclyLogo'
import type { Document, DocumentContent, User as UserType } from '@/types'
import {
  FileText,
  Share2,
  LogOut,
  Plus,
  Search,
  CloudUpload,
  Trash2,
  FolderOpen,
  Users,
  Clock,
} from 'lucide-react'

function extractPreviewText(content: DocumentContent | null): string {
  if (!content?.content?.length) return 'Empty document — click to start writing'
  const parts: string[] = []
  const walk = (nodes: any[]) => {
    for (const node of nodes) {
      if (node.text) parts.push(node.text)
      if (Array.isArray(node.content)) walk(node.content)
      if (parts.join(' ').length > 140) break
    }
  }
  walk(content.content)
  const text = parts.join(' ').trim()
  return text || 'Empty document — click to start writing'
}

export default function Home() {
  const userId = getCurrentUserId()
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const {
    documents,
    isLoading,
    createDocument,
    deleteDocument,
    shareDocument,
    importDocument,
    isCreating,
  } = useDocuments()

  const { data: currentUser } = useQuery({
    queryKey: ['me', userId],
    queryFn: async () => {
      const res = await userApi.me()
      return res.data as UserType
    },
    retry: false,
  })

  const [newTitle, setNewTitle] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [activeTab, setActiveTab] = useState<'all' | 'owned' | 'shared'>('all')
  const [openUpload, setOpenUpload] = useState(false)
  const [shareDoc, setShareDoc] = useState<Document | null>(null)

  const handleCreate = async (e?: React.FormEvent) => {
    e?.preventDefault()
    const title = newTitle.trim()
    if (!title) return
    try {
      const created = await createDocument({
        title,
        content: { type: 'doc', content: [] },
      })
      setNewTitle('')
      toast.success(`Created "${created.title}"`)
      navigate(`/documents/${created.id}`)
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to create document')
    }
  }

  const handleImport = async (file: File) => {
    const res = await importDocument(file)
    setOpenUpload(false)
    toast.success(`Imported "${res.title}"`)
    navigate(`/documents/${res.id}`)
  }

  const handleDelete = async (e: React.MouseEvent, doc: Document) => {
    e.preventDefault()
    e.stopPropagation()
    if (!window.confirm(`Delete "${doc.title}"? This cannot be undone.`)) return
    try {
      await deleteDocument(doc.id)
      toast.success(`Deleted "${doc.title}"`)
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to delete document')
    }
  }

  const handleSignOut = () => {
    localStorage.removeItem('docly_token')
    localStorage.removeItem('docly_user_id')
    queryClient.clear()
    navigate('/login')
  }

  const owned = useMemo(() => documents.filter((d) => d.is_owner), [documents])
  const shared = useMemo(() => documents.filter((d) => !d.is_owner), [documents])

  const filteredDocs = useMemo(() => {
    const base =
      activeTab === 'owned' ? owned : activeTab === 'shared' ? shared : documents
    const q = searchQuery.trim().toLowerCase()
    if (!q) return base
    return base.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        (d.owner_name && d.owner_name.toLowerCase().includes(q))
    )
  }, [activeTab, documents, owned, shared, searchQuery])

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-600 border-t-transparent" />
          <p className="text-sm text-slate-500">Loading documents…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-screen flex-col bg-slate-50">
      {/* Top Navbar */}
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-3">
        <div className="flex items-center gap-3">
          <DoclyLogo size="md" />
          <div>
            <h1 className="text-lg font-bold leading-tight tracking-tight text-slate-900">
              Docly
            </h1>
            <p className="text-[11px] text-slate-400">Collaborative workspace</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 sm:flex">
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-[11px] font-semibold text-white">
              {(currentUser?.name || `U${userId}`)[0].toUpperCase()}
            </div>
            <div className="text-xs">
              <span className="font-medium text-slate-800">
                {currentUser?.name || `User ${userId}`}
              </span>
              {currentUser?.email && (
                <span className="ml-1.5 text-slate-400">({currentUser.email})</span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="btn-secondary gap-1.5 px-3 py-1.5 text-xs"
          >
            <LogOut size={14} /> Sign out
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside className="hidden w-64 flex-col border-r border-slate-200 bg-white p-4 md:flex">
          <button
            type="button"
            onClick={() => setOpenUpload(true)}
            className="btn-secondary mb-5 w-full gap-2 text-xs"
          >
            <CloudUpload size={15} /> Import file
          </button>

          <nav className="space-y-1">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                activeTab === 'all'
                  ? 'bg-brand-50 text-brand-700'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <FolderOpen size={16} /> All Documents
              </span>
              <span className="text-xs opacity-70">{documents.length}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('owned')}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                activeTab === 'owned'
                  ? 'bg-brand-50 text-brand-700'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <FileText size={16} /> My Documents
              </span>
              <span className="text-xs opacity-70">{owned.length}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('shared')}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                activeTab === 'shared'
                  ? 'bg-brand-50 text-brand-700'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Users size={16} /> Shared with me
              </span>
              <span className="text-xs opacity-70">{shared.length}</span>
            </button>
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto p-6 lg:p-8">
          <div className="mx-auto max-w-5xl">
            {/* Action Bar */}
            <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 max-w-sm">
                <Search
                  size={16}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search documents…"
                  className="input pl-9"
                />
              </div>

              <form onSubmit={handleCreate} className="flex items-center gap-2">
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="New document title…"
                  className="input w-56 sm:w-64"
                />
                <button
                  type="submit"
                  disabled={!newTitle.trim() || isCreating}
                  className="btn-primary shrink-0 gap-1.5"
                >
                  <Plus size={16} />
                  {isCreating ? 'Creating…' : 'New doc'}
                </button>
              </form>
            </div>

            {/* Section Title */}
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                {activeTab === 'all'
                  ? 'All Documents'
                  : activeTab === 'owned'
                  ? 'My Documents'
                  : 'Shared with me'}
              </h2>
              <span className="text-xs text-slate-500">
                {filteredDocs.length} document{filteredDocs.length !== 1 ? 's' : ''}
              </span>
            </div>

            {/* Document Grid */}
            {filteredDocs.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <FileText size={22} />
                </div>
                <p className="text-sm font-medium text-slate-700">No documents found</p>
                <p className="mt-1 text-xs text-slate-400">
                  Create a new document above or import a file to get started.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredDocs.map((doc) => (
                  <Link
                    key={doc.id}
                    to={`/documents/${doc.id}`}
                    className="group relative flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
                  >
                    <div>
                      <div className="mb-3 flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                              doc.is_owner
                                ? 'bg-brand-50 text-brand-600'
                                : 'bg-purple-50 text-purple-600'
                            }`}
                          >
                            {doc.is_owner ? <FileText size={17} /> : <Share2 size={17} />}
                          </div>
                          <div className="min-w-0">
                            <h3 className="truncate text-sm font-semibold text-slate-900 group-hover:text-brand-600">
                              {doc.title}
                            </h3>
                            <p className="text-[11px] text-slate-400">
                              {doc.is_owner ? 'Owned by you' : `By ${doc.owner_name || 'Unknown'}`}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            doc.is_owner
                              ? 'bg-emerald-50 text-emerald-700'
                              : doc.permission === 'editor'
                              ? 'bg-brand-50 text-brand-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {doc.is_owner ? 'Owner' : doc.permission}
                        </span>
                      </div>

                      <p className="line-clamp-2 text-xs leading-relaxed text-slate-500">
                        {extractPreviewText(doc.content)}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                      <span className="flex items-center gap-1 text-[11px] text-slate-400">
                        <Clock size={12} />
                        {new Date(doc.updated_at).toLocaleDateString()}
                      </span>

                      {doc.is_owner && (
                        <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault()
                              e.stopPropagation()
                              setShareDoc(doc)
                            }}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"
                            title="Share"
                          >
                            <Share2 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDelete(e, doc)}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            title="Delete"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </main>
      </div>

      <FileUpload
        open={openUpload}
        onClose={() => setOpenUpload(false)}
        onImport={handleImport}
      />

      {shareDoc && (
        <ShareDialog
          document={shareDoc}
          currentUserId={Number(userId)}
          onShare={async (data) => {
            await shareDocument({ document_id: shareDoc.id, ...data })
          }}
          onClose={() => setShareDoc(null)}
        />
      )}
    </div>
  )
}
