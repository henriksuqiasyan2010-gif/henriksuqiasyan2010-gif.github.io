// 13 навыков для раздела Skills. where — где навык применялся; все факты
// взяты из portfolio-brief.md. at — место звезды внутри созвездия, label —
// с какой стороны от звезды стоит подпись.
export const CONSTELLATIONS = [
  {
    id: 'hand',
    project: { name: 'SLT', href: '#slt' },
    skills: [
      {
        name: 'Python',
        at: 8,
        label: 'left',
        where: 'SLT runs on Python. I also study Python and AI at school through FAST’s Generation AI program.',
      },
      {
        name: 'Machine Learning',
        at: 16,
        label: 'top',
        where: 'SLT recognizes 250 American Sign Language signs, with about 65% top-1 accuracy on people the model had not seen.',
      },
      { name: 'PyTorch', at: 4, label: 'top', where: 'The SLT model that tells 250 signs apart is built with PyTorch.' },
      { name: 'MediaPipe', at: 0, label: 'bottom', where: 'In SLT, MediaPipe turns the webcam picture into points.' },
    ],
  },
  {
    id: 'door',
    project: { name: 'Inview', href: '#inview' },
    skills: [
      { name: 'Next.js', at: 0, label: 'top', where: 'Inview, my web platform for teens, is built with Next.js.' },
      { name: 'TypeScript', at: 3, label: 'bottom', where: 'Inview is written in TypeScript.' },
      { name: 'Claude Code', at: 6, label: 'bottom', where: 'I used Claude Code to build the Inview MVP.' },
    ],
  },
  {
    id: 'fir',
    project: { name: 'Green Rebirth', href: '#green-rebirth' },
    skills: [
      {
        name: 'Team Leadership',
        at: 0,
        label: 'top',
        where: 'I gathered and led the volunteers of Green Rebirth. I also led the team of five behind SLT.',
      },
      {
        name: 'Volunteer Management',
        at: 5,
        label: 'bottom',
        narrow: true, // подпись в две строки, чтобы не задевать ствол ели
        where: 'In Green Rebirth I led volunteers from the first negotiations to the planting. They received certificates and name plates on the trees.',
      },
      {
        name: 'Communication',
        at: 10,
        label: 'bottom',
        where: 'Green Rebirth began with negotiations, and we collected waste paper in schools to pay for the saplings.',
      },
    ],
  },
];

export const SMALL_STARS = [
  {
    name: 'Videography',
    where: 'I was a videographer at several conferences at the American University of Armenia (AUA).',
    project: { name: 'Volunteering', href: '#volunteering' },
  },
  {
    name: 'Data Analysis',
    where: 'SLT reaches about 65% top-1 on people the model had not seen.',
    project: { name: 'SLT', href: '#slt' },
  },
  {
    name: 'Startup Development',
    where: 'At the 301 AD startup program I founded Inview and took 3rd place out of 11.',
    project: { name: 'Inview', href: '#inview' },
  },
];
