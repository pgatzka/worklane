import './Notice.css'
import { useNotice } from './noticeStore.ts'

export default function Notice() {
  const text = useNotice()
  return (
    <div className="notice" role="status">
      {text && <div className="notice-text">{text}</div>}
    </div>
  )
}
