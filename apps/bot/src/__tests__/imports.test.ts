import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';

const DEPRECATED_IMPORTS = ['botbuilder', '@microsoft/teamsfx', 'botframework'];

function getAllTsFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (entry === 'node_modules' || entry === 'generated' || entry === '.git') continue;
    const stat = statSync(full);
    if (stat.isDirectory()) {
      files.push(...getAllTsFiles(full));
    } else if (entry.endsWith('.ts') || entry.endsWith('.tsx')) {
      files.push(full);
    }
  }
  return files;
}

function getAllPackageJsons(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (entry === 'node_modules' || entry === '.git') continue;
    const stat = statSync(full);
    if (stat.isDirectory()) {
      files.push(...getAllPackageJsons(full));
    } else if (entry === 'package.json') {
      files.push(full);
    }
  }
  return files;
}

describe('FOUND-01: No deprecated SDK imports', () => {
  const rootDir = join(__dirname, '..', '..', '..', '..');

  it('no TypeScript file imports botbuilder, teamsfx, or botframework', () => {
    const tsFiles = getAllTsFiles(rootDir);
    const violations: string[] = [];
    for (const file of tsFiles) {
      const content = readFileSync(file, 'utf-8');
      for (const dep of DEPRECATED_IMPORTS) {
        if (
          content.includes(`from '${dep}`) ||
          content.includes(`from "${dep}`) ||
          content.includes(`require('${dep}`) ||
          content.includes(`require("${dep}`)
        ) {
          violations.push(`${file} imports ${dep}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('no package.json lists botbuilder, teamsfx, or botframework as a dependency', () => {
    const pkgFiles = getAllPackageJsons(rootDir);
    const violations: string[] = [];
    for (const file of pkgFiles) {
      const content = readFileSync(file, 'utf-8');
      for (const dep of DEPRECATED_IMPORTS) {
        if (content.includes(`"${dep}"`)) {
          violations.push(`${file} lists ${dep}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });
});
