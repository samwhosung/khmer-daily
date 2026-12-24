// Interface text: what goes along with feedback, and the app's version. English is the Khmer
// course's interface; km is the English course's (Khmer UI). See GLOSSARY.md.
const en = {
  /** Above "iPhone, Safari 18, installed, app 1223-2fa365e" in the feedback and flag forms. */
  sentAlong: 'Sent with it, to help find the problem:',
  /** After "Khmer Daily · version … · … phrases" at the bottom of Settings. */
  app: (build: string) => `· app ${build}`,
}

const km: typeof en = {
  sentAlong: 'ព័ត៌មាននេះនឹងផ្ញើទៅជាមួយ ដើម្បីងាយរកបញ្ហា៖',
  app: (build) => `· កម្មវិធី ${build}`,
}

export default { en, km }
