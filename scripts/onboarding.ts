// The repo-root onboarding files for agents: llms.txt (generated here, so the file lists cannot drift) and the link check
// for it and SKILL.md. Used by scripts/reference.ts (write and check) and tested in scripts/numbers.ts.
import {readFileSync, readdirSync, existsSync} from 'fs';

const read = (p: string) => readFileSync(p, 'utf8');
const firstLine = (p: string, strip: RegExp) => (read(p).split('\n').find((l) => strip.test(l)) ?? '').replace(strip, '').trim();

// Paths named in a text: markdown link targets and `backticked` things that look like repo files.
export const linkedPaths = (text: string): string[] => {
  const out = new Set<string>();
  for (const m of text.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) if (!/^[a-z]+:/.test(m[1])) out.add(m[1]);
  for (const m of text.matchAll(/`((?:[\w.-]+\/)*[\w.-]+\.(?:md|sh|ts|tsx|txt|json))`/g)) out.add(m[1]);
  return [...out].sort();
};

// The paths a text names that do not exist (the file check is a parameter so a test can use a made-up tree).
export const brokenLinks = (text: string, exists: (p: string) => boolean = existsSync): string[] => linkedPaths(text).filter((p) => !exists(p));

export const llmsTxt = (): string => {
  const adrs = readdirSync('docs/adr').filter((f) => f.endsWith('.md')).sort();
  const research = readdirSync('docs/research').filter((f) => f.endsWith('.md')).sort();
  const proofs = readdirSync('playground').filter((f) => /Proof\.tsx$/.test(f)).sort();
  const scenes = (read('playground/checkScenes.ts').match(/^ {2}(\w+): \{/gm) ?? []).map((s) => s.replace(/[\s:{]/g, ''));
  return [
    '# puppet-js',
    '',
    '> A 2D character library for code-made videos: a character is defined once as data, and each scene says what it does with frame-pure calls. Written for AI agents as the main user. Start with docs/spec.md.',
    '',
    '## Start here',
    '',
    '- [SKILL.md](SKILL.md): when to use the library, the check loop, the three rules that cause most mistakes',
    '- [docs/spec.md](docs/spec.md): the whole vocabulary in about 1,000 tokens (`scripts/spec.sh` prints it)',
    '- [docs/for-agents.md](docs/for-agents.md): the long reference, one section per topic, with ranges and known limits',
    '- [GLOSSARY.md](GLOSSARY.md): the terms (control, channel, move, beat, Underneath, ...)',
    '',
    '## Docs',
    '',
    '- [README.md](README.md): what the library is and how to install and use it',
    '- [docs/guide.md](docs/guide.md): grips, direct control, talking, styles, the scene camera',
    '- [docs/architecture.md](docs/architecture.md): the folders and the known limits',
    '- [docs/for-moves.md](docs/for-moves.md): writing your own named move',
    '- [docs/rendering.md](docs/rendering.md): drawing and rendering notes',
    '- [docs/history-handoff.md](docs/history-handoff.md): how the library got here',
    '- [TODO.md](TODO.md): what is next',
    '',
    '## Decisions (docs/adr)',
    '',
    ...adrs.map((f) => `- [docs/adr/${f}](docs/adr/${f}): ${firstLine('docs/adr/' + f, /^#\s+/)}`),
    '',
    '## Research',
    '',
    ...research.map((f) => `- [docs/research/${f}](docs/research/${f}): ${firstLine('docs/research/' + f, /^#\s+/)}`),
    '',
    '## Proofs (a Remotion composition each; `scripts/still.sh <Name> 0` writes the still sheet to out/)',
    '',
    ...proofs.map((f) => `- [playground/${f}](playground/${f}): ${firstLine('playground/' + f, /^\/\/\s*/)}`),
    '',
    '## Check scenes (playground/checkScenes.ts; `scripts/scene.sh <name>` builds, checks and writes the sheet)',
    '',
    '- ' + scenes.join(', '),
    '',
    '## Scripts',
    '',
    '- [scripts/scene.sh](scripts/scene.sh): one call: build a scene, check it (quiet, delta), write the sheet',
    '- [scripts/report.sh](scripts/report.sh): the quiet check alone (`--full`, `--all`, `--fresh`)',
    '- [scripts/spec.sh](scripts/spec.sh): print docs/spec.md',
    '- [scripts/check.sh](scripts/check.sh): run before every commit',
    '',
  ].join('\n');
};
