const API = 'http://localhost:5080/api/students'

async function loadStudents() {
  const list = document.getElementById('students')
  try {
    const response = await fetch(API)
    const students = await response.json()
    list.innerHTML = students.map(name => `<li>${name}</li>`).join('')
  } catch {
    list.innerHTML = '<li>Backend is not running</li>'
  }
}

loadStudents()
