import { useEffect, useRef, useState } from 'react'
import {
  AlignCenter,
  AlignLeft,
  Bold,
  Eraser,
  Heading2,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Pilcrow,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
} from 'lucide-react'

interface RichTextEditorProps {
  value: string
  onChange: (html: string) => void
}

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('读取图片失败'))
    reader.readAsDataURL(file)
  })
}

async function compressImage(file: File) {
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('图片不能超过 8MB')
  }
  const original = await readFileAsDataUrl(file)
  if (file.type === 'image/gif') return original

  const image = new Image()
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve()
    image.onerror = () => reject(new Error('图片解析失败'))
    image.src = original
  })
  const maxWidth = 1200
  const scale = Math.min(1, maxWidth / image.width)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  const context = canvas.getContext('2d')
  if (!context) return original
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.84)
}

function plainTextLength(html: string) {
  const container = document.createElement('div')
  container.innerHTML = html
  return (container.textContent ?? '').replace(/\s+/g, '').length
}

export function RichTextEditor({ value, onChange }: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const savedRangeRef = useRef<Range | null>(null)
  const [imageError, setImageError] = useState('')
  const [wordCount, setWordCount] = useState(() => plainTextLength(value))

  useEffect(() => {
    const editor = editorRef.current
    if (!editor) return
    if (!editor.contains(document.activeElement) && editor.innerHTML !== value) {
      editor.innerHTML = value
      setWordCount(plainTextLength(value))
    }
  }, [value])

  const emitChange = () => {
    const html = editorRef.current?.innerHTML ?? ''
    setWordCount(plainTextLength(html))
    onChange(html)
  }

  const saveSelection = () => {
    const selection = window.getSelection()
    if (!selection || selection.rangeCount === 0) return
    const range = selection.getRangeAt(0)
    if (editorRef.current?.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange()
    }
  }

  const restoreSelection = () => {
    const editor = editorRef.current
    if (!editor) return null
    editor.focus()
    const selection = window.getSelection()
    if (!selection) return null
    let range = savedRangeRef.current?.cloneRange() ?? null
    if (!range || !editor.contains(range.commonAncestorContainer)) {
      range = document.createRange()
      range.selectNodeContents(editor)
      range.collapse(false)
    }
    selection.removeAllRanges()
    selection.addRange(range)
    return range
  }

  const runCommand = (command: string, argument?: string) => {
    editorRef.current?.focus()
    document.execCommand(command, false, argument)
    saveSelection()
    emitChange()
  }

  const insertLink = () => {
    saveSelection()
    const url = window.prompt('输入链接地址', 'https://')
    if (!url || url === 'https://') return
    restoreSelection()
    document.execCommand('createLink', false, url)
    emitChange()
  }

  const insertImageAtCursor = (src: string, alt: string) => {
    const editor = editorRef.current
    const range = restoreSelection()
    if (!editor || !range) return
    range.deleteContents()
    const image = document.createElement('img')
    image.src = src
    image.alt = alt || '正文配图'
    range.insertNode(image)

    const paragraph = document.createElement('p')
    paragraph.innerHTML = '<br>'
    const afterImage = document.createRange()
    afterImage.setStartAfter(image)
    afterImage.collapse(true)
    afterImage.insertNode(paragraph)

    const nextCaret = document.createRange()
    nextCaret.setStart(paragraph, 0)
    nextCaret.collapse(true)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(nextCaret)
    savedRangeRef.current = nextCaret.cloneRange()
    emitChange()
  }

  const handleImageFiles = async (files: FileList | null) => {
    if (!files?.length) return
    setImageError('')
    const imageFiles = Array.from(files).filter((file) => file.type.startsWith('image/'))
    if (!imageFiles.length) {
      setImageError('请选择图片文件')
      return
    }
    for (const file of imageFiles) {
      try {
        const dataUrl = await compressImage(file)
        insertImageAtCursor(dataUrl, file.name.replace(/\.[^.]+$/, ''))
      } catch (error) {
        setImageError(error instanceof Error ? error.message : '图片插入失败')
      }
    }
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const toolbarButtons: {
    label: string
    icon: typeof Bold
    action: () => void
  }[] = [
    { label: '撤销', icon: Undo2, action: () => runCommand('undo') },
    { label: '重做', icon: Redo2, action: () => runCommand('redo') },
    { label: '正文', icon: Pilcrow, action: () => runCommand('formatBlock', 'p') },
    { label: '小标题', icon: Heading2, action: () => runCommand('formatBlock', 'h2') },
    { label: '加粗', icon: Bold, action: () => runCommand('bold') },
    { label: '斜体', icon: Italic, action: () => runCommand('italic') },
    { label: '下划线', icon: Underline, action: () => runCommand('underline') },
    { label: '删除线', icon: Strikethrough, action: () => runCommand('strikeThrough') },
    { label: '无序列表', icon: List, action: () => runCommand('insertUnorderedList') },
    { label: '有序列表', icon: ListOrdered, action: () => runCommand('insertOrderedList') },
    { label: '引用', icon: Quote, action: () => runCommand('formatBlock', 'blockquote') },
    { label: '左对齐', icon: AlignLeft, action: () => runCommand('justifyLeft') },
    { label: '居中', icon: AlignCenter, action: () => runCommand('justifyCenter') },
    { label: '插入链接', icon: Link2, action: insertLink },
    { label: '清除格式', icon: Eraser, action: () => runCommand('removeFormat') },
  ]

  const pickImage = () => {
    saveSelection()
    fileInputRef.current?.click()
  }

  return (
    <div className="rich-editor-shell">
      <div className="rich-editor-toolbar" role="toolbar" aria-label="正文编辑工具栏">
        {toolbarButtons.map(({ label, icon: Icon, action }, index) => (
          <span key={label} className="toolbar-item">
            {(index === 2 || index === 4 || index === 8 || index === 11 || index === 13) && (
              <i className="toolbar-divider" />
            )}
            <button
              type="button"
              title={label}
              aria-label={label}
              onMouseDown={(event) => event.preventDefault()}
              onClick={action}
            >
              <Icon size={16} />
            </button>
          </span>
        ))}
        <span className="toolbar-item">
          <i className="toolbar-divider" />
          <button
            type="button"
            className="insert-image-button"
            title="插入图片"
            onMouseDown={(event) => event.preventDefault()}
            onClick={pickImage}
          >
            <ImagePlus size={16} />
            插入图片
          </button>
        </span>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="rich-editor-file"
        onChange={(event) => void handleImageFiles(event.target.files)}
      />
      <div
        ref={editorRef}
        className="rich-editor"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="正文"
        data-empty-text="开始写正文…"
        onInput={emitChange}
        onBlur={emitChange}
        onKeyUp={saveSelection}
        onMouseUp={saveSelection}
      />
      <div className="rich-editor-foot">
        <span>{imageError ? `图片提示：${imageError}` : '图片会插入到当前光标位置'}</span>
        <span>{wordCount} 字</span>
      </div>
    </div>
  )
}
