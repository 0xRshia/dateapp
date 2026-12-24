import Icon from './Icon'
import { placeTypes } from './catalog'

export default function PlaceFilters({ query, setQuery, type, setType, personal = false }) {
  return (
    <div className="discover">
      <label>Search places
        <span className="search-field"><Icon name="search"/>
          <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Name or notes"/>
        </span>
      </label>
      <label>Type
        <select className="filter" aria-label={personal ? 'Filter by type' : undefined}
          value={type} onChange={event => setType(event.target.value)}>
          <option value="">{personal ? 'All places' : 'All types'}</option>
          {personal ? <>
            <option value="Restaurant">Restaurants</option>
            <option value="Café">Cafés</option>
          </> : placeTypes.map(value => <option key={value}>{value}</option>)}
        </select>
      </label>
    </div>
  )
}
