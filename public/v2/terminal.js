/* ==========================================================================
   A small pretend shell for the hero card.
   Real-ish behaviour: a virtual filesystem, cd/ls/cat, history, tab
   completion. Output is built as DOM nodes with textContent, never innerHTML,
   so anything typed in can't inject markup.
   ========================================================================== */

(() => {
  'use strict';

  const body = document.getElementById('termBody');
  const out = document.getElementById('termOut');
  const input = document.getElementById('termInput');
  const prompt = document.getElementById('termPrompt');
  if (!body || !out || !input) return;

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- virtual filesystem ---------- */

  const PROJECTS = {
    'nhnk': { desc: 'Unofficial Neptun client. Works with 54 institutions, offline, on Google Play.', url: 'https://nhnk.hu', repo: 'https://github.com/Bali0531-RC/NHNK', tech: 'Flutter, Dart, Android' },
    'plexinstaller': { desc: 'Install script for PlexDevelopment products. On hold, the studio closed.', url: 'https://plexdev.xyz', repo: 'https://github.com/Bali0531-RC/plexinstaller', tech: 'Bash, Nginx, SSL, systemd' },
    'encryptitvc': { desc: 'Privacy-first voice and text client-server app. WIP.', repo: 'https://github.com/Bali0531-RC/EncryptItVC', tech: 'Encryption, client-server' },
    'pylicense': { desc: 'Python licensing and activation system.', repo: 'https://github.com/Bali0531-RC/PyLicense', tech: 'Python, security' },
    'skullcandy-hq': { desc: 'Skullcandy HQ app on Linux via Wine and Lutris.', repo: 'https://github.com/Bali0531-RC/skullcandy-hq-linux', tech: 'Python, Wine' },
    'portfolio': { desc: 'This site.', repo: 'https://github.com/Bali0531-RC/portfolio', tech: 'HTML, CSS, Node, Express' },
    'ascii-player': { desc: 'Plays MP4 as ASCII art in the terminal, with audio sync.', repo: 'https://github.com/Bali0531-RC/mp4-to-ascii-player', tech: 'Python, FFmpeg' },
    'plexaddons': { desc: 'Version management for PlexDevelopment addons. Paused, the studio closed.', repo: 'https://github.com/Bali0531-RC/Plexdev-Addons', tech: 'Python, SaaS, versioning' },
  };

  const FS = {
    '~': {
      dirs: ['projects'],
      files: {
        'about.txt': [
          'System administrator and software developer from Hungary.',
          '',
          'Half my time goes on Linux boxes, nginx configs and deployment',
          'scripts. The other half on actual software: Python, Node, Java,',
          'and lately a lot of Dart.',
          '',
          'I care about privacy and security, which is why most of what I',
          'build ends up self-hosted or offline-first.',
        ],
        'skills.txt': [
          'systems    linux  nginx  apache  docker  mysql  cloud',
          'languages  python  node.js  java  javascript  dart',
          'tooling    git  ci/cd  express  mongodb  bash',
        ],
        'contact.txt': [
          'location   Hungary',
          'github     github.com/Bali0531-RC',
          'email      available on request',
          '',
          "Run 'contact' to jump to the form.",
        ],
        '.secret': [
          'You went looking. Respect.',
          '',
          "Try: 'sudo rm -rf /', 'matrix', 'coffee', 'sl', 'fortune', 'nhnk'",
        ],
      },
    },
    '~/projects': { dirs: [], files: {} },
  };

  // Every project becomes a readable file under ~/projects.
  Object.entries(PROJECTS).forEach(([name, p]) => {
    FS['~/projects'].files[name + '.md'] = [
      '# ' + name,
      '',
      p.desc,
      '',
      'tech:  ' + p.tech,
      p.url ? 'live:  ' + p.url : null,
      'repo:  ' + p.repo,
    ].filter(Boolean);
  });

  let cwd = '~';
  const history = [];
  let histIdx = -1;

  /* ---------- output helpers ---------- */

  function line(segments, cls) {
    const div = document.createElement('div');
    div.className = 'term-line' + (cls ? ' ' + cls : '');
    if (typeof segments === 'string') {
      div.textContent = segments;
    } else {
      segments.forEach((s) => {
        const span = document.createElement('span');
        span.textContent = s.t;
        if (s.c) span.className = s.c;
        div.appendChild(span);
      });
    }
    out.appendChild(div);
    return div;
  }

  function blank() { line(''); }

  function linkLine(label, href) {
    const div = document.createElement('div');
    div.className = 'term-line';
    div.appendChild(document.createTextNode(label));
    const a = document.createElement('a');
    a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.textContent = href;
    div.appendChild(a);
    out.appendChild(div);
  }

  function scrollDown() { body.scrollTop = body.scrollHeight; }

  function setPrompt() {
    prompt.querySelector('.p-path').textContent = ':' + cwd + '$';
  }

  /* ---------- commands ---------- */

  const commands = {
    help() {
      line('Available commands:', 'c-bold');
      const list = [
        ['help', 'this list'],
        ['ls [-a]', 'list files here'],
        ['cd <dir>', 'change directory'],
        ['cat <file>', 'read a file'],
        ['pwd', 'where am I'],
        ['whoami', 'who am I'],
        ['projects', 'list every project'],
        ['open <name>', 'open a project in a new tab'],
        ['contact', 'jump to the contact form'],
        ['neofetch', 'system info'],
        ['uname [-a]', 'kernel info'],
        ['date', 'current time'],
        ['echo <text>', 'say it back'],
        ['history', 'what you have typed'],
        ['clear', 'wipe the screen'],
      ];
      list.forEach(([c, d]) => line([{ t: '  ' + c.padEnd(14), c: 'c-accent' }, { t: d, c: 'c-dim' }]));
      blank();
      line('There are a few undocumented ones too.', 'c-dim');
    },

    ls(args) {
      const node = FS[cwd];
      const all = args.includes('-a') || args.includes('-la') || args.includes('-al');
      const dirs = node.dirs.map((d) => ({ t: d + '/', c: 'c-accent' }));
      const files = Object.keys(node.files)
        .filter((f) => all || !f.startsWith('.'))
        .map((f) => ({ t: f, c: null }));
      const entries = [...dirs, ...files];
      if (!entries.length) { line('(empty)', 'c-dim'); return; }
      entries.forEach((e, i) => {
        const div = line([e]);
        if (i < entries.length) div.style.display = 'inline-block';
        div.style.marginRight = '18px';
      });
      // keep the inline row from swallowing the next prompt
      const br = document.createElement('div');
      out.appendChild(br);
    },

    cd(args) {
      const target = args[0];
      if (!target || target === '~' || target === '/') { cwd = '~'; setPrompt(); return; }
      if (target === '..') { cwd = '~'; setPrompt(); return; }
      const clean = target.replace(/\/$/, '');
      const candidate = cwd === '~' ? '~/' + clean : cwd + '/' + clean;
      if (FS[candidate]) { cwd = candidate; setPrompt(); return; }
      line('cd: ' + target + ': No such file or directory', 'c-err');
    },

    cat(args) {
      const name = args[0];
      if (!name) { line('cat: missing operand', 'c-err'); return; }
      const node = FS[cwd];
      if (node.files[name]) { node.files[name].forEach((l) => line(l)); return; }
      if (node.dirs.includes(name.replace(/\/$/, ''))) { line('cat: ' + name + ': Is a directory', 'c-err'); return; }
      line('cat: ' + name + ': No such file or directory', 'c-err');
    },

    pwd() { line(cwd.replace('~', '/home/bali0531')); },

    whoami() { line('bali0531'); },

    date() { line(new Date().toString()); },

    echo(args) { line(args.join(' ')); },

    history() {
      if (!history.length) { line('(nothing yet)', 'c-dim'); return; }
      history.forEach((h, i) => line([{ t: String(i + 1).padStart(4) + '  ', c: 'c-dim' }, { t: h }]));
    },

    clear() { out.textContent = ''; },

    projects() {
      Object.entries(PROJECTS).forEach(([name, p]) => {
        line([{ t: '  ' + name.padEnd(15), c: 'c-accent' }, { t: p.desc, c: 'c-dim' }]);
      });
      blank();
      line("open <name> to launch one.", 'c-dim');
    },

    open(args) {
      const name = (args[0] || '').toLowerCase();
      const p = PROJECTS[name];
      if (!p) { line('open: unknown project: ' + (args[0] || ''), 'c-err'); line("Try 'projects'.", 'c-dim'); return; }
      const url = p.url || p.repo;
      line('Opening ' + url + ' ...', 'c-ok');
      window.open(url, '_blank', 'noopener');
    },

    contact() {
      line('Scrolling to the contact form...', 'c-ok');
      document.getElementById('contact').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
    },

    uname(args) {
      if (args.includes('-a')) {
        line('Linux prod 7.1-cachyos #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux');
      } else {
        line('Linux');
      }
    },

    /* Real machine, minus anything that identifies it: no local IP, no disk
       layout or mount paths, and versions rounded to the major. */
    neofetch() {
      const art = [
        '      .------------------.',
        '     .+==================.',
        '    :++===++==========-   :++-',
        '   :*++====+++++======-   .==:',
        '  -*+++=====+***++====:',
        ' =*++++========-------:',
        '=*+++++=====-        ...',
        '.+*+++++=-===:     .=+++=:',
        ':++++=====-==:     -*****+',
        ':++========-=.     .=+**+.',
        '.+==========-.        .',
        ' :+++++++====-      .--==-.',
        '  :++=========.    :+++++++:',
        '   .-==========.   =*****+*+',
        '    .-==========:  .+*****+:',
        '      -======++++:::.  .--:',
        '       :=====++++==+++****=.',
        '        :====+++========++*-',
        '         .===++==========++-',
        '          ..................',
      ];

      const info = [
        ['bali0531', '@prod'],
        ['──────────', ''],
        ['os', 'CachyOS x86_64'],
        ['kernel', 'Linux 7.x'],
        ['de / wm', 'KDE Plasma (Wayland)'],
        ['shell', 'fish'],
        ['terminal', 'konsole'],
        ['packages', '~1.5k (pacman)'],
        ['──────────', ''],
        ['cpu', 'Intel Core Ultra 9 285K'],
        ['gpu', 'Palit RTX 5070 Infinity'],
        ['board', 'ASUS ROG Strix Z890-F'],
        ['memory', '32 GB DDR5-8200 C38 (OC)'],
        ['storage', '1 TB NVMe (T710)'],
        ['cooling', 'Arctic LF III Pro 360'],
        ['psu', 'Lian Li EDGE 850W Pt'],
        ['case', 'DeepCool CG530'],
        ['display', '3440x1440 @180Hz 34"'],
        ['keyboard', 'Keychron J5 HE'],
        ['──────────', ''],
        ['languages', 'python, node, java, dart'],
        ['shipped', '8 projects'],
        ['coffee', 'critically low'],
      ];

      const rows = Math.max(art.length, info.length);
      for (let i = 0; i < rows; i++) {
        const seg = [{ t: (art[i] || '').padEnd(31), c: 'c-violet' }];
        const row = info[i];
        if (row) {
          if (i === 0) seg.push({ t: row[0], c: 'c-ok' }, { t: row[1], c: 'c-dim' });
          else if (!row[1]) seg.push({ t: row[0], c: 'c-dim' });
          else seg.push({ t: row[0].padEnd(10), c: 'c-accent' }, { t: row[1] });
        }
        line(seg);
      }

      // the colour strip real neofetch prints at the bottom
      const swatch = ['c-err', 'c-ok', 'c-warn', 'c-accent', 'c-violet', 'c-dim'];
      line([{ t: ' '.repeat(31), c: null }, ...swatch.map((c) => ({ t: '███', c }))]);
    },

    /* ---------- undocumented ---------- */

    sudo(args) {
      const rest = args.join(' ');
      if (/rm\s+-rf\s+\/?$|rm\s+-rf\s+\//.test(rest)) {
        line('rm: it is dangerous to operate recursively on /', 'c-warn');
        line('rm: use --no-preserve-root to override this failsafe', 'c-warn');
        blank();
        line('...you were really going to do it, were you?', 'c-dim');
        return;
      }
      if (!rest) { line('usage: sudo <command>', 'c-dim'); return; }
      line('bali0531 is not in the sudoers file. This incident has been reported.', 'c-err');
    },

    rm(args) {
      if (args.includes('-rf') && (args.includes('/') || args.includes('/*'))) {
        line('Permission denied. Nice try.', 'c-err');
        return;
      }
      line('rm: this filesystem is read-only (it is a portfolio, after all)', 'c-dim');
    },

    matrix() {
      const chars = 'アイウエオカキクケコサシスセソ01';
      const rows = 9;
      for (let r = 0; r < rows; r++) {
        let s = '';
        for (let c = 0; c < 44; c++) s += Math.random() > 0.5 ? chars[Math.floor(Math.random() * chars.length)] : ' ';
        line(s, 'c-ok');
      }
      line('Wake up, ' + 'bali0531' + '...', 'c-dim');
    },

    coffee() {
      [
        '      (  )   (   )  )',
        '       ) (   )  (  (',
        '       ( )  (    ) )',
        '       _____________',
        '      <_____________> ___',
        '      |             |/ _ \\',
        '      |               | | |',
        '      |               |_| |',
        '   ___|             |\\___/',
        '  /    \\___________/    \\',
        '  \\_____________________/',
      ].forEach((l) => line(l, 'c-warn'));
      line('Refill acquired. Productivity +12%.', 'c-ok');
    },

    sl() {
      [
        '      ====        ________                ___________',
        '  _D _|  |_______/        \\__I_I_____===__|_________|',
        "   |(_)---  |   H\\________/ |   |        =|___ ___|",
        '   /     |  |   H  |  |     |   |         ||_| |_||',
        '  |      |  |   H  |__--------------------| [___] |',
        '  | ________|___H__/__|_____/[][]~\\_______|       |',
        '  |/ |   |-----------I_____I [][] []  D   |=======|__',
      ].forEach((l) => line(l, 'c-accent'));
      line('You typed it wrong. That is the joke.', 'c-dim');
    },

    fortune() {
      const fortunes = [
        'It works on my machine.',
        'There is no cloud, only somebody else\'s computer.',
        'Backups are a myth until the first restore.',
        'The bug was in the last place you looked, because you stopped looking.',
        'Documentation is a love letter you write to your future self.',
        'Every config file is temporary until it is production.',
        'chmod 777 is not a security model.',
      ];
      line(fortunes[Math.floor(Math.random() * fortunes.length)], 'c-warn');
    },

    nhnk() {
      line('NHNK — Nem Hivatalos Neptun Kliens', 'c-bold');
      line('Unofficial client for the study system used by Hungarian universities.', 'c-dim');
      blank();
      line([{ t: '  supported     ', c: 'c-accent' }, { t: '54 institutions' }]);
      line([{ t: '  affiliation   ', c: 'c-accent' }, { t: 'none, independent project' }]);
      line([{ t: '  platform      ', c: 'c-accent' }, { t: 'Android (Flutter), plus a web demo' }]);
      line([{ t: '  offline       ', c: 'c-accent' }, { t: 'every screen cached' }]);
      blank();
      linkLine('  try it  ', 'https://nhnk.hu');
    },

    vim() {
      line('Entering vim...', 'c-dim');
      line("You can't leave. Nobody can. (try ':q' — it won't help)", 'c-warn');
    },
    nano() { line('nano: a reasonable choice. No notes.', 'c-ok'); },
    emacs() { line('emacs: a fine operating system, lacking only a decent editor.', 'c-dim'); },

    exit() { line('There is no exit. Only scrolling.', 'c-dim'); },

    uptime() {
      line(' ' + new Date().toTimeString().slice(0, 8) + '  up 3 years,  8 projects,  load average: 0.42, 0.31, 0.28');
    },

    ping(args) {
      const host = args[0] || 'nhnk.hu';
      line('PING ' + host + ' 56 data bytes');
      for (let i = 0; i < 3; i++) {
        line('64 bytes from ' + host + ': icmp_seq=' + i + ' ttl=64 time=' + (Math.random() * 20 + 4).toFixed(1) + ' ms');
      }
      line('--- ' + host + ' ping statistics ---', 'c-dim');
      line('3 packets transmitted, 3 received, 0% packet loss', 'c-ok');
    },

    cowsay(args) {
      const msg = args.join(' ') || 'moo';
      const bar = '-'.repeat(msg.length + 2);
      line(' ' + bar);
      line('< ' + msg + ' >');
      line(' ' + bar);
      line('        \\   ^__^');
      line('         \\  (oo)\\_______');
      line('            (__)\\       )\\/\\');
      line('                ||----w |');
      line('                ||     ||');
    },
  };

  // aliases
  commands.dir = commands.ls;
  commands.man = commands.help;
  commands['?'] = commands.help;
  commands.specs = commands.neofetch;
  commands.rig = commands.neofetch;
  commands.fastfetch = commands.neofetch;

  const ANSWERS = { '42': 'The answer to life, the universe, and everything.' };

  /* ---------- runner ---------- */

  function run(raw) {
    const text = raw.trim();
    if (!text) return;

    history.push(text);
    histIdx = history.length;

    const [name, ...args] = text.split(/\s+/);
    const cmd = name.toLowerCase();

    if (commands[cmd]) {
      try { commands[cmd](args); }
      catch { line('error: something went wrong running that', 'c-err'); }
      return;
    }
    if (ANSWERS[cmd]) { line(ANSWERS[cmd], 'c-warn'); return; }

    line(cmd + ': command not found', 'c-err');
    line("Type 'help' for the list.", 'c-dim');
  }

  /* The live prompt is made of coloured child spans; the echoed one has to be
     built the same way or scrollback ends up flat grey. */
  function promptEl(path) {
    const wrap = document.createElement('span');
    wrap.className = 'prompt';
    const parts = [
      ['p-user', 'bali0531'],
      ['p-at', '@'],
      ['p-host', 'prod'],
      ['p-path', ':' + path + '$ '],
    ];
    parts.forEach(([cls, text]) => {
      const s = document.createElement('span');
      s.className = cls;
      s.textContent = text;
      wrap.appendChild(s);
    });
    return wrap;
  }

  function submit(text) {
    const div = document.createElement('div');
    div.className = 'term-line';
    div.appendChild(promptEl(cwd));
    div.appendChild(document.createTextNode(text));
    out.appendChild(div);

    run(text);
    blank();
    scrollDown();
  }

  /* ---------- input handling ---------- */

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const v = input.value;
      input.value = '';
      submit(v);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!history.length) return;
      histIdx = Math.max(0, histIdx - 1);
      input.value = history[histIdx] || '';
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      histIdx = Math.min(history.length, histIdx + 1);
      input.value = history[histIdx] || '';
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const parts = input.value.split(/\s+/);
      const frag = parts[parts.length - 1].toLowerCase();
      if (!frag) return;
      const pool = parts.length === 1
        ? Object.keys(commands)
        : [...FS[cwd].dirs, ...Object.keys(FS[cwd].files), ...Object.keys(PROJECTS)];
      const hits = pool.filter((c) => c.startsWith(frag));
      if (hits.length === 1) {
        parts[parts.length - 1] = hits[0];
        input.value = parts.join(' ');
      } else if (hits.length > 1) {
        line(hits.join('   '), 'c-dim');
        scrollDown();
      }
      return;
    }
    if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); commands.clear(); }
  });

  // clicking anywhere in the terminal should put you on the input
  body.addEventListener('click', (e) => {
    if (e.target.tagName !== 'A') input.focus();
  });

  /* ---------- boot ---------- */

  setPrompt();
  line([{ t: 'bali0531@prod', c: 'c-ok' }, { t: ' — portfolio shell v2', c: 'c-dim' }]);
  line("Type 'help' to see what this thing does.", 'c-dim');
  line("Hint: there are a few commands not in that list.", 'c-dim');
  blank();
})();
