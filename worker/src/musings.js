import { musingFile } from '../../assets/js/musing-file.js';

const TRIES = 5; // names to try when entries share a title

function toBase64(text) {
  let bytes = '';
  for (const byte of new TextEncoder().encode(text)) bytes += String.fromCharCode(byte);
  return btoa(bytes);
}

// Said in the window, so whoever is writing knows what to fix.
function whyGitHubRefused(status) {
  if (status === 401) return 'the github token has expired or is wrong';
  if (status === 403 || status === 404) return "the github token can't write to the site";
  if (status === 409) return 'the site was changing just then, try again';
  return `github could not save it (${status})`;
}

// Saves an entry as a new file in the site's repository, which GitHub Pages then
// rebuilds. It only ever adds: GitHub refuses to replace a file unless it is told
// which version is being replaced. The message leaves out the title, because GitHub
// acts on phrases such as "closes #1" in one. Returns { path } or { status, error }.
export async function publishMusing(raw, env) {
  const file = musingFile(raw);
  if (!file || !env.MUSING_TOPICS.split(',').includes(file.topic)) return { status: 400, error: 'it needs a category, a title and some text' };
  if (!env.GITHUB_TOKEN) return { status: 503, error: 'publishing is not set up yet' };

  let status;
  for (let n = 1; n <= TRIES; n += 1) {
    const path = `${file.topic}/${file.slug}${n > 1 ? `-${n}` : ''}`;
    const response = await fetch(`${env.GITHUB_API || 'https://api.github.com'}/repos/${env.GITHUB_REPO}/contents/_musings/${path}.md`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'outfits-service',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: JSON.stringify({ message: `Add musing ${path}`, content: toBase64(file.contents), branch: 'main' }),
    });
    if (response.ok) return { path: `${path}/` };
    status = response.status;
    console.error('github refused a musing:', status, await response.text());
    if (status !== 422) break; // 422 means the name is taken
  }
  return { status: 502, error: whyGitHubRefused(status) };
}
