import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { dayLength, hourHeight, pixelsPerMinute, selection, slot, time } from './schedule'
import Icon from './Icon'

const ticks = Array.from({ length: 25 }, (_, hour) => hour * 60)
const position = ({ start, end }) => ({
  top: start * pixelsPerMinute,
  height: (end - start) * pixelsPerMinute,
})

function useTimeSelection(grid, scroller, onSelect) {
  const [range, setRange] = useState(null)
  const drag = useRef()
  const at = y => slot(y - grid.current.getBoundingClientRect().top)

  useEffect(() => {
    const element = grid.current
    // Keep ordinary swipes native. A long press claims only the current gesture.
    function preventScroll(event) {
      if (drag.current?.active && event.cancelable) event.preventDefault()
    }
    element.addEventListener('touchmove', preventScroll, { passive: false })
    return () => {
      element.removeEventListener('touchmove', preventScroll)
      clearTimeout(drag.current?.timer)
      cancelAnimationFrame(drag.current?.frame)
    }
  }, [grid])

  function activate() {
    const state = drag.current
    state.active = true
    setRange(selection(state.anchor, state.anchor))
  }

  function start(event) {
    if (!event.isPrimary || event.button !== 0) return
    const { pointerId, clientY, clientX, pointerType } = event
    grid.current.setPointerCapture(pointerId)
    const block = event.target.closest('button')
    drag.current = { pointerId, clientX, clientY, anchor: at(clientY), block }
    if (pointerType === 'touch') drag.current.timer = setTimeout(activate, 300)
    else if (block) drag.current.active = true
    else activate()
  }

  function scrollAtEdge() {
    const state = drag.current
    const box = scroller.current.getBoundingClientRect()
    const delta = state.y < box.top + 32 ? -7 : state.y > box.bottom - 32 ? 7 : 0
    if (!delta) return
    const before = scroller.current.scrollTop
    scroller.current.scrollTop += delta
    if (scroller.current.scrollTop === before) return
    setRange(selection(state.anchor, at(state.y)))
    state.frame = requestAnimationFrame(scrollAtEdge)
  }

  function move(event) {
    const state = drag.current
    if (state?.pointerId !== event.pointerId) return
    if (!state.active) {
      if (Math.hypot(event.clientY - state.clientY, event.clientX - state.clientX) > 8) finish(event, true)
      return
    }
    if (state.block && Math.abs(event.clientY - state.clientY) < 8) return
    state.block = null
    state.y = event.clientY
    setRange(selection(state.anchor, at(state.y)))
    cancelAnimationFrame(state.frame)
    state.frame = requestAnimationFrame(scrollAtEdge)
  }

  function finish(event, cancel) {
    const state = drag.current
    if (state?.pointerId !== event.pointerId) return
    clearTimeout(state.timer)
    cancelAnimationFrame(state.frame)
    drag.current = null
    setRange(null)
    if (cancel) return
    // Pointer capture sends the click to the grid. A tap still edits the underlying plan.
    if (state.block) state.block.click()
    else onSelect(selection(state.anchor, state.active ? at(event.clientY) : state.anchor))
  }

  return {
    range,
    handlers: {
      onPointerDown: start,
      onPointerMove: move,
      onPointerUp: event => finish(event, false),
      // The tap was handled on pointerup. Its synthetic click can hit the newly opened form.
      onTouchEnd: event => event.preventDefault(),
      onLostPointerCapture: event => finish(event, true),
      onPointerCancel: event => finish(event, true),
      onContextMenu: event => event.preventDefault(),
    },
  }
}

export default function Timeline({ blocks, focusTime, onSelect, onEdit }) {
  const scroller = useRef()
  const grid = useRef()
  const { range, handlers } = useTimeSelection(grid, scroller, onSelect)
  const columns = Math.max(1, ...blocks.map(item => item.columns))

  useLayoutEffect(() => {
    scroller.current.scrollTop = Math.max(0, focusTime.minute - 60) * pixelsPerMinute
  }, [focusTime])

  return (
    <section className="calendar panel" aria-label="Day schedule">
      <div className="calendar-help">
        <span className="mouse-help">Drag on the schedule to add a plan.</span>
        <span className="touch-help">Tap to add, or hold and drag to select a time.</span>
      </div>
      <div className="calendar-scroll" ref={scroller} tabIndex={0} aria-label="24-hour timeline">
        <div className="timeline" style={{ '--hour': hourHeight + 'px', minWidth: columns * 96 + 94 }}>
          <div className="hours">
            {ticks.map(minute => <span key={minute} style={{ top: minute * pixelsPerMinute }}>{time(minute)}</span>)}
          </div>
          <div ref={grid} className="grid" {...handlers} style={{ height: dayLength * pixelsPerMinute }}>
            {blocks.map(({ plan, column, columns }, index) => (
              <button key={plan.id} className={`block tint-${index % 5} ${plan.done ? 'done' : ''}`}
                style={{ ...position(plan), left: column * 100 / columns + '%', width: `calc(${100 / columns}% - 4px)` }}
                onClick={() => onEdit(plan)} aria-label={plan.name + ', ' + time(plan.start) + ' to ' + time(plan.end)}>
                <strong>{plan.done && <Icon name="check" size={15}/>} {plan.name}</strong>
                <span>{time(plan.start)} – {time(plan.end)}</span>
                {plan.description && <span>{plan.description}</span>}
              </button>
            ))}
            {range && <div className="selection" style={position(range)}>{time(range.start)} – {time(range.end)}</div>}
          </div>
        </div>
      </div>
    </section>
  )
}
