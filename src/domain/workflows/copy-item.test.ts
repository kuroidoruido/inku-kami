import { Injector, runInInjectionContext } from '@angular/core';
import { expect, test, vi } from 'vitest';
import type { ConnectionInfo } from '../connection.ts';
import { ClipboardPort } from '../ports/clipboard.port.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';
import type { PalItem } from '../pal.ts';
import { CopyItem } from './copy-item.ts';

const INFO: ConnectionInfo = {
  remoteUrl: 'https://github.com/a/b.git',
  branch: 'main',
  rootPath: 'books',
  repoUsername: 'camille-dev',
  tokenKey: 'inku-kami.github.com.pat',
};

function make(git: Partial<GitPort>, clipboard: Partial<ClipboardPort>, info: ConnectionInfo | null = INFO) {
  const providers = [
    { provide: GitPort, useValue: git },
    { provide: ConnectionStorePort, useValue: { get: vi.fn().mockResolvedValue(info) } },
    { provide: ClipboardPort, useValue: clipboard },
    CopyItem,
  ];
  const run = () =>
    runInInjectionContext(Injector.create({ providers: providers as never }), () => new CopyItem());
  return run();
}

const ITEM: PalItem = {
  status: 'TO_READ',
  title: 'Sandman Tome 1',
  authors: ['Neil Gaiman'],
  extra: {},
  origin: { file: '2026.md', line: 3 },
};

test('copyItem puts the raw PAL line, without the leading dash, on the clipboard', async () => {
  const readWorkFile = vi.fn().mockResolvedValue('## TO READ\n\n- Sandman Tome 1 ((comics)) [auteur = Neil Gaiman]\n');
  const setText = vi.fn().mockResolvedValue(undefined);
  const copyItem = make({ readWorkFile }, { setText });
  await expect(copyItem.run(ITEM)).resolves.toEqual({ ok: true });
  expect(readWorkFile).toHaveBeenCalledWith('books/2026.md');
  expect(setText).toHaveBeenCalledWith('Sandman Tome 1 ((comics)) [auteur = Neil Gaiman]');
});

test('copyItem fails as io when the file or the line cannot be read, clipboard untouched', async () => {
  const setText = vi.fn().mockResolvedValue(undefined);
  const missingFile = make({ readWorkFile: vi.fn().mockResolvedValue(null) }, { setText });
  await expect(missingFile.run(ITEM)).resolves.toEqual({ ok: false, error: 'io' });
  const missingLine = make({ readWorkFile: vi.fn().mockResolvedValue('## TO READ\n') }, { setText });
  await expect(missingLine.run(ITEM)).resolves.toEqual({ ok: false, error: 'io' });
  expect(setText).not.toHaveBeenCalled();
});
