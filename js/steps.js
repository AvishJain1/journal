// What the guided tour says. tour.js does the pointing.
export const TOUR = { key: 'nightjar', name: 'Nightjar', when: '.tabs', steps: [
  { at: '#/', title: 'Only you can read this', text: 'Everything you write is locked with your passphrase. Nobody can reset it for you, so keep it somewhere safe.' },
  { on: ['[data-do=new]'], at: '#/', title: 'Write', text: 'Starts today\'s entry. Add how you feel, photos or a #tag if you like. It saves as you go.' },
  { on: ['main'], at: '#/', title: 'Today', text: 'A question to get you started, and what you wrote on this day before.' },
  { on: ['main'], at: '#/entries', title: 'Entries', text: 'Everything you\'ve written. Search by word, mood or tag.' },
  { on: ['main'], at: '#/calendar', title: 'Calendar', text: 'The month at a glance, coloured by mood. Press a day to read it.' },
  { on: ['main'], at: '#/year', title: 'Year', text: 'Your year as a night sky, with a star for each day you wrote.' },
  { on: ['[data-do=lock]'], at: '#/', title: 'Lock', text: 'Closes the journal straight away. It also locks itself if you leave it alone.' },
  { on: ['[data-do=settings]'], at: '#/', title: 'Settings', text: 'Choose how soon it locks and make a backup. This tour is in here too.' },
] };
