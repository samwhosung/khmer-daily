// Interface text: the two sentences about the phrases that read the same wherever they stand. How far they can be
// trusted (About, Emergency, /help), and what becomes of a correction (under every field that takes one).
const en = {
  aiWrote: 'AI wrote the phrases. No Khmer speaker has read them all yet, so some are wrong or sound odd.',
  /** A Khmer speaker's words end up in the text files, which are free for everyone (CC BY-SA). */
  reuse: 'What you correct may go into our free phrases, which anyone may use.',
}

const km: typeof en = {
  // English Daily's: there the Khmer is as much in doubt as the English.
  aiWrote: 'AI ជាអ្នកសរសេរឃ្លាអង់គ្លេស និងអក្សរខ្មែរក្នុងកម្មវិធីនេះ។ មិនទាន់មានអ្នកនិយាយខ្មែរណាអានអស់ទេ ដូច្នេះមានកន្លែងខ្លះខុស ឬស្តាប់ទៅចម្លែក។',
  reuse: 'អ្វីដែលអ្នកកែ អាចចូលទៅក្នុងឃ្លាឥតគិតថ្លៃរបស់យើង ដែលអ្នកណាក៏យកទៅប្រើបាន។',
}

export default { en, km }
