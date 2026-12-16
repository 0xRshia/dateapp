import { createContext, useContext, useLayoutEffect, useRef } from 'react'
import Icon from './Icon'

export const SaveError = createContext('')

export default function Dialog({ title, children, onClose, className = '' }) {
  const ref = useRef(null)
  const error = useContext(SaveError)
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog ref={ref} aria-label={title} className={className}
      onCancel={event => {
        event.preventDefault()
        event.stopPropagation()
        onClose()
      }} onClick={event => {
        if (event.target === event.currentTarget) onClose()
      }}>
      <div className="dialog-content">
        <div className="dialog-heading">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="close"/></button>
        </div>
        {error && <p role="alert" className="error">{error}</p>}
        {children}
      </div>
    </dialog>
  )
}

export function SubmitRow({ onClose, submit, onDelete }) {
  return (
    <div className="actions">
      {onDelete && <button className="icon-btn danger" type="button" aria-label="Delete" onClick={onDelete}>
        <Icon name="delete"/>
      </button>}
      <button className="btn" type="button" onClick={onClose}>Cancel</button>
      <button className="btn primary" type="submit">{submit}</button>
    </div>
  )
}
