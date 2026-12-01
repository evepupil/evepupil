#!/usr/bin/env node
/**
 * Syncs live GitHub Public Repos and TokenBoard AI Tokens metrics
 * into assets/hero-light.svg and assets/hero-dark.svg using the
 * Swiss-Bauhaus 9-row pixel display typography.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

const GITHUB_USERNAME = process.env.GITHUB_USERNAME || 'evepupil';
const TOKENBOARD_SLUG = process.env.TOKENBOARD_SLUG || 'yeton-buvkzder';
const TOKENBOARD_ORIGIN = process.env.TOKENBOARD_ORIGIN || 'https://tokenboard.chaosyn.com';

const HERO_FILES = [
  {
    file: path.join(REPO_ROOT, 'assets/hero-light.svg'),
    ink: '#0A0A0A',
    muted: '#71717A',
  },
  {
    file: path.join(REPO_ROOT, 'assets/hero-dark.svg'),
    ink: '#F4F4F6',
    muted: '#7C8091',
  },
];

const SANS_FONT =
  '"Inter Tight", -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", "Noto Sans CJK SC", "Helvetica Neue", Arial, sans-serif';

// 9-row bold geometric pixel display glyphs (matching EVEPUPIL & 04/66/91B/MCP)
const GLYPHS = {
  '0': [
    '.#####.',
    '#######',
    '##...##',
    '##..###',
    '##.#.##',
    '###..##',
    '##...##',
    '#######',
    '.#####.',
  ],
  '1': [
    '...##..',
    '..###..',
    '.####..',
    '...##..',
    '...##..',
    '...##..',
    '...##..',
    '#######',
    '#######',
  ],
  '2': [
    '.#####.',
    '#######',
    '##...##',
    '.....##',
    '..####.',
    '.####..',
    '##.....',
    '#######',
    '#######',
  ],
  '3': [
    '.#####.',
    '#######',
    '.....##',
    '..####.',
    '..####.',
    '.....##',
    '##...##',
    '#######',
    '.#####.',
  ],
  '4': [
    '....##.',
    '...###.',
    '..####.',
    '.##.##.',
    '##..##.',
    '#######',
    '#######',
    '....##.',
    '....##.',
  ],
  '5': [
    '#######',
    '#######',
    '##.....',
    '######.',
    '#######',
    '.....##',
    '##...##',
    '#######',
    '.#####.',
  ],
  '6': [
    '..####.',
    '.######',
    '##.....',
    '######.',
    '#######',
    '##...##',
    '##...##',
    '#######',
    '.#####.',
  ],
  '7': [
    '#######',
    '#######',
    '.....##',
    '....##.',
    '...##..',
    '..##...',
    '..##...',
    '..##...',
    '..##...',
  ],
  '8': [
    '.#####.',
    '#######',
    '##...##',
    '.#####.',
    '.#####.',
    '##...##',
    '##...##',
    '#######',
    '.#####.',
  ],
  '9': [
    '.#####.',
    '#######',
    '##...##',
    '##...##',
    '#######',
    '.######',
    '.....##',
    '######.',
    '.#####.',
  ],
  K: [
    '##...##',
    '##..##.',
    '##.##..',
    '####...',
    '####...',
    '##.##..',
    '##..##.',
    '##...##',
    '##...##',
  ],
  M: [
    '##...##',
    '###.###',
    '#######',
    '##.#.##',
    '##...##',
    '##...##',
    '##...##',
    '##...##',
    '##...##',
  ],
  B: [
    '######.',
    '#######',
    '##...##',
    '######.',
    '######.',
    '##...##',
    '##...##',
    '#######',
    '######.',
  ],
  T: [
    '######',
    '######',
    '..##..',
    '..##..',
    '..##..',
    '..##..',
    '..##..',
    '..##..',
    '..##..',
  ],
  '.': [
    '..',
    '..',
    '..',
    '..',
    '..',
    '..',
    '..',
    '##',
    '##',
  ],
  '+': [
    '.....',
    '.....',
    '..#..',
    '..#..',
    '#####',
    '..#..',
    '..#..',
    '.....',
    '.....',
  ],
};

function fmtCoord(n) {
  const rounded = Math.round(n * 100) / 100;
  return Number.isInteger(rounded) ? `${rounded}.0` : String(rounded);
}

/**
 * Formats total tokens into a compact <=4-char poster label matching TokenBoard (e.g. 91B, 152B, 1.2T).
 */
export function formatCompactTokens(value) {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`Invalid token count: ${value}`);
  }
  const units = [
    { threshold: 1_000_000_000_000, suffix: 'T' },
    { threshold: 1_000_000_000, suffix: 'B' },
    { threshold: 1_000_000, suffix: 'M' },
    { threshold: 1_000, suffix: 'K' },
  ];
  for (const { threshold, suffix } of units) {
    if (value >= threshold) {
      const scaled = value / threshold;
      if (scaled >= 10) {
        return `${Math.round(scaled)}${suffix}`;
      }
      return `${scaled.toFixed(1).replace(/\.0$/, '')}${suffix}`;
    }
  }
  return String(Math.round(value));
}

/**
 * Renders an uppercase string into a merged horizontal-run SVG path d attribute.
 */
export function renderPixelText(text, x0, y0, { defaultCellW = 2.4, cellH = 2.6, maxWidth = 64 } = {}) {
  const chars = [...String(text).toUpperCase()];
  for (const ch of chars) {
    if (!GLYPHS[ch]) {
      throw new Error(`Unsupported pixel glyph character: "${ch}" in "${text}"`);
    }
  }

  const gapCols = 1;
  const totalCols =
    chars.reduce((sum, ch) => sum + GLYPHS[ch][0].length, 0) + Math.max(0, chars.length - 1) * gapCols;
  const cellW = Math.min(defaultCellW, maxWidth / totalCols);
  const renderedWidth = totalCols * cellW;

  const segments = [];
  let colOffset = 0;

  for (const ch of chars) {
    const bitmap = GLYPHS[ch];
    const glyphCols = bitmap[0].length;
    for (let r = 0; r < bitmap.length; r += 1) {
      const row = bitmap[r];
      let c = 0;
      while (c < glyphCols) {
        if (row[c] !== '#') {
          c += 1;
          continue;
        }
        let cEnd = c + 1;
        while (cEnd < glyphCols && row[cEnd] === '#') {
          cEnd += 1;
        }
        const rx = x0 + (colOffset + c) * cellW;
        const ry = y0 + r * cellH;
        const rw = (cEnd - c) * cellW;
        segments.push(`M${fmtCoord(rx)} ${fmtCoord(ry)}h${fmtCoord(rw)}v${fmtCoord(cellH)}h-${fmtCoord(rw)}z`);
        c = cEnd;
      }
    }
    colOffset += glyphCols + gapCols;
  }

  return {
    d: segments.join(''),
    width: renderedWidth,
  };
}

function buildMetricBlock({
  marker,
  dotX,
  dotColor,
  valueText,
  title,
  subtitle,
  maxValueWidth,
  labelGap,
  ink,
  muted,
}) {
  const { d, width } = renderPixelText(valueText, dotX, 254.0, {
    defaultCellW: 2.4,
    cellH: 2.6,
    maxWidth: maxValueWidth,
  });
  const labelX = Math.round(dotX + width + labelGap);
  return [
    `  <!-- metric:${marker}:start -->`,
    `  <rect x="${dotX}" y="242" width="6" height="6" fill="${dotColor}" shape-rendering="crispEdges"/>`,
    `  <path fill="${ink}" shape-rendering="crispEdges" d="${d}"/>`,
    `  <text x="${labelX}" y="263" font-family='${SANS_FONT}' font-size="11.5" font-weight="700" fill="${ink}">${title}</text>`,
    `  <text x="${labelX}" y="277" font-family='${SANS_FONT}' font-size="10" fill="${muted}">${subtitle}</text>`,
    `  <!-- metric:${marker}:end -->`,
  ].join('\n');
}

function replaceMarkedSection(svg, marker, replacement) {
  const pattern = new RegExp(
    `[ \\t]*<!-- metric:${marker}:start -->[\\s\\S]*?<!-- metric:${marker}:end -->`,
    'm'
  );
  if (!pattern.test(svg)) {
    throw new Error(`Marker <!-- metric:${marker}:start/end --> not found in SVG`);
  }
  return svg.replace(pattern, replacement);
}

async function fetchJson(url, headers = {}, retries = 2) {
  let lastError;
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'evepupil-profile-hero-sync',
          Accept: 'application/json',
          ...headers,
        },
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} fetching ${url}`);
      }
      return await res.json();
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
      }
    } finally {
      clearTimeout(timeout);
    }
  }
  throw lastError;
}

async function fetchPublicRepos() {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const data = await fetchJson(`https://api.github.com/users/${encodeURIComponent(GITHUB_USERNAME)}`, headers);
  const count = Number(data?.public_repos);
  if (!Number.isInteger(count) || count < 0) {
    throw new Error(`Unexpected public_repos from GitHub API: ${JSON.stringify(data?.public_repos)}`);
  }
  return String(count);
}

async function fetchAiTokens() {
  const data = await fetchJson(`${TOKENBOARD_ORIGIN}/api/public/${encodeURIComponent(TOKENBOARD_SLUG)}.json`);
  const totalTokens = Number(data?.total?.tokens);
  if (!Number.isFinite(totalTokens) || totalTokens <= 0) {
    throw new Error(`Unexpected total.tokens from TokenBoard API: ${JSON.stringify(data?.total)}`);
  }
  return formatCompactTokens(totalTokens);
}

function parseArgs(argv) {
  const opts = { dryRun: false, repos: null, tokens: null };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--repos') {
      opts.repos = argv[++i];
    } else if (arg === '--tokens') {
      opts.tokens = argv[++i];
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return opts;
}

async function appendGithubOutput(entries) {
  const outPath = process.env.GITHUB_OUTPUT;
  if (!outPath) return;
  const lines = Object.entries(entries)
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');
  await fs.appendFile(outPath, `${lines}\n`, 'utf8');
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));

  const [reposValue, tokensValue] = await Promise.all([
    opts.repos !== null ? Promise.resolve(String(opts.repos)) : fetchPublicRepos(),
    opts.tokens !== null
      ? Promise.resolve(/^\d+$/.test(opts.tokens) ? formatCompactTokens(Number(opts.tokens)) : opts.tokens)
      : fetchAiTokens(),
  ]);

  let changed = false;

  for (const { file, ink, muted } of HERO_FILES) {
    const original = await fs.readFile(file, 'utf8');

    const reposBlock = buildMetricBlock({
      marker: 'public-repos',
      dotX: 228,
      dotColor: '#2370E8',
      valueText: reposValue,
      title: 'Public Repos',
      subtitle: 'TypeScript · Go · Rust',
      maxValueWidth: 72,
      labelGap: 10,
      ink,
      muted,
    });

    const tokensBlock = buildMetricBlock({
      marker: 'ai-tokens',
      dotX: 439,
      dotColor: '#2BA676',
      valueText: tokensValue,
      title: 'AI Tokens',
      subtitle: 'Multi-agent daily output',
      maxValueWidth: 62,
      labelGap: 9,
      ink,
      muted,
    });

    let updated = replaceMarkedSection(original, 'public-repos', reposBlock);
    updated = replaceMarkedSection(updated, 'ai-tokens', tokensBlock);

    if (updated !== original) {
      changed = true;
      if (!opts.dryRun) {
        await fs.writeFile(file, updated, 'utf8');
      }
    }
  }

  console.log(
    JSON.stringify({
      publicRepos: reposValue,
      aiTokens: tokensValue,
      changed,
      dryRun: opts.dryRun,
    })
  );

  await appendGithubOutput({
    repos: reposValue,
    tokens: tokensValue,
    changed: String(changed),
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(`[update-hero-stats] ${err.message}`);
    process.exitCode = 1;
  });
}
