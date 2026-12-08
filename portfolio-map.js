const stage = document.getElementById('realm-map');
const character = stage.querySelector('.map-character');
const buildingEntry = character.querySelector('.building-entry');
const landmarks = [...stage.querySelectorAll('.landmark')];
const preview = document.getElementById('landmark-preview');
const progress = document.getElementById('map-progress');
const enter = document.getElementById('map-enter');
const guide = document.getElementById('map-instructions');
const welcome = guide.textContent;
const entrance = { x: 47, y: 62 };
const position = { ...entrance };
const visited = new Set();
const resume = document.getElementById('resume-content');
const resumeMode = document.getElementById('resume-mode');
const previewContent = document.getElementById('preview-content');
const chapters = { experience: 'Experience', skills: 'Skills', work: 'Projects', writing: 'Publications', education: 'Education', lab: 'Graph Lab' };
const chapterNav = preview.querySelector('.atlas-nav');
for (const [id, name] of Object.entries(chapters)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = name;
  button.dataset.section = id;
  button.addEventListener('click', () => {
    const landmark = landmarks.find(item => item.hash === '#' + id);
    if (!previewContent.contains(document.getElementById(id))) visit(landmark);
  });
  chapterNav.append(button);
}
let nearby;
let sectionSlot;

const directions = {
  arrowup: [0, -3], w: [0, -3],
  arrowdown: [0, 3], s: [0, 3],
  arrowleft: [-2, 0], a: [-2, 0],
  arrowright: [2, 0], d: [2, 0],
};

function label(landmark) {
  return landmark.querySelector('strong').textContent;
}

function destination(landmark) {
  const style = getComputedStyle(landmark);
  return {
    x: parseFloat(style.getPropertyValue('--x')),
    y: parseFloat(style.getPropertyValue('--y')) + parseFloat(style.getPropertyValue('--height')) + 7,
  };
}

function move(x, y) {
  position.x = Math.max(5, Math.min(95, x));
  position.y = Math.max(22, Math.min(93, y));
  character.style.setProperty('--player-x', position.x + '%');
  character.style.setProperty('--player-y', position.y + '%');
  character.dataset.edge = position.x < 25 ? 'left' : position.x > 75 ? 'right' : '';

  let closest;
  let distance = 12;
  for (const landmark of landmarks) {
    const door = destination(landmark);
    const gap = Math.hypot((door.x - position.x) * 1.5, door.y - position.y);
    if (gap < distance) {
      closest = landmark;
      distance = gap;
    }
  }
  if (nearby !== closest) {
    nearby?.classList.remove('is-nearby');
    closest?.classList.add('is-nearby');
    nearby = closest;
    buildingEntry.hidden = !nearby;
    if (nearby) buildingEntry.textContent = 'Enter ' + label(nearby);
  }
  updateProgress();
}

function updateProgress() {
  const count = visited.size + ' of ' + landmarks.length + ' visited';
  progress.textContent = count;
  enter.disabled = !nearby;
  guide.textContent = nearby ? label(nearby) + ' is within reach. Press Enter to explore.' : welcome;
  if (!visited.size && position.x === entrance.x && position.y === entrance.y) guide.textContent = welcome;
}

document.querySelector('.map-pad').addEventListener('click', (event) => {
  const direction = directions[event.target.closest('button')?.dataset.direction];
  if (!direction) return;
  if (event.detail) stage.focus({ preventScroll: true });
  move(position.x + direction[0], position.y + direction[1]);
});
for (const button of [enter, buildingEntry]) {
  button.addEventListener('click', () => { if (nearby) visit(nearby); });
}

function visit(landmark) {
  const section = landmark.hash.slice(1);
  const door = destination(landmark);
  visited.add(landmark);
  landmark.classList.add('is-visited');
  move(door.x, door.y);

  openSection(section, label(landmark), landmark);
}

function openSection(id, title, landmark) {
  const section = document.getElementById(id);
  if (sectionSlot) sectionSlot.replaceWith(previewContent.firstElementChild);
  sectionSlot = document.createComment('Portfolio section');
  section.before(sectionSlot);
  previewContent.append(section);
  previewContent.scrollTop = 0;
  document.getElementById('preview-title').textContent = landmark ? chapters[id] : title;
  preview.classList.toggle('has-landmark', Boolean(landmark));
  if (landmark) {
    for (const button of chapterNav.children) {
      button.setAttribute('aria-current', String(button.dataset.section === id));
    }
  }
  if (!preview.open) preview.showModal();
}

preview.addEventListener('close', () => {
  sectionSlot.replaceWith(previewContent.firstElementChild);
  sectionSlot = null;
});

for (const landmark of landmarks) {
  landmark.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    visit(landmark);
  });
}

stage.addEventListener('click', (event) => {
  if (event.target.closest('a, button')) return;
  const rect = stage.getBoundingClientRect();
  stage.focus({ preventScroll: true });
  move((event.clientX - rect.left) / rect.width * 100, (event.clientY - rect.top) / rect.height * 100);
});

document.addEventListener('keydown', (event) => {
  if (preview.open || !resume.hidden || event.defaultPrevented ||
      event.ctrlKey || event.metaKey || event.altKey ||
      event.target.isContentEditable || event.target.closest?.('input, textarea, select')) return;
  const direction = directions[event.key.toLowerCase()];
  if (direction) {
    event.preventDefault();
    stage.focus({ preventScroll: true });
    move(position.x + direction[0], position.y + direction[1]);
  } else if (event.key === 'Enter' && nearby &&
      (event.target === stage || event.target === document.body)) {
    event.preventDefault();
    visit(nearby);
  }
});

for (const [link, title] of [[character.querySelector('.robot-about'), 'About Sushma'], [document.getElementById('contact-link'), 'Contact']]) {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    openSection(link.hash.slice(1), title);
  });
}

resumeMode.addEventListener('click', () => {
  resume.hidden = !resume.hidden;
  document.getElementById('map').hidden = !resume.hidden;
  resumeMode.setAttribute('aria-pressed', String(!resume.hidden));
  resumeMode.textContent = resume.hidden ? 'Résumé' : 'Back to campus';
});

document.querySelector('.realm-brand').addEventListener('click', (event) => {
  event.preventDefault();
  if (!resume.hidden) resumeMode.click();
});

// Open related sections inside the same overlay when following evidence links.
previewContent.addEventListener('click', (event) => {
  const href = event.target.closest('a')?.getAttribute('href');
  if (!href?.startsWith('#')) return;
  const target = document.getElementById(href.slice(1));
  if (!target || previewContent.contains(target)) return;
  const section = target.closest('section, #about, #contact');
  const landmark = landmarks.find((item) => item.hash === '#' + section?.id);
  if (!landmark) return;
  event.preventDefault();
  preview.addEventListener('close', () => {
    visit(landmark);
    if (target !== section) target.scrollIntoView({ block: 'nearest' });
  }, { once: true });
  preview.close();
});

document.getElementById('map-reset').addEventListener('click', () => {
  visited.clear();
  for (const landmark of landmarks) landmark.classList.remove('is-visited');
  move(entrance.x, entrance.y);
  updateProgress();
});

stage.tabIndex = 0;
stage.setAttribute('role', 'region');
stage.setAttribute('aria-label', 'Interactive portfolio map');
stage.setAttribute('aria-description', welcome);
document.querySelector('.map-tools').hidden = false;
move(entrance.x, entrance.y);
