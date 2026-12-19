export interface DocumentContent {
  type: string
  content: Array<Record<string, unknown>>
}

export interface Document {
  id: number
  title: string
  content: DocumentContent | null
  owner_id: number
  owner_name: string | null
  is_owner: boolean
  permission: string | null
  created_at: string
  updated_at: string
}

export interface User {
  id: number
  email: string
  name: string
  created_at: string
}

export interface Share {
  id: number
  document_id: number
  user_id: number
  user_email: string
  user_name: string
  permission: string
  created_at: string
}

export interface Upload {
  id: number
  filename: string
  original_filename: string
  file_type: string
  document_id: number | null
  uploaded_by: number
  created_at: string
}

export interface ShareFormData {
  document_id: number
  user_id: number
  permission: 'editor' | 'viewer'
}