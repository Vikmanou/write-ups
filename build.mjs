import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = import.meta.dirname;
const POSTS_DIR = join(ROOT, 'posts');
const DIST_DIR = join(ROOT, 'dist');

const REQUIRED_FIELDS = ['slug', 'date', 'title', 'description', 'tags', 'sites'];

const WORDS_PER_MINUTE = 200;
const IMAGE_SECONDS = 12;
const CODE_BLOCK_SECONDS = 5;
const CODE_LINE_SECONDS = 2.5;
const CODE_BLOCK_MAX_SECONDS = 60;

function readMinutes(markdown) {
  let seconds = 0;

  const prose = markdown
    .replace(/^```.*\n([\s\S]*?)^```$/gm, (_, body) => {
      const lines = body.split('\n').filter((line) => line.trim()).length;
      seconds += Math.min(CODE_BLOCK_MAX_SECONDS, CODE_BLOCK_SECONDS + lines * CODE_LINE_SECONDS);
      return '\n';
    })
    .replace(/`([^`]*)`/g, ' $1 ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, () => {
      seconds += IMAGE_SECONDS;
      return ' ';
    })
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');

  // "1.", "2)" and table pipes are not words
  const words = prose
    .split(/[\s|]+/)
    .filter((word) => /[\p{L}\p{N}]/u.test(word) && !/^\d+[.)]$/.test(word)).length;

  return Math.max(1, Math.round(seconds / 60 + words / WORDS_PER_MINUTE));
}

// Values are bare strings or JSON (quoted strings, string lists)
function parsePost(raw) {
  const [, frontmatter, content] = raw.match(/^---\n([\s\S]*?)\n---\n+([\s\S]*)$/);
  const data = {};

  for (const line of frontmatter.split('\n')) {
    const colon = line.indexOf(':');
    const value = line.slice(colon + 1).trim();
    data[line.slice(0, colon).trim()] = /^["[]/.test(value) ? JSON.parse(value) : value;
  }

  return { data, content };
}

function buildPost(file, config) {
  const { data, content } = parsePost(readFileSync(join(POSTS_DIR, file), 'utf8'));
  const missing = REQUIRED_FIELDS.filter((field) => !(field in data));

  if (missing.length) {
    throw new Error(`Post "${file}" is missing frontmatter: ${missing.join(', ')}`);
  }

  const { slug, date, title, description, tags, sites, repo } = data;
  const imageUrls = [...content.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].map((match) => match[1]);
  const media = [...new Set(imageUrls.filter((url) => url.startsWith(config.mediaBasePath)))];
  const meta = {
    slug,
    date,
    title,
    description,
    tags,
    sites,
    readMinutes: readMinutes(content),
    url: `${config.canonicalSite}${config.canonicalPathPrefix}${slug}`,
    ...(repo && { repo }),
    ...(media.length && { media }),
  };

  return { meta, content };
}

function writeJson(path, value) {
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
}

const config = JSON.parse(readFileSync(join(ROOT, 'config.json'), 'utf8'));
const posts = readdirSync(POSTS_DIR)
  .filter((file) => file.endsWith('.md'))
  .map((file) => buildPost(file, config))
  .sort((a, b) => b.meta.date.localeCompare(a.meta.date));

rmSync(DIST_DIR, { recursive: true, force: true });
mkdirSync(join(DIST_DIR, 'posts'), { recursive: true });
writeJson(join(DIST_DIR, 'index.json'), { version: 1, config, posts: posts.map((p) => p.meta) });

for (const { meta, content } of posts) {
  writeJson(join(DIST_DIR, 'posts', `${meta.slug}.json`), { ...meta, content });
}

cpSync(join(ROOT, 'media'), join(DIST_DIR, 'media'), { recursive: true });

console.log(`write-ups manifest built: ${posts.length} posts -> dist/`);