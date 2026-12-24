export function parseIdeas(source) {
  let category
  const ideas = []
  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    const match = line.match(/^(\d+)\. (.+)$/)
    if (!match) {
      category = line
      continue
    }
    const [, number, text] = match
    if (!category || Number(number) !== ideas.length + 1) {
      throw new Error('Unexpected date idea number or category at ' + number)
    }
    const tags = Array.from(text.matchAll(/\[([^\]]+)\]/g), item => item[1])
    const [name, ...notes] = text.split(' [')[0].replace(/\.$/, '').split('. ')
    ideas.push({
      id: 'seed-' + number,
      name,
      category,
      description: notes.length ? notes.join('. ') + '.' : '',
      tags,
    })
  }
  return ideas
}

export function searchable(value) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

export function eligibleIdeas(ideas, category) {
  return category ? ideas.filter(idea => idea.category === category) : ideas
}

export function pick(items) {
  return items[Math.floor(Math.random() * items.length)]
}

// Artwork is chosen after the draw so a category's size never affects an idea's odds.
const artwork = [
  ['camera', /photo|camera|selfie|documentary|time-lapse|shoot|make a .*movie/i],
  ['planet', /star|planet|observatory|science|magic|dream/i],
  ['cafe', /caf[ée]|coffee|\btea\b|chocolate|bakery|bake|dessert|cookie|cupcake|ice.cream/i],
  ['cocktail', /cocktail|mocktail|party|dance|disco|karaoke|music|song|playlist/i],
  ['pizza', /food|pizza|cook|meal|taste|dish|lunch|dinner|grocery|barbecue|soup|picnic|snack|market/i],
  ['game', /game|arcade|simulator|puzzle|trivia|scavenger|hunt|bingo|contest|challenge|competition/i],
  ['popcorn', /film|movie|cinema|show|theater|comedy|watch|performance|concert|improv/i],
  ['skate', /skat|race|racing|sport|bike|bowling|golf|ball|tournament|scooter|twister/i],
  ['mountains', /hike|trip|city|travel|walk|park|nature|trail|neighborhood|adventure|sunset|explore|route/i],
  ['flower', /garden|flower|plant|terrarium|perfume|spa|gifts?|massage|volunteer/i],
  ['palette', /draw|make|paint|build|creat|design|art|craft|decorat|clay|museum|color/i],
  ['letter', /letter|note|love|poem|poetry|story|read|book|write|card|question|exchange|relationship/i],
]

export function illustrationFor(idea) {
  const match = artwork.find(([, words]) => words.test(idea.name))
  return match?.[0]
}

export function instagramUrl(value) {
  const input = value.trim()
  if (!input) return ''
  try {
    const url = new URL(input.includes('://') ? input : 'https://' + input)
    if (!['https:', 'http:'].includes(url.protocol) ||
        !['instagram.com', 'www.instagram.com', 'm.instagram.com'].includes(url.hostname) ||
        url.username || url.password || url.port || url.pathname === '/') return null
    url.protocol = 'https:'
    return url.href
  } catch {
    return null
  }
}
