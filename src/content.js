// All copy that is likely to change lives here.
//
// PLACEHOLDERS: the lengths, formats, levels, blurbs and topics of the courses
// were written to fill the layout. Replace them with Ezillion's real details.

export const contact = {
  phone: '+91 77197 03227', // calls, and WhatsApp for the application form
  instagram: 'ezillion.academy',
  place: 'Amritsar, Punjab',
};

// One entry per course; add, remove or reorder freely, the page adjusts.
// `bg` floods the screen, `fg` is the text on it. `mesh` is the object in
// objects.glb, drawn in `object` with details in `accent`.
export const programs = [
  {
    title: 'Generative AI',
    weeks: 16, format: 'On campus', level: 'No experience needed',
    blurb: 'Make text, images, sound and working assistants with AI, and learn to tell a good result from a confident wrong one.',
    modules: ['prompting', 'image and video models', 'chatbots', 'agents', 'automation'],
    mesh: 'network', bg: '#1a3df2', fg: '#ffffff', object: '#7f9dff', accent: '#e4ecff',
  },
  {
    title: 'Vibe coding',
    weeks: 12, format: 'Hybrid', level: 'No experience needed',
    blurb: 'Coding classes for how software gets made now. Describe what you want, build it with AI, and understand it well enough to fix it.',
    modules: ['HTML and CSS', 'JavaScript', 'AI coding tools', 'debugging', 'putting it online'],
    mesh: 'bubble', bg: '#79c7ff', fg: '#06123a', object: '#1440e6', accent: '#ffffff',
  },
  {
    title: 'Game development',
    weeks: 20, format: 'Hybrid', level: 'No experience needed',
    blurb: 'Start with a square that jumps. Finish with a game your friends refuse to put down.',
    modules: ['game design', 'Unity', 'C#', '3D worlds', 'playtesting'],
    mesh: 'gamepad', bg: '#2b22a8', fg: '#ffffff', object: '#6f7dff', accent: '#4fdcff',
  },
  {
    title: 'Robotics and IoT',
    weeks: 16, format: 'On campus', level: 'No experience needed',
    blurb: 'Build machines that sense, move and report back. Wire them up, write the code, and find out why they drive into walls.',
    modules: ['Arduino', 'ESP32', 'sensors and motors', 'Python', 'connected devices'],
    mesh: 'robot', bg: '#5b95ff', fg: '#06123a', object: '#1030c4', accent: '#dff4ff',
  },
  {
    title: 'Graphic design',
    weeks: 12, format: 'On campus', level: 'No experience needed',
    blurb: 'Type, colour and layout, practised on posters, logos and feeds until people stop scrolling.',
    modules: ['Photoshop', 'Illustrator', 'typography', 'branding', 'social media design'],
    mesh: 'pencil', bg: '#35d3f2', fg: '#06123a', object: '#0f49e0', accent: '#eafaff',
  },
  {
    title: 'Video editing',
    weeks: 12, format: 'Hybrid', level: 'No experience needed',
    blurb: 'Cut for story first, then rhythm, sound and colour. Leave with a reel you can send to a client.',
    modules: ['Premiere Pro', 'After Effects', 'sound', 'colour grading', 'short-form video'],
    mesh: 'clapper', bg: '#0a2a8c', fg: '#ffffff', object: '#3f86ff', accent: '#f0f6ff',
  },
  {
    title: 'Product design',
    weeks: 16, format: 'On campus', level: 'No experience needed',
    blurb: 'Talk to users, sketch, prototype, throw it away, and do it again until it works.',
    modules: ['research', 'interaction', 'Figma', 'design systems', 'prototyping'],
    mesh: 'stack', bg: '#b4d2ff', fg: '#06123a', object: '#2460ff', accent: '#081f7a',
  },
  {
    title: 'Cybersecurity',
    weeks: 16, format: 'Hybrid', level: 'Some networking needed',
    blurb: 'Break into lab systems, write up how you did it, then close the hole.',
    modules: ['networks', 'app security', 'pentesting', 'forensics', 'cloud security'],
    mesh: 'lock', bg: '#0565c2', fg: '#ffffff', object: '#7cc8ff', accent: '#eef8ff',
  },
];

export const method = [
  { word: 'Learn', note: 'Short live lessons. Whatever is taught on Monday is used by Friday.' },
  { word: 'Build', note: 'Most of the week goes into making things, first alone, then in a team.' },
  { word: 'Ship', note: 'Your work goes live, and a mentor goes through it with you line by line.' },
  { word: 'Lead', note: 'In the last weeks you choose the project, run it, and present it.' },
];
