'use client'

import { useEffect, useRef, useCallback } from 'react'
import { useEditor, EditorContent, BubbleMenu, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Code,
  Heading1,
  Heading2,
  List,
} from 'lucide-react'
import type { DocumentContent } from '@/types'

interface DocEditorProps {
  documentId: number
  initialContent: DocumentContent | null
  canEdit: boolean
  onSave: (content: any) => void
  onEditorReady?: (editor: Editor | null) => void
}

export function DocEditor({
  documentId,
  initialContent,
  canEdit,
  onSave,
  onEditorReady,
}: DocEditorProps) {
  const loadedDocIdRef = useRef<number | null>(null)
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)
  const onSaveRef = useRef(onSave)
  onSaveRef.current = onSave

  const debouncedSave = useCallback((content: any) => {
    if (saveTimeout.current) clearTimeout(saveTimeout.current)
    saveTimeout.current = setTimeout(() => {
      onSaveRef.current(content)
    }, 800)
  }, [])

  useEffect(() => {
    return () => {
      if (saveTimeout.current) clearTimeout(saveTimeout.current)
    }
  }, [])

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3],
        },
        bulletList: {
          keepMarks: true,
          keepAttributes: false,
        },
        orderedList: {
          keepMarks: true,
          keepAttributes: false,
        },
      }),
      Underline,
    ],
    content: initialContent ?? { type: 'doc', content: [] },
    editable: canEdit,
    onUpdate: ({ editor: currentEditor }) => {
      debouncedSave(currentEditor.getJSON())
    },
  })

  useEffect(() => {
    if (!onEditorReady) return
    onEditorReady(editor ?? null)
    return () => onEditorReady(null)
  }, [editor, onEditorReady])

  useEffect(() => {
    if (!editor) return
    editor.setEditable(canEdit)
  }, [editor, canEdit])

  // Only load initial content when switching to a different document,
  // so background auto-save refetches never reset cursor or selection.
  useEffect(() => {
    if (!editor) return
    if (loadedDocIdRef.current !== documentId) {
      loadedDocIdRef.current = documentId
      editor.commands.setContent(initialContent ?? { type: 'doc', content: [] }, false)
    }
  }, [editor, documentId, initialContent])

  if (!editor) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-slate-400">
        Loading editor…
      </div>
    )
  }

  const bubbleBtn = (active: boolean) =>
    `flex h-7 w-7 items-center justify-center rounded text-xs transition-colors ${
      active
        ? 'bg-white/20 text-white'
        : 'text-slate-200 hover:bg-white/10 hover:text-white'
    }`

  return (
    <div className="relative w-full">
      {canEdit && (
        <BubbleMenu
          editor={editor}
          tippyOptions={{ duration: 120, placement: 'top' }}
          className="flex items-center gap-0.5 rounded-lg bg-slate-900 px-1.5 py-1 shadow-xl ring-1 ring-slate-800"
        >
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().toggleBold().run()}
            className={bubbleBtn(editor.isActive('bold'))}
            title="Bold (⌘B)"
          >
            <Bold size={14} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().toggleItalic().run()}
            className={bubbleBtn(editor.isActive('italic'))}
            title="Italic (⌘I)"
          >
            <Italic size={14} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            className={bubbleBtn(editor.isActive('underline'))}
            title="Underline (⌘U)"
          >
            <UnderlineIcon size={14} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().toggleStrike().run()}
            className={bubbleBtn(editor.isActive('strike'))}
            title="Strikethrough"
          >
            <Strikethrough size={14} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().toggleCode().run()}
            className={bubbleBtn(editor.isActive('code'))}
            title="Inline code"
          >
            <Code size={14} />
          </button>
          <div className="mx-1 h-4 w-px bg-slate-700" />
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
            className={bubbleBtn(editor.isActive('heading', { level: 1 }))}
            title="Heading 1"
          >
            <Heading1 size={14} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            className={bubbleBtn(editor.isActive('heading', { level: 2 }))}
            title="Heading 2"
          >
            <Heading2 size={14} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            className={bubbleBtn(editor.isActive('bulletList'))}
            title="Bullet list"
          >
            <List size={14} />
          </button>
        </BubbleMenu>
      )}

      <EditorContent
        className="tiptap w-full text-slate-800"
        editor={editor}
      />
    </div>
  )
}
