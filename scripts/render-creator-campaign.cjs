const { spawn } = require('node:child_process');
const { copyFileSync, mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { once } = require('node:events');
const { join } = require('node:path');
const { pipeline } = require('node:stream/promises');
const { parseArgs } = require('node:util');
const campaign = require('../src/creator-campaign.json');
const format = require('../src/creator-video-format.json');

const output = 'outputs/creator-campaign';
const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg';
const python = process.env.CREATOR_PYTHON_PATH || 'python';
const models = process.env.CREATOR_TTS_MODELS || `${output}/models`;
const fps = 24;
const cuts = [0, 3.5, 7.5, 11.5, format.seconds];

const stories = {
  'acte-auto-expirate': {
    icon: 'car', category: 'ÎNAINTE DE DRUM',
    scenes: [
      ['Ai cheile.', 'Dar actele?', 'Actele mașinii', 'De verificat', 'O plecare obișnuită. Un termen ușor de uitat.'],
      ['Un act expirat.', 'O posibilă amendă.', 'Document obligatoriu', 'Expirat', 'Dacă documentul e obligatoriu, poți primi amendă când circuli cu el expirat.'],
      ['Verifică înainte', 'să pleci.', 'Expiră în 7 zile', 'Exemplu de reamintire', 'Salvează data din document și alege când să primești alerta.'],
      ['Mai ai timp', 'să reînnoiești.', 'Actele mașinii', 'Reamintire setată', 'Adaugă primul termen în Rivse.'],
    ],
  },
  'acte-pentru-calatorie': {
    icon: 'travel', category: 'ÎNAINTE DE CĂLĂTORIE',
    scenes: [
      ['Ai luat biletele.', 'Actele sunt gata?', 'Document de călătorie', 'Valabil azi', 'Data călătoriei și data expirării contează împreună.'],
      ['Valabil azi.', 'Suficient la plecare?', 'Regulile destinației', 'De verificat', 'Unele destinații cer valabilitate și după călătorie.'],
      ['Verifică regulile', 'din timp.', 'Document de călătorie', 'Exemplu de reamintire', 'Verifică cerințele destinației și salvează data de expirare.'],
      ['Lasă timp', 'pentru reînnoire.', 'Document de călătorie', 'Reamintire setată', 'Alege când să te anunțe Rivse.'],
    ],
  },
  'perioada-de-proba': {
    icon: 'play', category: 'YOUTUBE PREMIUM',
    scenes: [
      ['Ai vrut YouTube', 'fără reclame?', 'YouTube Premium', 'Perioadă de probă activă', 'Ai pornit perioada de probă.'],
      ['Când se termină', 'începe plata.', 'YouTube Premium', 'Reînnoire automată', 'Dacă îl păstrezi, plătești lunar.'],
      ['Verifică data', 'în contul YouTube.', 'Finalul perioadei de probă', 'Exemplu: 18 martie', 'Poți anula înainte să se termine.'],
      ['Decide din timp.', 'Pune o reamintire.', 'YouTube Premium', 'Reamintire pe 15 martie', 'Salvează termenul în Rivse.'],
    ],
  },
  'reinnoire-chatgpt-plus': {
    icon: 'project', category: 'CHATGPT PLUS',
    scenes: [
      ['Ai luat Plus', 'pentru un proiect?', 'ChatGPT Plus', 'Abonament lunar', 'Ai predat proiectul.'],
      ['Urmează încă', 'o plată lunară.', 'ChatGPT Plus', 'Exemplu: plată pe 18 martie', 'Verifică data următoarei facturi.'],
      ['Dacă vrei să anulezi,', 'lasă cel puțin 24 h.', 'Anulare', 'Prin platforma unde ai cumpărat', 'Anulează înainte de facturare.'],
      ['Pune o reamintire', 'cu câteva zile înainte.', 'ChatGPT Plus', 'Reamintire pe 15 martie', 'Adaugă termenul în Rivse.'],
    ],
  },
  'spotify-dupa-dezinstalare': {
    icon: 'headphones', category: 'SPOTIFY PREMIUM',
    scenes: [
      ['Ai șters Spotify?', 'Verifică abonamentul.', 'Spotify Premium', 'Aplicație dezinstalată', 'Poți fi taxat din nou.'],
      ['A venit încă', 'o plată.', 'Spotify Premium', 'Abonament încă activ', 'Dezinstalarea lasă abonamentul activ.'],
      ['Vrei să oprești', 'plățile viitoare?', 'Anulare', 'Verifică cine te facturează', 'Anulează la furnizor.'],
      ['Ai confirmarea?', 'Notează în Rivse.', 'Spotify Premium', 'Anulat în Rivse', 'Marchează abonamentul ca anulat.'],
    ],
  },
  'duolingo-abonament-anual': {
    icon: 'calendar', category: 'SUPER DUOLINGO',
    scenes: [
      ['Ai luat Super', 'pe un an?', 'Super Duolingo', 'Abonament anual', 'Au trecut luni de la ultima lecție.'],
      ['A trecut un an.', 'Vine o nouă plată.', 'Super Duolingo', 'Reînnoire automată', 'Se facturează încă un an dacă rămâne activ.'],
      ['Verifică data', 'și suma în cont.', 'Următoarea plată', 'Exemplu: 18 martie', 'Vezi din timp cât urmează să plătești.'],
      ['Ține plata anuală', 'la vedere.', 'Super Duolingo', 'Următoarea plată salvată', 'Adaugă abonamentul în Rivse.'],
    ],
  },
  'trial-pdf-plata-anuala': {
    icon: 'calendar', category: 'PERIOADĂ DE PROBĂ',
    cuts: [0, 3.2, 7.1, 10.8, format.seconds],
    openingCharge: '120 lei',
    narration: [
      'Un PDF. O sută douăzeci de lei.',
      'Salvează ultima zi în care poți anula.',
      'Pune o alertă cu trei zile înainte.',
      'Tu decizi dacă îl păstrezi. Încearcă Rivse.',
    ],
    scenes: [
      ['Un singur PDF.', 'O plată pe un an?', 'Convertor PDF', 'Exemplu de plată anuală', 'Perioada de probă s-a încheiat.'],
      ['Salvează data', 'de anulare.', 'Convertor PDF', 'Perioadă de probă', 'Adaugă termenul și suma în Rivse.', [['Anulează până la', '17 martie'], ['Prima plată', '120 lei · 18 martie']]],
      ['Pune o alertă', 'cu 3 zile înainte.', 'Convertor PDF', 'Reamintire înainte de anulare', 'Alegi cât timp vrei să ai la dispoziție.', [['Reamintește-mi cu', '3 zile înainte'], ['Data alertei', '14 martie']]],
      ['Îl păstrezi?', 'Sau anulezi?', 'Convertor PDF', 'Reamintire setată', 'Adaugă prima perioadă de probă în Rivse.'],
    ],
  },
  'cat-costa-abonamentele': {
    icon: 'headphones', category: 'ABONAMENTE',
    cuts: [0, 3.6, 7.4, 11.2, format.seconds],
    openingCharge: '420 lei',
    narration: [
      'Două abonamente. Patru sute douăzeci de lei pe an.',
      'Împreună, costă treizeci și cinci de lei pe lună.',
      'Vezi când vine plata anuală.',
      'Setează o alertă înainte de plată. În Rivse.',
    ],
    scenes: [
      ['Două abonamente.', 'Cât costă pe an?', 'Muzică și stocare', 'Exemplu de cost anual', '25 lei pe lună + 120 lei pe an.'],
      ['Le pui împreună.', 'Vezi totalul.', 'Estimare lunară', '35 lei pe lună', 'Plata anuală este împărțită la 12 pentru estimare.', [['Muzică', '25 lei / lună'], ['Stocare', '120 lei / an']]],
      ['Când vine', 'următoarea plată?', 'Stocare în cloud', 'Următoarea plată', 'Știi data și suma pe care le-ai salvat.', [['Data', '25 martie'], ['Valoarea', '120 lei']]],
      ['Alegi din timp.', 'Pui o alertă.', 'Stocare în cloud', 'Reamintire setată', 'Urmărește-ți abonamentele în Rivse.'],
    ],
  },
  'expired-car-documents': {
    icon: 'car', category: 'BEFORE YOU DRIVE',
    narration: [
      'Ready to drive? Check when your paperwork expires.',
      'An expired required document can mean a fine.',
      'Save the expiry date and set a reminder.',
      'Add your first deadline at Rivse dot com.',
    ],
    scenes: [
      ['Keys in hand.', 'Paperwork checked?', 'Car documents', 'Check expiry', 'An ordinary trip. An easy deadline to miss.'],
      ['Expired paperwork.', 'A possible fine.', 'Required document', 'Expired', 'Driving with an expired document that is required where you live can mean a fine.'],
      ['Check before', 'you drive.', 'Expires in 7 days', 'Example reminder', 'Save the expiry date and choose when you want an alert.'],
      ['Give yourself', 'time to renew.', 'Car documents', 'Reminder set', 'Add your first deadline in Rivse.'],
    ],
  },
  'travel-documents': {
    icon: 'travel', category: 'BEFORE YOU TRAVEL',
    narration: [
      'Flight booked? Check your passport.',
      'Check how long it has to stay valid.',
      'Save the expiry date in Rivse.',
      'Set an early reminder at Rivse dot com.',
    ],
    scenes: [
      ['Flight booked.', 'Documents ready?', 'Travel document', 'Valid today', 'Check your travel dates against your document expiry date.'],
      ['Valid today.', 'Valid long enough?', 'Entry requirements', 'Check your destination', 'Some destinations require your document to stay valid beyond your trip.'],
      ['Check the rules', 'before you go.', 'Travel document', 'Example reminder', 'Look up the entry rules and save your document’s expiry date.'],
      ['Leave time', 'to renew.', 'Travel document', 'Reminder set', 'Choose when Rivse reminds you.'],
    ],
  },
  'free-trial-renewal': {
    icon: 'play', category: 'YOUTUBE PREMIUM',
    narration: [
      'Tried YouTube Premium without ads?',
      'When your trial ends, billing starts.',
      'Check your trial end date in your account.',
      'Set a reminder a few days before it ends.',
    ],
    scenes: [
      ['Tried YouTube', 'without ads?', 'YouTube Premium', 'Free trial active', 'You started the free trial.'],
      ['Trial ends.', 'Billing starts.', 'YouTube Premium', 'Auto-renewal on', 'Keep it and you’ll pay monthly.'],
      ['Check the date', 'in your account.', 'Free trial ends', 'Example: March 18', 'You can cancel before it ends.'],
      ['Give yourself', 'time to decide.', 'YouTube Premium', 'Reminder on March 15', 'Save the deadline in Rivse.'],
    ],
  },
  'pdf-free-trial-surprise': {
    icon: 'calendar', category: 'FREE TRIAL',
    cuts: [0, 2.25, 6, 10, format.seconds],
    openingCharge: '€24',
    narration: [
      'Your free trial cost twenty-four euros.',
      'Save the date you need to cancel by.',
      'Set a reminder for three days before.',
      'Give yourself time to decide. Try Rivse dot com.',
    ],
    scenes: [
      ['Forgot a', 'free trial?', 'PDF converter', 'Example annual charge', 'You only needed to convert one PDF.'],
      ['Save the', 'cancel-by date.', 'PDF converter', 'Free trial', 'Add the deadline and first payment in Rivse.', [['Cancel by', '17 March'], ['First charge', '€24 on 18 March']]],
      ['Set a reminder', '3 days before.', 'PDF converter', 'Reminder before cancellation deadline', 'Choose how much notice you want.', [['Remind me', '3 days before'], ['Reminder date', '14 March']]],
      ['Keep it?', 'Or cancel?', 'PDF converter', 'Free trial reminder set', 'Set your first trial reminder in Rivse.'],
    ],
  },
  'chatgpt-plus-renewal': {
    icon: 'project', category: 'CHATGPT PLUS',
    narration: [
      'Got Chat GPT Plus for one project?',
      'Check when the next payment is due.',
      'Want to cancel? Allow at least twenty-four hours.',
      'Set a reminder a few days ahead.',
    ],
    scenes: [
      ['Got Plus for', 'one project?', 'ChatGPT Plus', 'Monthly subscription', 'You’ve already handed it in.'],
      ['Another monthly', 'payment is due.', 'ChatGPT Plus', 'Example: billing on March 18', 'Check your next billing date.'],
      ['Want to cancel?', 'Allow at least 24h.', 'Cancellation', 'Use the platform you subscribed on', 'Cancel before the next charge.'],
      ['Set a reminder', 'a few days ahead.', 'ChatGPT Plus', 'Reminder on March 15', 'Save the deadline in Rivse.'],
    ],
  },
  'spotify-after-uninstalling': {
    icon: 'headphones', category: 'SPOTIFY PREMIUM',
    narration: [
      'Deleted Spotify? Your plan might still be active.',
      'You could still be charged again.',
      'Cancel with the provider who bills you.',
      'Got confirmation? Mark it canceled in Rivse.',
    ],
    scenes: [
      ['Deleted Spotify?', 'Check your plan.', 'Spotify Premium', 'App uninstalled', 'You could still be charged.'],
      ['Another charge', 'came through.', 'Spotify Premium', 'Subscription still active', 'Uninstalling leaves your plan active.'],
      ['Want to stop', 'future charges?', 'Cancellation', 'Check who bills you', 'Cancel through your billing provider.'],
      ['Got confirmation?', 'Log it in Rivse.', 'Spotify Premium', 'Marked cancelled in Rivse', 'Update the subscription status.'],
    ],
  },
  'duolingo-annual-renewal': {
    icon: 'calendar', category: 'SUPER DUOLINGO',
    narration: [
      'Paid for Super Duolingo for a year?',
      'That plan can renew for another year.',
      'Check the date and how much it will cost.',
      'Track the next charge in Rivse.',
    ],
    scenes: [
      ['Bought Super', 'for a year?', 'Super Duolingo', 'Annual subscription', 'Your last lesson was months ago.'],
      ['A year flew by.', 'Another bill is due.', 'Super Duolingo', 'Auto-renewal on', 'An active plan renews for another year.'],
      ['Check the date', 'and the amount.', 'Next payment', 'Example: March 18', 'Find both in your billing account.'],
      ['Keep annual', 'payments in sight.', 'Super Duolingo', 'Next payment saved', 'Add the subscription in Rivse.'],
    ],
  },
};

async function prepareCanvas(page, story, logoSrc) {
  await page.evaluate(async ({ story, logoSrc, cuts, format }) => {
    const canvas = document.querySelector('canvas');
    const ctx = canvas.getContext('2d', { alpha: false });
    const cover = document.createElement('canvas');
    cover.width = format.width / 2;
    cover.height = format.height / 2;
    const logo = new Image();
    logo.src = logoSrc;
    await logo.decode();
    const symbols = {
      car: 'M3 16v-4l2-2 2-4h10l2 4 2 2v4H3Zm0 0v2m18-2v2M5 10h14m-12 3h1m8 0h1',
      travel: 'M6 3h12a1 1 0 0 1 1 1v15H7a2 2 0 0 0 0 4h12M7 3a2 2 0 0 0-2 2v16m13-2v4M9 10h6m-3-3v6',
      play: 'M3 6h18v12H3zM10 9l5 3-5 3z',
      project: 'M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6',
      headphones: 'M4 13v-2a8 8 0 0 1 16 0v2M4 13h4v6H6a2 2 0 0 1-2-2zm16 0h-4v6h2a2 2 0 0 0 2-2z',
      calendar: 'M4 5h16v15H4zM8 3v4m8-4v4M4 10h16m-11 5h2m3 0h2',
      bell: 'M6 10a6 6 0 1 1 12 0c0 4 2 5 2 6H4c0-1 2-2 2-6m4 9a2 2 0 0 0 4 0',
      check: 'm5 12 4 4 10-10',
    };
    const icons = Object.fromEntries(Object.entries(symbols).map(([name, path]) => [name, new Path2D(path)]));
    const white = '#fff8ee';
    const muted = '#d7c8bc';
    const amber = '#ffab75';
    const red = '#ff887c';
    const green = '#8ee2bb';

    function box(x, y, w, h, radius, color) {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.fillStyle = color;
      ctx.fill();
    }

    function text(value, x, y, size, color, weight = 700, maximum = 528) {
      ctx.font = `${weight} ${size}px "Segoe UI", Arial, sans-serif`;
      const actual = ctx.measureText(value).width;
      if (actual > maximum) ctx.font = `${weight} ${Math.floor(size * maximum / actual)}px "Segoe UI", Arial, sans-serif`;
      ctx.fillStyle = color;
      ctx.fillText(value, x, y);
    }

    function paragraph(value, x, y, width) {
      const words = value.split(' ');
      const rows = [''];
      ctx.font = '500 29px "Segoe UI", Arial, sans-serif';
      for (const word of words) {
        const row = rows.length - 1;
        const next = rows[row] ? rows[row] + ' ' + word : word;
        if (ctx.measureText(next).width > width) rows.push(word);
        else rows[row] = next;
      }
      rows.forEach((row, i) => text(row, x, y + i * 39, 29, muted, 500, width));
    }

    function icon(name, x, y, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(2.15, 2.15);
      ctx.lineWidth = 1.65;
      ctx.strokeStyle = color;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke(icons[name]);
      ctx.restore();
    }

    function draw(time) {
      const phase = Math.max(0, cuts.findLastIndex(cut => time >= cut));
      const [headline, punchline, cardTitle, status, detail, fields] = story.scenes[phase];
      const accent = phase === 1 ? red : phase === 3 ? green : amber;
      const start = cuts[phase];
      const motion = Math.max(0, 1 - (time - start) * 5);
      const cardY = 510 + motion ** 3 * 20;

      ctx.fillStyle = '#141012';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const glow = ctx.createRadialGradient(530, 660, 0, 530, 660, 540);
      glow.addColorStop(0, phase === 1 ? '#521e27' : '#41271e');
      glow.addColorStop(1, '#141012');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (phase === 0 && story.openingCharge) {
        text(headline, 62, 265, 85, white, 850);
        text(punchline, 62, 360, 85, amber, 850);
        const receiptY = 451 + motion ** 3 * 12;
        box(75, receiptY + 13, 533, 336, 31, '#0f0b0d');
        box(64, receiptY, 533, 336, 31, '#fff3e8');
        text(status.toUpperCase(), 96, receiptY + 65, 24, '#73352b', 800, 465);
        text(story.openingCharge, 87, receiptY + 227, 151, '#8e241e', 900, 465);
        text(cardTitle, 96, receiptY + 285, 34, '#35232a', 750, 465);
        paragraph(detail, 66, 858, 524);
        ctx.drawImage(logo, 66, 939, 41, 41);
        text('Rivse', 120, 970, 30, white, 800);
        return;
      }

      ctx.drawImage(logo, 66, 122, 48, 48);
      text('Rivse', 129, 158, 36, white, 800);
      text(story.category, 66, 251, 23, accent, 800);
      text(headline, 62, 341, 69, white, 800);
      text(punchline, 62, 428, 69, accent, 800);

      const cardHeight = fields ? 291 : 193;
      box(75, cardY + 13, 543, cardHeight, 33, '#0f0b0d');
      box(64, cardY, 543, cardHeight, 33, '#2b2226');
      box(88, cardY + 31, 82, 82, 23, '#160f15');
      icon(phase === 3 ? 'check' : phase === 2 ? 'bell' : story.icon, 103, cardY + 45, accent);
      text(cardTitle, 190, cardY + 83, 33, white, 700, 378);
      box(88, cardY + 133, 494, 39, 11, '#1b1418');
      box(100, cardY + 149, 9, 9, 5, accent);
      text(status, 121, cardY + 160, 23, accent, 700, 437);
      if (fields) {
        fields.forEach(([label, value], index) => {
          const y = cardY + 217 + index * 48;
          box(88, y - 28, 494, 41, 11, '#1b1418');
          text(label, 101, y, 23, muted, 600, 212);
          ctx.save();
          ctx.textAlign = 'right';
          text(value, 565, y, 26, white, 800, 240);
          ctx.restore();
        });
      }
      paragraph(detail, 66, fields ? 873 : 805, 524);

      if (phase === 3) {
        box(66, 922, 220, 58, 12, '#ffc29d');
        text('rivse.com', 89, 960, 29, '#261513', 800, 174);
      }
      for (let i = 0; i < story.scenes.length; i++) {
        const x = 66 + i * 138;
        box(x, 1040, 124, 6, 3, '#4b383f');
        const progress = Math.max(0, Math.min(1, (time - cuts[i]) / (cuts[i + 1] - cuts[i])));
        if (progress > 0) box(x, 1040, progress * 124, 6, 3, accent);
      }
    }
    window.cover = () => {
      draw(.7);
      cover.getContext('2d').drawImage(canvas, 0, 0, cover.width, cover.height);
      return cover.toDataURL('image/webp', .88).split(',')[1];
    };
    window.renderFrames = (start, count, fps) => Array.from({ length: count }, (_, index) => {
      draw((start + index) / fps);
      return canvas.toDataURL('image/jpeg', .88).split(',')[1];
    });
  }, { story, logoSrc, cuts: story.cuts || cuts, format });
}

const narrationEncoding = ['-c:a', 'aac', '-b:a', '96k', '-af', 'apad', '-t', String(format.seconds), '-shortest'];

async function encode(page, path, audio) {
  const args = [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'image2pipe', '-framerate', String(fps), '-vcodec', 'mjpeg', '-i', 'pipe:0',
    ...(audio ? ['-i', audio] : []),
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '23', '-maxrate', '450k', '-bufsize', '650k',
    '-pix_fmt', 'yuv420p',
    ...(audio ? narrationEncoding : ['-an']),
    '-movflags', '+faststart', path,
  ];
  const child = spawn(ffmpeg, args, { stdio: ['pipe', 'ignore', 'inherit'] });
  const done = once(child, 'close').then(([code]) => {
    if (code !== 0) throw new Error(`FFmpeg failed with exit code ${code}`);
  });
  async function* frames() {
    const total = fps * format.seconds;
    for (let start = 0; start < total; start += 12) {
      const batch = await page.evaluate(({ start, count, fps }) => window.renderFrames(start, count, fps), {
        start, count: Math.min(12, total - start), fps,
      });
      for (const frame of batch) yield Buffer.from(frame, 'base64');
    }
  }
  await Promise.all([pipeline(frames(), child.stdin), done]);
}

async function synthesizeNarration(clips) {
  const tracks = new Map();
  for (const language of new Set(clips.map(clip => clip.language))) {
    const jobs = clips.filter(clip => clip.language === language).map(clip => {
      const story = stories[clip.id];
      const file = join(output, clip.language, `${clip.id}.wav`);
      tracks.set(clip.id, file);
      return { id: clip.id, cuts: story.cuts || cuts, lines: story.narration, file };
    });
    const script = join(__dirname, 'synthesize-creator-narration.py');
    const child = spawn(python, [script, language, models], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = once(child, 'close').then(([code]) => {
      if (code !== 0) throw new Error(`Creator narration failed for ${language} (exit code ${code}).`);
    });
    await Promise.all([pipeline([Buffer.from(JSON.stringify(jobs))], child.stdin), done]);
  }
  return tracks;
}

async function addNarrationToExistingVideos(clips, tracks, audio) {
  for (const clip of clips) {
    const source = `public/creator/${clip.language}/${clip.id}`;
    const target = `${output}/${clip.language}/${clip.id}`;
    mkdirSync(join(output, clip.language), { recursive: true });
    const child = spawn(ffmpeg, [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-i', `${source}.mp4`, '-i', tracks.get(clip.id) || audio,
      '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy',
      ...narrationEncoding, '-movflags', '+faststart', `${target}.mp4`,
    ], { stdio: ['ignore', 'ignore', 'inherit'] });
    const [code] = await once(child, 'close');
    if (code !== 0) throw new Error(`FFmpeg failed to add narration to ${clip.id}.`);
    copyFileSync(`${source}-cover.webp`, `${target}-cover.webp`);
    console.log(`Rendered ${clip.language}/${clip.id}`);
  }
}

async function main() {
  const { values } = parseArgs({
    options: {
      clip: { type: 'string', multiple: true },
      language: { type: 'string' },
      audio: { type: 'string' },
      narrate: { type: 'boolean' },
      'preview-only': { type: 'boolean' },
      'reuse-video': { type: 'boolean' },
    },
  });
  const { clip: ids = [], language, audio, narrate, 'preview-only': previewOnly, 'reuse-video': reuseVideo } = values;
  for (const id of ids) {
    if (!stories[id] || !campaign.some(clip => clip.id === id)) throw new Error(`Unknown Creator clip: ${id}`);
  }
  let clips = campaign.filter(clip => (!ids.length || ids.includes(clip.id)) && (!language || clip.language === language));
  if (narrate && !ids.length) clips = clips.filter(clip => stories[clip.id].narration);
  if (previewOnly && !ids.length) clips = clips.slice(0, 1);
  if (!clips.length) throw new Error('No Creator clips match the selection.');
  if (audio && (!ids.length || clips.length !== 1 || narrate)) {
    throw new Error('Use --audio with one --clip and omit --narrate.');
  }
  if (previewOnly && (audio || narrate || reuseVideo)) {
    throw new Error('Use --preview-only to render covers.');
  }
  if (reuseVideo && !audio && !narrate) throw new Error('--reuse-video requires --narrate or --audio.');

  if (narrate) {
    for (const clip of clips) {
      if (stories[clip.id].narration?.length !== stories[clip.id].scenes.length) {
        throw new Error(`Provide one narration line per scene for ${clip.id}.`);
      }
    }
  }
  const tracks = narrate ? await synthesizeNarration(clips) : new Map();
  if (reuseVideo) {
    await addNarrationToExistingVideos(clips, tracks, audio);
    return;
  }

  const logo = 'data:image/png;base64,' + readFileSync('public/rivse-icon-192.png').toString('base64');
  const { chromium } = require(process.env.CREATOR_PLAYWRIGHT_PATH || 'playwright');
  const browser = await chromium.launch({ channel: 'msedge' });
  try {
    mkdirSync(output, { recursive: true });
    const page = await browser.newPage({ viewport: { width: format.width, height: format.height } });
    await page.setContent(`<canvas width="${format.width}" height="${format.height}"></canvas>`);
    for (const clip of clips) {
      const folder = `${output}/${clip.language}`;
      mkdirSync(folder, { recursive: true });
      await prepareCanvas(page, stories[clip.id], logo);
      writeFileSync(`${folder}/${clip.id}-cover.webp`, Buffer.from(await page.evaluate(() => window.cover()), 'base64'));
      if (!previewOnly) await encode(page, `${folder}/${clip.id}.mp4`, tracks.get(clip.id) || audio);
      console.log(`Rendered ${clip.language}/${clip.id}`);
    }
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
