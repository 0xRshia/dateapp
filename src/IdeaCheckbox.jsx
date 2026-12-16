export default function IdeaCheckbox({ idea, save }) {
  return (
    <label className="idea-check">
      <input type="checkbox" checked={idea.done} aria-label={'Complete idea — ' + idea.name}
        onChange={event => save({ type: 'completeIdea', id: idea.id, done: event.target.checked })}/>
    </label>
  )
}
