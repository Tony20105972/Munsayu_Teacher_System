#!/usr/bin/env node
// PostToolUse 훅: 고친 파일을 Prettier로 정리한다. Prettier가 없거나 실패해도 작업을 막지 않는다.
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

let input = {};
try { input = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { process.exit(0); }
const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const file = input.tool_input?.file_path;
if (!file || !/\.(ts|tsx|js|mjs|json|css|md)$/.test(file)) process.exit(0);
if (file.includes(`${path.sep}docs${path.sep}design${path.sep}mockups${path.sep}`)) process.exit(0);
const bin = path.join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'prettier.cmd' : 'prettier');
if (!existsSync(bin)) process.exit(0);
spawnSync(bin, ['--write', '--log-level', 'silent', file], { cwd: root, stdio: 'ignore', timeout: 15000 });
process.exit(0);
