import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { documentApi, shareApi, uploadApi } from '@/lib/api'
import type { Document } from '@/types'

export function getCurrentUserId(): string {
  return localStorage.getItem('docly_user_id') || '1'
}

export function useDocuments() {
  const queryClient = useQueryClient()
  const userId = getCurrentUserId()

  const query = useQuery({
    queryKey: ['documents', userId],
    queryFn: async () => {
      const res = await documentApi.list()
      return res.data as Document[]
    },
  })

  const createMutation = useMutation({
    mutationFn: async (data: { title: string; content?: any }) => {
      const res = await documentApi.create(data)
      return res.data as Document
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents', userId] })
    },
  })

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: { title?: string; content?: any } }) => {
      const res = await documentApi.update(id, data)
      return res.data as Document
    },
    onMutate: async ({ id, data }: { id: number; data: { title?: string; content?: any } }) => {
      await queryClient.cancelQueries({ queryKey: ['documents', userId] })
      const previous = queryClient.getQueryData<Document[]>(['documents', userId])

      queryClient.setQueryData<Document[]>(['documents', userId], (old) =>
        old?.map((doc) => (doc.id === id ? { ...doc, ...data } : doc)) || []
      )

      return { previous }
    },
    onError: (_err, _vars, context) => {
      queryClient.setQueryData(['documents', userId], context?.previous)
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['documents', userId] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => documentApi.delete(id).then(() => id),
    onSuccess: (id) => {
      queryClient.setQueryData<Document[]>(['documents', userId], (old) =>
        old?.filter((d) => d.id !== id) || []
      )
      queryClient.invalidateQueries({ queryKey: ['documents', userId] })
    },
  })

  const shareMutation = useMutation({
    mutationFn: (data: {
      document_id: number
      user_id: number
      permission?: string
    }) => shareApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] })
      queryClient.invalidateQueries({ queryKey: ['shares'] })
    },
  })

  const importMutation = useMutation({
    mutationFn: async (file: File) => {
      const res = await uploadApi.import(file)
      return res.data as Document
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents', userId] })
    },
  })

  return {
    documents: query.data || [],
    isLoading: query.isLoading,
    error: query.error,
    createDocument: createMutation.mutateAsync,
    updateDocument: updateMutation.mutateAsync,
    deleteDocument: deleteMutation.mutateAsync,
    shareDocument: shareMutation.mutateAsync,
    importDocument: importMutation.mutateAsync,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isImporting: importMutation.isPending,
  }
}
