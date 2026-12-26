// Talks to the backend and fills the page. Movement is in motion.js.

const API = 'http://localhost:5080/api/students'
const DEPARTMENTS = ['Engineering', 'Design', 'Science', 'Commerce']

const $ = id => document.getElementById(id)

let students = []
let department = null           // the department you picked, or null for all
let current = null              // the student in the details window
const cardOf = new Map()        // student id -> its <li> on the page

// ---------- Backend ----------

async function load() {
  $('retry').hidden = true
  try {
    const response = await fetch(API)
    if (!response.ok) throw new Error(response.status)
    students = await response.json()
  } catch {
    $('hero-note').textContent = 'The backend is not running. Open a terminal in the backend folder and run: dotnet run'
    $('retry').hidden = false
    return
  }
  render()
}

// ---------- Cards ----------

function el(tag, className, text) {
  const node = document.createElement(tag)
  node.className = className
  if (text !== undefined) node.textContent = text   // textContent is safe: a name can never become HTML
  return node
}

function makeCard(student, tag = 'button') {
  const card = el(tag, 'card')
  card.dataset.department = student.department
  card.append(
    el('span', 'card-letter', [...student.name][0].toUpperCase()),
    el('span', 'card-department', student.department),
    el('span', 'card-roll', String(student.id).padStart(3, '0')),
    el('span', 'card-name', student.name),
    el('span', 'card-course', student.course),
    el('span', 'card-city', student.city)
  )
  card.firstElementChild.setAttribute('aria-hidden', 'true')
  return card
}

function render(newId) {
  // Remove cards of students who are gone
  for (const [id, li] of cardOf) {
    if (!students.some(s => s.id === id)) {
      li.remove()
      cardOf.delete(id)
    }
  }

  // Make cards for students who are new
  for (const student of students) {
    if (cardOf.has(student.id)) continue
    const li = document.createElement('li')
    const card = makeCard(student)
    card.type = 'button'
    if (student.id === newId) card.classList.add('is-new')
    card.addEventListener('click', () => showDetails(student))
    li.append(card)
    $('cards').append(li)
    cardOf.set(student.id, li)
  }

  // Show only the ones that match the search and the department
  const words = $('search').value.trim().toLowerCase()
  const visible = students.filter(s =>
    (!department || s.department === department) &&
    `${s.name} ${s.course} ${s.city}`.toLowerCase().includes(words))

  for (const [id, li] of cardOf) li.hidden = !visible.some(s => s.id === id)
  Motion.setCards(visible.map(s => cardOf.get(s.id)))

  $('hero-note').textContent = students.length === 1
    ? '1 student'
    : `${students.length} students. Scroll to see them all.`

  $('empty').hidden = visible.length > 0
  $('empty').textContent = students.length === 0
    ? 'No students yet. Add the first one.'
    : 'No student matches. Try another word or department.'
}

// ---------- Search and departments ----------

$('search').addEventListener('input', () => render())

for (const name of DEPARTMENTS) {
  const button = el('button', 'department-button', name)
  button.type = 'button'
  button.dataset.department = name
  button.setAttribute('aria-pressed', 'false')
  button.addEventListener('click', () => {
    department = department === name ? null : name        // click again to show everyone
    for (const other of $('departments').children) {
      other.setAttribute('aria-pressed', String(other.dataset.department === department))
    }
    render()
  })
  $('departments').append(button)
}

// ---------- Details window ----------

function showDetails(student) {
  current = student
  $('details').dataset.department = student.department
  $('d-portrait').replaceChildren(makeCard(student, 'div'))
  $('d-name').textContent = student.name
  $('d-roll').textContent = student.id
  $('d-course').textContent = student.course
  $('d-city').textContent = student.city
  $('d-department').textContent = student.department
  $('d-remove').textContent = 'Remove student'
  $('d-remove').dataset.sure = ''
  $('details').showModal()
  $('d-close').focus()
}

$('d-close').addEventListener('click', () => $('details').close())

$('d-remove').addEventListener('click', async () => {
  const button = $('d-remove')
  if (!button.dataset.sure) {                    // first click only asks
    button.dataset.sure = 'yes'
    button.textContent = `Yes, remove ${current.name}`
    return
  }

  const student = current
  try {
    const response = await fetch(`${API}/${student.id}`, { method: 'DELETE' })
    if (!response.ok && response.status !== 404) throw new Error(response.status)
  } catch {
    say('Not removed. Check that the backend is running.')
    return
  }
  $('details').close()
  cardOf.get(student.id).firstElementChild.classList.add('is-leaving')
  setTimeout(() => {
    students = students.filter(s => s.id !== student.id)
    render()
  }, Motion.calm ? 0 : 400)
  say(`${student.name} removed`)
})

// ---------- Add student window ----------

function addChoice(place, field, value, text, checked) {
  const label = el('label', '')
  const radio = document.createElement('input')
  radio.type = 'radio'
  radio.name = field
  radio.value = value
  radio.defaultChecked = checked
  label.append(radio, text)
  $(place).append(label)
  return label
}

DEPARTMENTS.forEach((name, i) => {
  addChoice('f-departments', 'department', name, name, i === 0).dataset.department = name
})

const formValues = () => Object.fromEntries(new FormData($('form')))

function drawPreview() {
  const values = formValues()
  $('form-sheet').dataset.department = values.department
  $('f-preview').replaceChildren(makeCard({
    id: Math.max(0, ...students.map(s => s.id)) + 1,
    name: values.name || 'Name',
    course: values.course || 'Course',
    city: values.city || 'City',
    department: values.department
  }, 'div'))
}

$('add').addEventListener('click', () => {
  $('form').reset()
  $('f-problem').textContent = ''
  drawPreview()
  $('form-sheet').showModal()
})

$('form').addEventListener('input', drawPreview)
$('f-cancel').addEventListener('click', () => $('form-sheet').close())

$('form').addEventListener('submit', async event => {
  event.preventDefault()
  const button = event.submitter
  if (button) button.disabled = true
  try {
    const response = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formValues())
    })
    if (!response.ok) {
      $('f-problem').textContent = await response.json()
      return
    }
    const student = await response.json()
    $('form-sheet').close()

    // Show everyone again, so the new card is never hidden by a search
    department = null
    $('search').value = ''
    for (const other of $('departments').children) other.setAttribute('aria-pressed', 'false')
    students.push(student)
    render(student.id)
    cardOf.get(student.id).scrollIntoView({ block: 'center', behavior: Motion.calm ? 'auto' : 'smooth' })
    say(`${student.name} added`)
  } catch {
    $('f-problem').textContent = 'Not added. Check that the backend is running, then try again.'
  } finally {
    if (button) button.disabled = false
  }
})

// Click outside a window to close it
for (const sheet of document.querySelectorAll('.sheet')) {
  sheet.addEventListener('click', event => { if (event.target === sheet) sheet.close() })
}

// ---------- Dark and light ----------

$('theme').addEventListener('click', event => {
  const root = document.documentElement
  const change = () => {
    root.dataset.theme = root.dataset.theme === 'night' ? 'day' : 'night'
    localStorage.setItem('theme', root.dataset.theme)
  }
  if (!document.startViewTransition || Motion.calm) return change()

  const box = event.currentTarget.getBoundingClientRect()
  const at = `${box.left + box.width / 2}px ${box.top + box.height / 2}px`
  document.startViewTransition(change).ready.then(() => {
    root.animate(
      { clipPath: [`circle(0 at ${at})`, `circle(150% at ${at})`] },
      { duration: 650, easing: 'ease-in-out', pseudoElement: '::view-transition-new(root)' })
  })
})

// ---------- Small message ----------

let toastTimer
function say(text) {
  $('toast').textContent = text
  $('toast').classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2600)
}

$('retry').addEventListener('click', load)
load()
