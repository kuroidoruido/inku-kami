import { render, screen, userEvent, waitFor } from '@ng-native/testing';
import { expect, test } from 'vitest';
import { mocks } from '../testing/app-test-setup.ts';
import { UsernameComponent } from '../username/username.ts';
import { InitComponent } from './init.ts';

test('init: http URL is rejected client-side, no clone', async () => {
  const { cloneRepo, providers } = mocks();
  await render(InitComponent, { providers });

  const user = userEvent.setup();
  await user.type(screen.getByPlaceholderText('https://github.com/…/mon-second-brain.git'), 'http://github.com/a/b');
  await user.type(screen.getByPlaceholderText('ex. camille-dev'), 'camille-dev');
  await user.type(screen.getByPlaceholderText('ghp_…'), 'tok');
  await user.press(screen.getByRole('button', { name: 'Valider' }));

  expect(cloneRepo.run).not.toHaveBeenCalled();
  expect(screen.getByText('HTTPS uniquement')).toBeTruthy();
});

test('init: valid form clones, saves the connection, goes to /init/username when uninitialized', async () => {
  const { cloneRepo, connection, navigate, providers } = mocks({ username: null });
  await render(InitComponent, { providers });

  const user = userEvent.setup();
  await user.type(screen.getByPlaceholderText('https://github.com/…/mon-second-brain.git'), 'https://github.com/a/b.git');
  await user.type(screen.getByPlaceholderText('ex. camille-dev'), 'camille-dev');
  await user.type(screen.getByPlaceholderText('ghp_…'), 'tok');
  await user.press(screen.getByRole('button', { name: 'Valider' }));

  await waitFor(() => expect(navigate).toHaveBeenCalledWith(['/init/username']));
  expect(cloneRepo.run).toHaveBeenCalledWith({
    remoteUrl: 'https://github.com/a/b.git',
    repoUsername: 'camille-dev',
    token: 'tok',
  });
  expect(connection.save).toHaveBeenCalledWith(expect.objectContaining({ remoteUrl: 'https://github.com/a/b.git', branch: 'main', rootPath: '' }), 'tok');
});

test('init: initialized repo goes straight to /home', async () => {
  const { navigate, providers } = mocks({ username: 'Camille' });
  await render(InitComponent, { providers });

  const user = userEvent.setup();
  await user.type(screen.getByPlaceholderText('https://github.com/…/mon-second-brain.git'), 'https://github.com/a/b.git');
  await user.type(screen.getByPlaceholderText('ex. camille-dev'), 'camille-dev');
  await user.type(screen.getByPlaceholderText('ghp_…'), 'tok');
  await user.press(screen.getByRole('button', { name: 'Valider' }));

  await waitFor(() => expect(navigate).toHaveBeenCalledWith(['/home']));
});

test('init: clone failure shows the mapped error and stays', async () => {
  const { cloneRepo, navigate, providers } = mocks();
  cloneRepo.run.mockResolvedValue({ ok: false, error: 'auth' });
  await render(InitComponent, { providers });

  const user = userEvent.setup();
  await user.type(screen.getByPlaceholderText('https://github.com/…/mon-second-brain.git'), 'https://github.com/a/b.git');
  await user.type(screen.getByPlaceholderText('ex. camille-dev'), 'camille-dev');
  await user.type(screen.getByPlaceholderText('ghp_…'), 'tok');
  await user.press(screen.getByRole('button', { name: 'Valider' }));

  await waitFor(() => expect(screen.getByText(/Authentification échouée/)).toBeTruthy());
  expect(navigate).not.toHaveBeenCalled();
});

test('init: internal error shows the underlying detail', async () => {
  const { cloneRepo, navigate, providers } = mocks();
  cloneRepo.run.mockResolvedValue({ ok: false, error: 'internal', detail: "Cannot read property 'valueOf' of undefined" });
  await render(InitComponent, { providers });

  const user = userEvent.setup();
  await user.type(screen.getByPlaceholderText('https://github.com/…/mon-second-brain.git'), 'https://github.com/a/b.git');
  await user.type(screen.getByPlaceholderText('ex. camille-dev'), 'camille-dev');
  await user.type(screen.getByPlaceholderText('ghp_…'), 'tok');
  await user.press(screen.getByRole('button', { name: 'Valider' }));

  await waitFor(() => expect(screen.getByText(/Erreur interne : Cannot read property/)).toBeTruthy());
  expect(navigate).not.toHaveBeenCalled();
});

test('init: unknown root path opens the modal, create continues the flow', async () => {
  const { cloneRepo, navigate, providers } = mocks({ username: 'Camille' });
  cloneRepo.rootPathExists.mockResolvedValue(false);
  await render(InitComponent, { providers });

  const user = userEvent.setup();
  await user.type(screen.getByPlaceholderText('https://github.com/…/mon-second-brain.git'), 'https://github.com/a/b.git');
  await user.type(screen.getByPlaceholderText('ex. camille-dev'), 'camille-dev');
  await user.type(screen.getByPlaceholderText('ghp_…'), 'tok');
  await user.type(screen.getByPlaceholderText('ex. inku-kami'), 'inku-kami');
  await user.press(screen.getByRole('button', { name: 'Valider' }));

  await waitFor(() => expect(screen.getByText('Chemin introuvable')).toBeTruthy());
  await user.press(screen.getByRole('button', { name: 'Créer le chemin' }));

  await waitFor(() => expect(navigate).toHaveBeenCalledWith(['/home']));
});

test('init: fields carry autofill hints for password managers', async () => {
  const { providers } = mocks();
  await render(InitComponent, { providers });

  expect((screen.getByPlaceholderText('https://github.com/…/mon-second-brain.git') as any).props.autoComplete).toBe('url');
  expect((screen.getByPlaceholderText('ex. camille-dev') as any).props.autoComplete).toBe('username');
  expect((screen.getByPlaceholderText('ghp_…') as any).props.autoComplete).toBe('password');
  // no dedicated hint: generic text field, eligible for custom-field autofill
  expect((screen.getByPlaceholderText('ex. inku-kami') as any).props.autoComplete).toBeUndefined();
  expect((screen.getByPlaceholderText('ex. inku-kami') as any).props.importantForAutofill).toBe('yes');
});

test('username: submits, writes config and goes to /home', async () => {
  const { initUsername, navigate, providers } = mocks();
  await render(UsernameComponent, { providers });

  const user = userEvent.setup();
  await user.type(screen.getByPlaceholderText('ex. Camille'), 'Camille');
  await user.press(screen.getByRole('button', { name: 'Valider' }));

  await waitFor(() => expect(navigate).toHaveBeenCalledWith(['/home']));
  expect(initUsername.run).toHaveBeenCalledWith('Camille');
});

test('username: conflict is reported distinctly', async () => {
  const { initUsername, navigate, providers } = mocks();
  initUsername.run.mockResolvedValue({ ok: false, error: 'conflict' });
  await render(UsernameComponent, { providers });

  const user = userEvent.setup();
  await user.type(screen.getByPlaceholderText('ex. Camille'), 'Camille');
  await user.press(screen.getByRole('button', { name: 'Valider' }));

  await waitFor(() => expect(screen.getByText(/Conflit avec le dépôt distant/)).toBeTruthy());
  expect(navigate).not.toHaveBeenCalled();
});
