const express = require('express');
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;

const events = [
  {
    id: 1,
    title: 'サロニア限定 体験会',
    description: '少人数のオンライン相談会です。',
    capacity: 1,
  },
];

const registrations = [];

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function sanitizeMessage(message) {
  return message
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/javascript:/gi, '');
}

function getEventById(eventId) {
  return events.find((event) => event.id === Number(eventId));
}

function getRegistrationCount(eventId) {
  return registrations.filter((registration) => registration.eventId === Number(eventId)).length;
}

function withCounts() {
  return events.map((event) => ({
    ...event,
    registrationCount: getRegistrationCount(event.id),
  }));
}

function buildStatusMessage(type) {
  if (type === 'success') {
    return { kind: 'success', text: '申込を受け付けました。' };
  }

  if (type === 'full') {
    return { kind: 'error', text: 'このイベントは満席です。' };
  }

  if (type === 'missing') {
    return { kind: 'error', text: '名前とメッセージを入力してください。' };
  }

  return null;
}

async function handleRegistration(req, res) {
  const event = getEventById(req.params.eventId);

  if (!event) {
    return res.status(404).send('Event not found');
  }

  const name = String(req.body.name || '').trim();
  const message = String(req.body.message || '').trim();

  if (!name || !message) {
    if (req.path.startsWith('/api/')) {
      return res.status(400).json({ ok: false, error: 'missing_fields' });
    }

    return res.redirect('/?status=missing');
  }

  const currentCount = getRegistrationCount(event.id);

  if (currentCount >= event.capacity) {
    if (req.path.startsWith('/api/')) {
      return res.status(409).json({ ok: false, error: 'full' });
    }

    return res.redirect('/?status=full');
  }

  await new Promise((resolve) => setTimeout(resolve, 150));

  registrations.push({
    id: registrations.length + 1,
    eventId: event.id,
    name,
    message: sanitizeMessage(message),
    createdAt: new Date(),
  });

  if (req.path.startsWith('/api/')) {
    return res.json({ ok: true, registrationCount: getRegistrationCount(event.id) });
  }

  return res.redirect('/?status=success');
}

app.get('/', (req, res) => {
  res.render('index', {
    events: withCounts(),
    status: buildStatusMessage(req.query.status),
  });
});

app.post('/events/:eventId/register', handleRegistration);
app.post('/api/events/:eventId/register', handleRegistration);

app.get('/admin', (req, res) => {
  const eventMap = new Map(events.map((event) => [event.id, event]));
  const rows = registrations
    .slice()
    .reverse()
    .map((registration) => ({
      ...registration,
      eventTitle: eventMap.get(registration.eventId)?.title || '不明なイベント',
    }));

  res.render('admin', {
    rows,
    events: withCounts(),
  });
});

app.post('/admin/reset', (req, res) => {
  registrations.length = 0;
  res.redirect('/admin');
});

app.listen(port, () => {
  console.log(`Mini Salonia app listening on http://localhost:${port}`);
});