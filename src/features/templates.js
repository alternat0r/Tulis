const today = () => new Date().toLocaleDateString(undefined, { dateStyle: 'long' })

export const TEMPLATES = [
  { name: 'Blank', title: 'Untitled document', html: () => '<p></p>' },
  { name: 'Letter', title: 'Letter', html: () => `<p style="text-align: right">Your name<br>Your address</p><p>${today()}</p><p>Recipient name<br>Recipient address</p><p>Dear …,</p><p></p><p>Yours sincerely,</p><p><br>Your name</p>` },
  { name: 'Report', title: 'Report', html: () => `<h1>Report title</h1><p>Author · ${today()}</p><h2>Summary</h2><p></p><h2>Background</h2><p></p><h2>Findings</h2><p></p><h2>Recommendations</h2><p></p>` },
  { name: 'Meeting notes', title: 'Meeting notes', html: () => `<h1>Meeting notes</h1><p><strong>Date:</strong> ${today()}</p><p><strong>Attendees:</strong> </p><h2>Agenda</h2><ol><li><p></p></li></ol><h2>Action items</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p></p></li></ul>` },
  { name: 'Résumé', title: 'Résumé', html: () => '<h1 style="text-align: center">Your Name</h1><p style="text-align: center">email · phone · city</p><h2>Profile</h2><p></p><h2>Experience</h2><h3>Role, Company</h3><p><em>Start – End</em></p><ul><li><p></p></li></ul><h2>Education</h2><p></p><h2>Skills</h2><ul><li><p></p></li></ul>' },
]
