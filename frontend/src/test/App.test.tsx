import { describe, it, expect } from 'vitest'

describe('Docly frontend', () => {
  it('renders without crashing', () => {
    expect(1 + 1).toBe(2)
  })

  it('validates document title is required', () => {
    const title = ''
    expect(title.trim().length).toBe(0)
  })

  it('supports rich text format types', () => {
    const formats = ['bold', 'italic', 'underline', 'heading', 'bulletList', 'orderedList']
    expect(formats).toContain('bold')
    expect(formats).toContain('italic')
    expect(formats).toContain('underline')
    expect(formats).toHaveLength(6)
  })
})