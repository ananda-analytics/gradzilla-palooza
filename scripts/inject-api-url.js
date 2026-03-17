/**
 * Replaces {{GRADZILLA_API_URL}} in all HTML files with the value of
 * process.env.GRADZILLA_API_URL (e.g. https://your-app.onrender.com).
 * Run during Netlify build so the frontend knows the backend URL.
 * If unset, replaces with '' so the gate uses relative /api/register (same origin).
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const apiUrl = process.env.GRADZILLA_API_URL || '';
const placeholder = '{{GRADZILLA_API_URL}}';

const htmlFiles = [
  'index.html',
  'birthday-party.html',
  'gradweek-boston.html',
  'ny-grad-party.html',
  'ja-grad-party.html',
  'inauguration.html',
  'logistics.html',
  'people.html',
  'profile.html',
  'grad-trip.html',
  'grad-trip-zanzibar.html',
  'grad-photoshoot.html',
  'birthday-photoshoot.html',
  'birthday-party-coordination.html',
  'ny-grad-party-plan.html',
  'trip-coordination.html',
  'website.html',
  'push-notifications.html',
  'neu-requirements.html',
];

htmlFiles.forEach((file) => {
  const filePath = path.join(root, file);
  if (!fs.existsSync(filePath)) return;
  let content = fs.readFileSync(filePath, 'utf8');
  if (content.includes(placeholder)) {
    content = content.split(placeholder).join(apiUrl);
    fs.writeFileSync(filePath, content);
    console.log('Injected GRADZILLA_API_URL into', file);
  }
});
