import { render, screen, userEvent, waitFor } from '@ng-native/testing';
import { expect, test } from 'vitest';
import { mocks, storedConnection } from '../testing/app-test-setup.ts';
import { SettingsComponent } from './settings.ts';

test('settings: prefilled with the resolved username, save writes it via the initUsername use case', async () => {
  const { initUsername, connection, providers } = mocks();
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });

  const input = screen.getByPlaceholderText('ex. Camille') as any;
  await waitFor(() => expect(input.props.text).toBe('Camille'));

  const user = userEvent.setup();
  await user.clear(input);
  await user.type(input, 'Kuroi');
  await user.press(screen.getByRole('button', { name: 'Enregistrer' }));

  await waitFor(() => expect(initUsername.run).toHaveBeenCalledWith('Kuroi'));
  await waitFor(() => expect(screen.getByText('Enregistré.')).toBeTruthy());
  // The confirmation sits directly under the "Enregistrer" button (sticky header), like the
  // sync feedback under the "Sync" button.
  expect(screen.getByTestId('saved')).toBeTruthy();
});

test('settings: À propos de section at the end shows the app version from the manifest', async () => {
  const { connection, providers } = mocks();
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });

  expect(screen.getByText('À propos de')).toBeTruthy();
  expect(screen.getByText('Version')).toBeTruthy();
  expect(screen.getByText('1.2.3')).toBeTruthy();
});

test('settings: empty username is rejected client-side, no save', async () => {
  const { initUsername, connection, providers } = mocks();
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });

  const input = screen.getByPlaceholderText('ex. Camille') as any;
  await waitFor(() => expect(input.props.text).toBe('Camille'));

  const user = userEvent.setup();
  await user.clear(input);
  await user.press(screen.getByRole('button', { name: 'Enregistrer' }));

  await waitFor(() => expect(screen.getByText('Nom requis')).toBeTruthy());
  expect(initUsername.run).not.toHaveBeenCalled();
});

test('settings: "Implicite tags" section (after Profil) — checkbox reveals the value field, saved via SaveImplicitTags on Enregistrer', async () => {
  const { saveImplicitTags, connection, providers } = mocks({ username: 'Camille', implicitTags: { source: 'librairie' } });
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });

  // The section sits between "Profil" and "Dépôt", with a divider line between each section.
  expect(screen.getByText('Implicite tags')).toBeTruthy();
  expect(screen.getAllByTestId('settings-divider')).toHaveLength(5); // 6 sections → 5 dividers

  // The prefill is async (config.json read), so the revealed field is awaited, not assumed present.
  const sourceInput = (await screen.findByTestId('implicit-tag-input-source')) as any;
  await waitFor(() => expect(sourceInput.props.text).toBe('librairie'));
  expect(screen.queryByTestId('implicit-tag-input-language')).toBeNull();

  // Checking "language" reveals its value field.
  const user = userEvent.setup();
  await user.press(screen.getByRole('switch', { name: 'Définir une valeur implicite pour language' }));
  const langInput = screen.getByTestId('implicit-tag-input-language') as any;
  await user.type(langInput, 'english');

  await user.press(screen.getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() =>
    expect(saveImplicitTags.run).toHaveBeenCalledWith({
      source: { enabled: true, value: 'librairie' },
      'bought-state': { enabled: false, value: '' },
      language: { enabled: true, value: 'english' },
    }),
  );
});

test('settings: "Couleurs" section has a "Type" and a "Source" group listing the md values (used → no trash); palette modal picks a color; saved via SaveColors', async () => {
  const pal = ['# 2026', '', '## TO READ', '', '- A ((roman)) {Kindle}', '- B ((manga)) [[neuf]] [language = english]', ''].join('\n');
  const { saveColors, connection, providers } = mocks({
    username: 'Camille',
    pal,
    colorTypes: { roman: '#e6194b' },
    implicitTags: { source: 'librairie', 'bought-state': 'occasion', language: 'français' },
  });
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });

  // All four groups; values from the PAL files + implicit tags: Type → manga, roman;
  // Source → Kindle + "librairie"; État d'achat → neuf + "occasion"; Langue → english + "français".
  await waitFor(() => expect(screen.getByText('Type')).toBeTruthy());
  expect(screen.getByText('Source')).toBeTruthy();
  expect(screen.getByText("État d'achat")).toBeTruthy();
  // "Langue" appears twice: the Générale section's language row and the Langue implicit tag.
  expect(screen.getAllByText('Langue')).toHaveLength(2);
  await waitFor(() => expect(screen.getByText('manga')).toBeTruthy());
  expect(screen.getByText('roman')).toBeTruthy();
  expect(screen.getByText('Kindle')).toBeTruthy();
  expect(screen.getByText('librairie')).toBeTruthy();
  expect(screen.getByText('neuf')).toBeTruthy();
  expect(screen.getByText('occasion')).toBeTruthy();
  expect(screen.getByText('english')).toBeTruthy();
  expect(screen.getByText('français')).toBeTruthy();
  // All used: plain text, no trash button anywhere.
  expect(screen.queryByRole('button', { name: /^Supprimer/ })).toBeNull();

  const user = userEvent.setup();
  // "Ajouter un type" adds an editable, deletable line (not used in any md).
  await user.press(screen.getByRole('button', { name: 'Ajouter un type' }));
  const newInput = screen.getByTestId('color-name-type-2') as any;
  await user.type(newInput, 'BD');
  expect(screen.getByRole('button', { name: 'Supprimer — Type BD' })).toBeTruthy();

  // The circle of "roman" opens the palette modal; pick green, Valider.
  await user.press(screen.getByRole('button', { name: 'Couleur — Type roman' }));
  await user.press(screen.getByRole('button', { name: 'Couleur #3cb44b' }));
  await user.press(screen.getByRole('button', { name: 'Valider' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Valider' })).toBeNull());

  await user.press(screen.getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() =>
    expect(saveColors.run).toHaveBeenCalledWith({
      type: [
        { name: 'manga', color: null },
        { name: 'roman', color: '#3cb44b' },
        { name: 'BD', color: null },
      ],
      source: [
        { name: 'Kindle', color: null },
        { name: 'librairie', color: null },
      ],
      'bought-state': [
        { name: 'neuf', color: null },
        { name: 'occasion', color: null },
      ],
      language: [
        { name: 'english', color: null },
        { name: 'français', color: null },
      ],
    }),
  );
});

test('settings: Sync button flushes the scheduler (pending messages committed, then pull/push) and shows the result', async () => {
  const { scheduler, connection, providers } = mocks();
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });

  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: 'Sync' }));

  await waitFor(() => expect(scheduler.flush).toHaveBeenCalled());
  await waitFor(() => expect(screen.getByText(/Synchronisé \(commit envoyé\)/)).toBeTruthy());
});

test('settings: a successful Sync reloads the PAL store, so the home shows the pulled changes without relaunching', async () => {
  const { scheduler, palData, connection, providers } = mocks();
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });

  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: 'Sync' }));
  await waitFor(() => expect(scheduler.flush).toHaveBeenCalled());
  await waitFor(() => expect(palData.load).toHaveBeenCalledTimes(1));
});

test('settings: under the Sync button, "Dernier sync : yyyy-MM-dd HH:mm" from HEAD, refreshed after a sync', async () => {
  // Local time 2026-06-10 14:05 → the displayed string is exactly that.
  const { lastSync, connection, providers } = mocks({ lastSyncAt: new Date(2026, 5, 10, 14, 5) });
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });

  await waitFor(() => expect(screen.getByText('Dernier sync : 2026-06-10 14:05')).toBeTruthy());
  expect(lastSync.at).toHaveBeenCalledTimes(1);

  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: 'Sync' }));
  await waitFor(() => expect(lastSync.at).toHaveBeenCalledTimes(2));
});

test('settings: no "Dernier sync" line when the repo has no commit yet', async () => {
  const { connection, providers } = mocks();
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });

  await waitFor(() => expect(screen.getByRole('button', { name: 'Sync' })).toBeTruthy());
  expect(screen.queryByTestId('last-sync')).toBeNull();
});

test('settings: 6 taps on the version toggle debug mode (secure store + native toast) and show the Debug section; 6 more taps hide it', async () => {
  const { connection, navigate, toast, providers } = mocks();
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });
  await waitFor(() => expect(screen.getByText('1.2.3')).toBeTruthy());
  expect(screen.queryByTestId('debug-section')).toBeNull();

  const user = userEvent.setup();
  const version = screen.getByRole('button', { name: "Version de l'application" });
  for (let i = 0; i < 5; i++) await user.press(version);
  expect(screen.queryByTestId('debug-section')).toBeNull(); // 5 taps: not yet
  await user.press(version); // 6th tap: debug ON
  await waitFor(() => expect(screen.getByTestId('debug-section')).toBeTruthy());
  expect(connection.setDebug).toHaveBeenCalledWith(true);
  expect(toast.show).toHaveBeenCalledWith('Mode développeur activé');

  await user.press(screen.getByRole('button', { name: 'Introspecter' }));
  expect(navigate).toHaveBeenCalledWith(['/debug']);

  for (let i = 0; i < 6; i++) await user.press(version); // 6 more taps: debug OFF
  await waitFor(() => expect(screen.queryByTestId('debug-section')).toBeNull());
  expect(connection.setDebug).toHaveBeenCalledWith(false);
  expect(toast.show).toHaveBeenCalledWith('Mode développeur désactivé');
});

test('settings: changed repo info reloads the repo (clone + save), no initUsername', async () => {
  const { cloneRepo, initUsername, connection, providers } = mocks();
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });

  const urlInput = screen.getByPlaceholderText('https://github.com/…/mon-second-brain.git') as any;
  await waitFor(() => expect(urlInput.props.text).toBe('https://github.com/a/b.git'));

  const user = userEvent.setup();
  await user.clear(urlInput);
  await user.type(urlInput, 'https://github.com/a/autre.git');
  await user.press(screen.getByRole('button', { name: 'Enregistrer' }));

  await waitFor(() =>
    expect(cloneRepo.run).toHaveBeenCalledWith({
      remoteUrl: 'https://github.com/a/autre.git',
      repoUsername: 'camille-dev',
      token: 'tok',
    }),
  );
  await waitFor(() => expect(connection.save).toHaveBeenCalled());
  expect(initUsername.run).not.toHaveBeenCalled();
  await waitFor(() => expect(screen.getByText('Enregistré.')).toBeTruthy());
});

test('settings: "Générale" section (after Profil) shows the language row, defaulting to Système, prefilled from config.json', async () => {
  const { connection, providers } = mocks({ username: 'Camille', appLanguage: 'en' });
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });

  expect(screen.getByText('Générale')).toBeTruthy();
  // Prefill from config.json's language field ('en' → "English"), awaited (async read).
  await waitFor(() => expect(JSON.stringify(screen.getByTestId('language-picker'))).toContain('English'));
});

test('settings: language picker lists Système first, then English, Français; picking one updates the row and Enregistrer saves it via SaveLanguage', async () => {
  const { saveLanguage, connection, providers } = mocks({ username: 'Camille' });
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });

  const user = userEvent.setup();
  await user.press(screen.getByTestId('language-picker'));

  // Options in fixed order: Système (translated), then native names alphabetically.
  expect(screen.getByTestId('language-option-system')).toBeTruthy();
  expect(screen.getByTestId('language-option-en')).toBeTruthy();
  expect(screen.getByTestId('language-option-fr')).toBeTruthy();
  // "Système" is both the row's current value and the modal's first option.
  expect(screen.getAllByText('Système')).toHaveLength(2);
  expect(screen.getByText('English')).toBeTruthy();
  expect(screen.getByText('Français')).toBeTruthy();
  // The check marks the active option (system by default).
  expect(JSON.stringify(screen.getByTestId('language-option-system'))).toContain('✓');

  await user.press(screen.getByTestId('language-option-fr'));
  await waitFor(() => expect(JSON.stringify(screen.getByTestId('language-picker'))).toContain('Français'));

  await user.press(screen.getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() => expect(saveLanguage.run).toHaveBeenCalledWith('fr'));
});

test('settings: in English locale the section renders "General"/"Language" and the system option reads "System" (language names stay native)', async () => {
  const { connection, providers } = mocks({ username: 'Camille', language: 'en' });
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });

  expect(screen.getByText('General')).toBeTruthy();
  // "Language" is both the row label and the picker modal's title.
  expect(screen.getAllByText('Language').length).toBeGreaterThan(0);

  const user = userEvent.setup();
  await user.press(screen.getByTestId('language-picker'));
  // "System" is both the row's current value and the modal's first option.
  expect(screen.getAllByText('System')).toHaveLength(2);
  expect(screen.getByText('English')).toBeTruthy();
  expect(screen.getByText('Français')).toBeTruthy();
});

test('settings: debug section shows the commit/push countdowns while debounce timers are pending, and hides them when none is pending', async () => {
  const { connection, scheduler, providers } = mocks();
  storedConnection(connection);
  connection.isDebug.mockResolvedValue(true); // debug mode already on
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });
  await waitFor(() => expect(screen.getByTestId('debug-section')).toBeTruthy());
  // Deadlines set AFTER the first render (a write action happens while the section is shown):
  // the countdowns must appear without waiting for a clock tick.
  scheduler.commitDueAt.set(Date.now() + 15_000);
  scheduler.pushDueAt.set(Date.now() + 45_000);
  await waitFor(() => expect(screen.getByText(/Commit dans \d+ s/)).toBeTruthy());
  expect(screen.getByText(/Push dans \d+ s/)).toBeTruthy();
  // When the commit fires, the push deadline appears (and the commit line falls back) — again
  // without any clock tick.
  scheduler.commitDueAt.set(null);
  await waitFor(() => expect(screen.getByText('Pas de commit en attente')).toBeTruthy());
  expect(screen.getByText(/Push dans/)).toBeTruthy();
});

test('settings: debug section shows no countdown when no debounce timer is pending (flush cleared the deadlines)', async () => {
  const { connection, providers } = mocks();
  storedConnection(connection);
  connection.isDebug.mockResolvedValue(true);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });
  await waitFor(() => expect(screen.getByTestId('debug-section')).toBeTruthy());
  // No timer pending: the "nothing pending" messages show instead of a countdown.
  expect(screen.getByText('Pas de commit en attente')).toBeTruthy();
  expect(screen.getByText('Pas de push en attente')).toBeTruthy();
});
