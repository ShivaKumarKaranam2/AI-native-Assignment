import { useState, useCallback, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { Editor as TiptapEditor } from '@tiptap/react'
import { toast } from 'sonner'
import { documentApi } from '@/lib/api'
import { useDocuments, getCurrentUserId } from '@/hooks/useDocuments'
import { DocEditor } from '@/components/DocEditor'
import { ShareDialog } from '@/components/ShareDialog'
import { FileUpload } from '@/components/FileUpload'
import { DoclyLogo } from '@/components/DoclyLogo'
import {
  ArrowLeft,
  Share2,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Pilcrow,
  List,
  ListOrdered,
  Quote,
  Minus,
  Undo2,
  Redo2,
  Save,
  CloudUpload,
  Check,
  Lock,
} from 'lucide-react'
import type { Document } from '@/types'

export default function Editor() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const docId = id ? Number(id) : 0
  const userId = getCurrentUserId()

  const { shareDocument, importDocument } = useDocuments()

  const {
    data: doc,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['document', docId, userId],
    queryFn: async () => {
      const res = await documentApi.get(docId)
      return res.data as Document
    },
    enabled: docId > 0,
    retry: false,
  })

  const [editor, setEditor] = useState<TiptapEditor | null>(null)
  const [, setToolbarTick] = useState(0)
  const [titleInput, setTitleInput] = useState('')
  const [openShare, setOpenShare] = useState(false)
  const [openUpload, setOpenUpload] = useState(false)
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle')

  useEffect(() => {
    if (doc) {
      setTitleInput(doc.title)
    }
  }, [doc?.id, doc?.title])

  // Re-render toolbar active states whenever selection or content changes
  useEffect(() => {
    if (!editor) return
    const update = () => setToolbarTick((t) => t + 1)
    editor.on('transaction', update)
    editor.on('selectionUpdate', update)
    return () => {
      editor.off('transaction', update)
      editor.off('selectionUpdate', update)
    }
  }, [editor])

  const saveMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: { title?: string; content?: any } }) => {
      const res = await documentApi.update(id, data)
      return res.data as Document
    },
    onMutate: () => setSaveStatus('saving'),
    onSuccess: (updated) => {
      setSaveStatus('saved')
      setTimeout(() => setSaveStatus('idle'), 1500)
      queryClient.setQueryData(['document', docId, userId], updated)
      queryClient.invalidateQueries({ queryKey: ['documents', userId] })
    },
    onError: (err: any) => {
      setSaveStatus('idle')
      toast.error(err.response?.data?.detail || 'Failed to save changes')
    },
  })

  const handleSaveContent = useCallback(
    (content: any) => {
      if (!doc) return
      saveMutation.mutate({ id: doc.id, data: { content } })
    },
    [doc, saveMutation]
  )

  const handleTitleCommit = () => {
    if (!doc) return
    const trimmed = titleInput.trim()
    if (!trimmed) {
      setTitleInput(doc.title)
      return
    }
    if (trimmed !== doc.title) {
      saveMutation.mutate({ id: doc.id, data: { title: trimmed } })
    }
  }

  const handleShare = async (data: { user_id: number; permission: string }) => {
    await shareDocument({ document_id: docId, ...data })
  }

  const handleImport = async (file: File) => {
    try {
      const res = await importDocument(file)
      setOpenUpload(false)
      toast.success(`Imported "${res.title}"`)
      navigate(`/documents/${res.id}`)
    } catch (e: any) {
      toast.error(e.response?.data?.detail || 'Import failed')
    }
  }

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-600 border-t-transparent" />
          <p className="text-sm text-slate-500">Loading document…</p>
        </div>
      </div>
    )
  }

  if (error || !doc) {
    const status = (error as any)?.response?.status
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
          <Lock size={22} />
        </div>
        <h1 className="text-lg font-semibold text-slate-900">
          {status === 403 ? 'You do not have access to this document' : 'Document not found'}
        </h1>
        <p className="mt-1 max-w-sm text-sm text-slate-500">
          {status === 403
            ? 'Ask the document owner to share it with your account, or switch users.'
            : 'This document may have been deleted or the link is invalid.'}
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="btn-primary mt-5 gap-2"
        >
          <ArrowLeft size={16} /> Back to documents
        </button>
      </div>
    )
  }

  const canEdit = doc.is_owner || doc.permission === 'editor'

  const toolBtn = (active: boolean, disabled = false) =>
    `flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
      disabled
        ? 'cursor-not-allowed text-slate-300'
        : active
        ? 'bg-brand-50 text-brand-700 ring-1 ring-brand-200'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`

  return (
    <div className="flex h-screen flex-col bg-slate-100/70">
      {/* Top Header */}
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2.5 sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            title="Back to documents"
          >
            <ArrowLeft size={18} />
          </button>

          <DoclyLogo size="sm" />

          <div className="min-w-0 flex-1 max-w-md">
            {canEdit ? (
              <input
                type="text"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                onBlur={handleTitleCommit}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur()
                  }
                }}
                className="w-full truncate rounded-md border border-transparent px-2 py-1 text-base font-semibold text-slate-900 transition-colors hover:border-slate-200 focus:border-brand-500 focus:bg-white focus:outline-none"
                aria-label="Document title"
              />
            ) : (
              <h1 className="truncate px-2 py-1 text-base font-semibold text-slate-900">
                {doc.title}
              </h1>
            )}
          </div>

          <div className="hidden items-center gap-1.5 text-xs md:flex">
            {saveStatus === 'saving' && (
              <span className="flex items-center gap-1 text-brand-600">
                <Save size={13} className="animate-pulse" /> Saving…
              </span>
            )}
            {saveStatus === 'saved' && (
              <span className="flex items-center gap-1 text-emerald-600">
                <Check size={13} /> Saved
              </span>
            )}
            {saveStatus === 'idle' && (
              <span className="text-slate-400">Saved to cloud</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!canEdit && (
            <span className="flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">
              <Lock size={12} /> View only
            </span>
          )}
          <button
            type="button"
            onClick={() => setOpenUpload(true)}
            className="btn-secondary gap-1.5 px-3 py-1.5 text-xs"
            title="Import file"
          >
            <CloudUpload size={15} />
            <span className="hidden sm:inline">Import</span>
          </button>
          <button
            type="button"
            onClick={() => setOpenShare(true)}
            className="btn-primary gap-1.5 px-3.5 py-1.5 text-xs"
          >
            <Share2 size={15} />
            <span>Share</span>
          </button>
        </div>
      </header>

      {/* Horizontal Formatting Toolbar */}
      <div className="border-b border-slate-200 bg-white/95 px-4 py-1.5 backdrop-blur-sm">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-1">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().undo().run()}
            disabled={!canEdit || !editor?.can().undo()}
            className={toolBtn(false, !canEdit || !editor?.can().undo())}
            title="Undo (⌘Z)"
          >
            <Undo2 size={15} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().redo().run()}
            disabled={!canEdit || !editor?.can().redo()}
            className={toolBtn(false, !canEdit || !editor?.can().redo())}
            title="Redo (⌘⇧Z)"
          >
            <Redo2 size={15} />
          </button>

          <div className="mx-1.5 h-5 w-px bg-slate-200" />

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().setParagraph().run()}
            disabled={!canEdit}
            className={toolBtn(!!editor?.isActive('paragraph'), !canEdit)}
            title="Normal text"
          >
            <Pilcrow size={15} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
            disabled={!canEdit}
            className={toolBtn(!!editor?.isActive('heading', { level: 1 }), !canEdit)}
            title="Heading 1"
          >
            <Heading1 size={16} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
            disabled={!canEdit}
            className={toolBtn(!!editor?.isActive('heading', { level: 2 }), !canEdit)}
            title="Heading 2"
          >
            <Heading2 size={16} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
            disabled={!canEdit}
            className={toolBtn(!!editor?.isActive('heading', { level: 3 }), !canEdit)}
            title="Heading 3"
          >
            <Heading3 size={16} />
          </button>

          <div className="mx-1.5 h-5 w-px bg-slate-200" />

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleBold().run()}
            disabled={!canEdit}
            className={toolBtn(!!editor?.isActive('bold'), !canEdit)}
            title="Bold (⌘B)"
          >
            <Bold size={15} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
            disabled={!canEdit}
            className={toolBtn(!!editor?.isActive('italic'), !canEdit)}
            title="Italic (⌘I)"
          >
            <Italic size={15} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleUnderline().run()}
            disabled={!canEdit}
            className={toolBtn(!!editor?.isActive('underline'), !canEdit)}
            title="Underline (⌘U)"
          >
            <Underline size={15} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleStrike().run()}
            disabled={!canEdit}
            className={toolBtn(!!editor?.isActive('strike'), !canEdit)}
            title="Strikethrough"
          >
            <Strikethrough size={15} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleCode().run()}
            disabled={!canEdit}
            className={toolBtn(!!editor?.isActive('code'), !canEdit)}
            title="Inline code"
          >
            <Code size={15} />
          </button>

          <div className="mx-1.5 h-5 w-px bg-slate-200" />

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
            disabled={!canEdit}
            className={toolBtn(!!editor?.isActive('bulletList'), !canEdit)}
            title="Bulleted list"
          >
            <List size={15} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
            disabled={!canEdit}
            className={toolBtn(!!editor?.isActive('orderedList'), !canEdit)}
            title="Numbered list"
          >
            <ListOrdered size={15} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleBlockquote().run()}
            disabled={!canEdit}
            className={toolBtn(!!editor?.isActive('blockquote'), !canEdit)}
            title="Quote"
          >
            <Quote size={15} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().setHorizontalRule().run()}
            disabled={!canEdit}
            className={toolBtn(false, !canEdit)}
            title="Horizontal divider"
          >
            <Minus size={15} />
          </button>
        </div>
      </div>

      {/* Document Canvas */}
      <main className="flex-1 overflow-y-auto px-4 py-8 sm:px-8">
        <div className="mx-auto max-w-[816px] rounded-xl border border-slate-200/80 bg-white px-8 py-10 shadow-sm sm:px-14 sm:py-12">
          <DocEditor
            documentId={doc.id}
            initialContent={doc.content}
            canEdit={canEdit}
            onSave={handleSaveContent}
            onEditorReady={setEditor}
          />
        </div>
      </main>

      {openShare && (
        <ShareDialog
          document={doc}
          currentUserId={Number(userId)}
          onShare={handleShare}
          onClose={() => setOpenShare(false)}
        />
      )}

      <FileUpload
        open={openUpload}
        onClose={() => setOpenUpload(false)}
        onImport={handleImport}
      />
    </div>
  )
}
