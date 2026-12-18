import { preparePreviewDocument } from '../preview-document'

describe('preview documents', () => {
  it('turns a relative attachment URL into an absolute one and sets a base URL', () => {
    const html = '<html><head></head><body><img src="/api/attachments/file/abc"></body></html>'
    const prepared = preparePreviewDocument(html, 'https://shop.example')
    expect(prepared).toContain('<base href="https://shop.example/">')
    expect(prepared).toContain('src="https://shop.example/api/attachments/file/abc"')
    expect(prepared).not.toContain('src="/api/attachments/file/abc"')
  })
})
