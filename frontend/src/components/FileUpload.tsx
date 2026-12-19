'use client'

import { useState } from 'react'
import { CloudUpload, X, FileText } from 'lucide-react'
import { toast } from 'sonner'
import { uploadApi } from '@/lib/api'

interface FileUploadProps {
  open: boolean
  onClose: () => void
  onImport?: (file: File) => Promise<void> | void
}

const ALLOWED_TYPES = new Set([
  'text/plain',
  'text/markdown',
  'application/json',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
])

const ALLOWED_EXTENSIONS = ['.txt', '.md', '.json', '.docx']

function isSupportedFile(file: File | null): boolean {
  if (!file) return false
  if (file.type && ALLOWED_TYPES.has(file.type)) return true
  const lower = file.name.toLowerCase()
  return ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext))
}

export function FileUpload({ open, onClose, onImport }: FileUploadProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)

  if (!open) return null

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      setSelectedFile(e.target.files[0])
    }
  }

  const handleImport = async () => {
    if (!selectedFile) return
    setUploading(true)
    try {
      if (onImport) {
        await onImport(selectedFile)
      } else {
        await uploadApi.import(selectedFile)
      }
      onClose()
      setSelectedFile(null)
    } catch (e: any) {
      toast.error(e.response?.data?.detail || 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  const isValid = isSupportedFile(selectedFile)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
              <FileText size={16} />
            </div>
            <h2 className="text-base font-semibold text-slate-900">Import file</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6">
          <p className="mb-4 text-sm text-slate-500">
            Upload a <span className="font-medium text-slate-700">.txt</span>,{' '}
            <span className="font-medium text-slate-700">.md</span>,{' '}
            <span className="font-medium text-slate-700">.json</span>, or{' '}
            <span className="font-medium text-slate-700">.docx</span> file to create an editable document.
          </p>

          <div className="rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-8 text-center transition-colors hover:border-brand-300 hover:bg-brand-50/30">
            <input
              id="file-input"
              type="file"
              accept=".txt,.md,.json,.docx"
              className="sr-only"
              onChange={handleFileSelect}
            />
            <label
              htmlFor="file-input"
              className="flex cursor-pointer flex-col items-center gap-2 text-sm text-slate-600"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-slate-200">
                <CloudUpload size={20} className="text-brand-600" />
              </div>
              <span className="font-medium text-slate-700">Click to choose a file</span>
            </label>
            {selectedFile && (
              <div className="mt-3 text-xs font-medium text-slate-600">
                {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
              </div>
            )}
            {!isValid && selectedFile && (
              <p className="mt-2 text-xs text-red-600">
                File type not supported. Please use .txt, .md, .json, or .docx
              </p>
            )}
          </div>

          <div className="mt-6 flex items-center gap-3">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">
              Cancel
            </button>
            <button
              type="button"
              onClick={handleImport}
              disabled={!selectedFile || !isValid || uploading}
              className="btn-primary flex-1"
            >
              {uploading ? 'Importing…' : 'Create document'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
