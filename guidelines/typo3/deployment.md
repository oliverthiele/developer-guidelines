---
title: TYPO3 deployment
scope: typo3
applies_to:
  - "deploy.php"
  - "composer.json"
  - "config/system/settings.php"
  - "config/system/additional.php"
typo3: ["13", "14"]
see_also: ["typo3/developer.md", "git.md", "shell.md"]
---

# TYPO3 Deployment

What a deploy of a TYPO3 project — and an import of the live database — has to
account for. Not a runbook: the traps, each with the reason it is one. How to
switch a server's branch and why deploy steps are not chained with `&&`:
[git.md → Git on servers](../git.md#git-on-servers). What a move to a new
server has to settle before the downtime:
[Moving a site to a new server](#moving-a-site-to-a-new-server-prepare-test-then-shut-down).

## Schema: update, flush, update again

**Basis:** verified against TYPO3 14.3.7 and `helhum/typo3-console` 9.0.1

```bash
vendor/bin/typo3 database:updateschema "*.add"
vendor/bin/typo3 cache:flush
vendor/bin/typo3 database:updateschema "*.add"   # must report nothing left to add
```

Run it on **every** deploy and after **every** import of a database, also when
nothing seems to touch the schema — a dependency update can bring columns
nobody noticed. With nothing to add it costs nothing.

**Why twice.** Since TYPO3 13, columns are created from the TCA
([#101553](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/13.0/Feature-101553-Auto-createDBFieldsFromTCAColumns.html),
*Auto-create DB fields from TCA columns*). `database:updateschema` — a command of
`helhum/typo3-console`, not of the core — boots with caching allowed and reads
the TCA from the cache. Right after a deploy that cache still holds the old
TCA, so the first run adds only part of the new columns, or stops:

- **Silently:** it reports what it added and leaves out the new columns. The
  next command that needs one fails with `Unknown column`.
- **Hard:** a new table whose index refers to a column that comes from the new
  TCA aborts with `InvalidIndexDefinitionException` — a Content Block
  `Collection` is the usual case, see
  [content-blocks.md → A new Collection on deploy](content-blocks.md#a-new-collection-on-deploy).

The flush rebuilds the TCA; the second run then does the remaining work. After
an import it is the other way round — the first run creates what the dump left
out, and only then can the flush run. One sequence covers both.

**Never chain the first run with `&&`.** That it may fail is expected, and the
flush has to run anyway.

### A dropped column: flush right after

**Basis:** observed

Until the cache is flushed, the cached schema still lists a column that a
script has just dropped, and any request that builds its field list from it
fails with `Unknown column`. Run `cache:flush` as the very next command, with
nothing in between.

### A major upgrade: delete the cache, do not flush it

**Basis:** observed

The compiled DI container, the TCA and TypoScript under `var/cache/code/`
survive `composer install`, and `cache:flush` itself needs a working container.
On a major upgrade remove the directory instead:

```bash
rm -rf var/cache/*
```

## Upgrade wizards

**Basis:** verified against TYPO3 14.3.12 and `helhum/typo3-console` 9.0.2

Since `helhum/typo3-console` 8, `vendor/bin/typo3 upgrade:run` is the core
command — the console still ships an `UpgradeRunCommand` class but no longer
registers it. `all`, `--confirm` and `--deny` belong to the console command of
version 7 and earlier (TYPO3 11); the core command knows none of them.

- **Name every wizard.** `upgrade:run` without an argument runs *every*
  pending wizard, without asking — also the ones left out on purpose. One of
  them migrates form definitions from files to the database and removes the
  files. `upgrade:run all` is not a shortcut: it fails with `No such wizard`.

  ```bash
  vendor/bin/typo3 upgrade:run myWizard
  ```

- **A wizard with a confirmation question runs interactively**, not under
  `--no-interaction`. Without a terminal the default answer counts; when that
  default is "no" and the confirmation is not marked as required, the wizard
  changes nothing, reports `No changes applied, marking wizard as done.` — and
  is never offered again. Do not pipe `yes` either: read the question. Whether
  a wizard asks: it implements `ConfirmableInterface`.
- **A wizard without a question** can run with `-n`.
- **Check the result in the data**, not in the exit code or the wizard list:
  the table the wizard writes to. `upgrade:list` shows only pending wizards —
  one marked as done without changes disappears from it just like one that
  ran. `upgrade:list --all` adds the status (`DONE` / `AVAILABLE`) and confirms
  that a wizard left out on purpose is still `AVAILABLE`; it cannot tell a
  wizard that ran from one that was only marked as done.
- **A wizard whose class moved namespace is offered again**, because its old
  `sys_registry` marker no longer matches. **Basis: observed.** Read what it
  would do before treating it as new work.
- **A rehearsal's wizard list is not the live one.** A staging copy synced
  without `--delete`, or missing a directory, hides wizards that live needs, or
  shows ones live does not. **Basis: observed.**

### A wizard that aligns data: count first, then decide

Some wizards copy a value from the record in the default language onto its
translations. They cannot tell a deviation that was a mistake from one that
was meant, and overwrite both. Before running such a wizard, read its changelog
entry — the warning sits below the Impact section, not in the Description — and
count on a copy of the live database what it would change. Zero rows: run it.
Otherwise look at the rows and decide per record first; the wizard asks
nothing, so it is also run by an `upgrade:run` without a name.

**`synchronizeColPosAndCTypeWithDefaultLanguage`** — v13.4, v14
([#60357](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/13.3/Important-60357-CTypeAndColPosLockedForTranslatedContentElements.html)).
Sets `CType` and `colPos` of every connected `tt_content` translation to the
values of its parent — including hidden records and workspace versions. A
translation that is meant to show another element type or sit in another
column has to become a free-mode record or a separate element before the run.

```sql
SELECT translation.uid, translation.pid, translation.sys_language_uid,
       translation.CType, parent.CType AS parent_CType,
       translation.colPos, parent.colPos AS parent_colPos
FROM tt_content translation
JOIN tt_content parent ON parent.uid = translation.l18n_parent
WHERE translation.l18n_parent <> 0
  AND translation.deleted = 0 AND parent.deleted = 0
  AND (translation.CType <> parent.CType OR translation.colPos <> parent.colPos);
```

**Basis:** verified against TYPO3 14.3.12 — the query is the wizard's own
selection (`SynchronizeColPosAndCTypeWithDefaultLanguage::getRecordsToUpdate()`);
present in 13.4.40 as well.

**`pageTranslationFeGroupMigration`** — a 13.4 patch release after 13.4.40, not
released on 2026-12-03
([#111411](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/13.4.x/Important-111411-PageTranslationsInheritUsergroupAccessRights.html)).
Copies "Usergroup Access Rights" (`fe_group`) of each live page onto its live
translations where they differ. Access was always checked on the page in the
default language; the translation's value only leaked into overlays, such as
the "USR" state of menus, and the frontend ignores it from that release on,
before the wizard runs. So a page translation set to other frontend groups
than its default page was never protected by that value — and the rows the
query finds are exactly those someone believed to be. A translation that has to
be restricted differently becomes a separate page. The changelog index lists
the entry for 13.4 only; whether v14 gets it too is open.

```sql
SELECT translation.uid, translation.sys_language_uid,
       translation.fe_group, parent.fe_group AS parent_fe_group
FROM pages translation
JOIN pages parent ON parent.uid = translation.l10n_parent
WHERE translation.l10n_parent <> 0
  AND translation.t3ver_wsid = 0 AND parent.t3ver_wsid = 0
  AND translation.deleted = 0 AND parent.deleted = 0
  AND translation.fe_group <> parent.fe_group;
```

**Basis:** documented — the query follows the changelog entry; the wizard's
code is not released yet. Check it against the code once the release is out.

## Locking the backend: `backend:lock`, and the file is in `var/lock/`

**Validity:** v13.3+ ·
[#104126](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/13.3/Feature-104126-AddConfigurationSettingToDefineBackendLockingFile.html)
**Basis:** documented

Lock the backend with the core commands, not by writing the file:

```bash
vendor/bin/typo3 backend:lock
vendor/bin/typo3 backend:unlock
```

- **The file moved.** `LOCK_BACKEND` lies in `var/lock/` in Composer mode
  (`config/` in classic mode), no longer in `typo3conf/`.
  `$GLOBALS['TYPO3_CONF_VARS']['BE']['lockBackendFile']` changes the place. A
  deploy script that still writes `typo3conf/LOCK_BACKEND` locks nothing since
  13.3, without an error — the backend stays open during the deploy.
- **A deploy into release directories** must share `var/lock/` between releases
  if a lock is to outlast the deploy. Otherwise the new release starts unlocked.
- **An upgrade from a version before 13.3 with the backend locked:** move the
  file to `var/lock/` before switching, or the backend is open after it.

## After a major upgrade: check the installation, not only the code

The deprecation log, the ExtensionScanner and the
[changelog index](changelog-index/) find code — and the log only the code that
ran while someone was watching. They say nothing about the state an
installation carried through years of upgrades. Check these on the rehearsal
copy, before the switch.

### The database connection uses utf8mb4

**Validity:** v13, v14 · [#105297](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/13.4/Deprecation-105297-DeprecateTableoptionsAndCollateConnectionConfiguration.html)
**Basis:** verified against TYPO3 14.3.12 (`typo3/cms-core`, `typo3/cms-install`)

```php
'Default' => [
    'charset' => 'utf8mb4',
    'defaultTableOptions' => [
        'charset' => 'utf8mb4',
        'collation' => 'utf8mb4_unicode_ci',
    ],
    // …
],
```

The installer writes exactly this. An installation set up before that keeps
what it was given — usually `'charset' => 'utf8'` and `tableoptions` with
`collate` — because no upgrade touches it:

- **`charset` is not deprecated, and nothing warns.** `utf8` opens a utf8mb3
  connection; the core sets the same when the key is missing
  (`ConnectionPool::ensureDefaultConnectionCharset()`), and the environment
  check in the Install Tool accepts `utf8` and `utf8mb3`. The tables are
  utf8mb4, so the mismatch is invisible — until a four-byte character (an
  emoji in a form, a comment, pasted text) cannot be stored.
- **`tableoptions` and `collate` are deprecated since 13.4** and ignored from
  v15. They only show up in the deprecation log, and only as long as both the
  old and the new key are not set.

Change both in `settings.php` *and* in the local block of `additional.php`:
`array_replace_recursive()` keeps a key that only `settings.php` still sets.
Existing data needs no conversion — utf8mb3 is a subset of utf8mb4.

Check what the connection really uses, not the configuration:

```sql
SELECT @@character_set_connection, @@collation_connection;
```

### Files whose names differ only in case

**Basis:** observed

A local environment on macOS runs on a case-insensitive file system. When the
server holds `image.jpg` and `image.JPG` side by side, a copy into the local
`fileadmin/` keeps one of them — and a `fileadmin/` synced from the local copy
onto the rehearsal server lacks the other. Its `sys_file` record is marked
`missing`, every reference to it renders nothing, and no log says why.

- **Copy `fileadmin/` from the live server**, not from a local copy.
- **Find the collisions on the source** before copying:

  ```bash
  find fileadmin -path fileadmin/_processed_ -prune -o -type f -print \
    | tr '[:upper:]' '[:lower:]' | sort | uniq -d
  ```

- **Resolve a collision through FAL, not on disk:** put the file in place,
  re-index it, then rename it to a unique name. The `sys_file` uid stays, and
  every reference with it.

  ```php
  $file = $resourceFactory->getFileObject($uid);
  GeneralUtility::makeInstance(Indexer::class, $file->getStorage())->updateIndexEntry($file);
  $file->rename('image_01.jpg', DuplicationBehavior::CANCEL);
  ```

  FAL operations on the CLI need a backend user:
  `Bootstrap::initializeBackendUser(CommandLineUserAuthentication::class)`.

### Missing files: compare against the source

**Basis:** observed

Compare the `sys_file` records with `missing = 1` that still have references,
on the source and on the copy. A record missing on the copy only is a defect of
the sync, not of the data — fix the copy. A record missing on both is old and
stays out of the upgrade.

## Composer on the server

**Basis:** observed

- **A Composer plugin the deploy relies on belongs in `require`**, not in
  `require-dev`. Servers run `composer install --no-dev`; a patch plugin such as
  `cweagans/composer-patches` in `require-dev` is not installed there, and the
  patches silently do not apply.
- **`installed.json` is not evidence.** An aborted `composer install` has
  already written it, so the next run can report "Nothing to install" while the
  files on disk are wrong. Check the files.
- **On a major TYPO3 switch `composer install` can fail once** inside the
  `typo3/class-alias-loader` plugin, because Composer runs the plugin from the
  vendor tree it is replacing (`Class "TYPO3\ClassAliasLoader\…" not found`). Do
  not delete `vendor/`; repair the one package:

  ```bash
  composer reinstall typo3/class-alias-loader --no-plugins --no-scripts
  composer install
  ```

- **Build output inside a Composer package is replaced with the package.** When
  the frontend build writes into `vendor/<package>/Resources/Public/`, a deploy
  that changes that package's version replaces the directory — and the site has
  no CSS and JavaScript until the build runs again. A deploy without a version
  change leaves it alone.

## Opcache after an in-place deploy: reload PHP-FPM

**Basis:** observed

When a deploy changes the files the site is served from — `git checkout` and
`composer install` in the web root, no new release directory behind a symlink —
reload PHP-FPM right after `composer install`, before the first TYPO3 command:

```bash
systemctl reload php8.5-fpm
```

With `opcache.validate_timestamps=1` and `opcache.revalidate_freq` above 0 —
PHP's default checks every 2 seconds, a tuned server every 60 — PHP-FPM keeps
serving the cached compile of a changed file until its next check. Until then
old and new files run side by side: a new TCA file from a patch release
referred to a class constant that the cached old class did not have, and every
frontend and backend request answered 500 until the reload. The CLI has its own
opcache (usually off) and shows the new version, so `vendor/bin/typo3 --version`
does not reveal it.

The reload is graceful: running requests finish, new ones get fresh workers.
A deploy into a new release directory does not need it — the changed path is a
new cache key — which is one reason to prefer such a deploy.

## `SYS/setMemoryLimit` overrides `php.ini`

**Basis:** verified against TYPO3 14.3.7

TYPO3 applies `$GLOBALS['TYPO3_CONF_VARS']['SYS']['setMemoryLimit']` with
`ini_set('memory_limit', …)` during bootstrap, for the CLI and for PHP-FPM
alike. When a process runs out of memory, raising `memory_limit` in `php.ini`
has no effect while this setting is lower — change the setting.

## Secrets in `settings.php`: a placeholder that names the variable

**Basis:** verified against TYPO3 14.3.6 (`typo3/cms-core`, `typo3/cms-install`)

A value that the environment supplies — a password, a user name, a host, the
encryption key — is neither left empty in `config/system/settings.php` nor
removed from it. It holds a placeholder that names the environment variable it
comes from:

```php
'encryptionKey' => 'set-via-env:ENCRYPTION_KEY',
'transport_smtp_password' => 'set-via-env:SMTP_PASSWORD',
'transport_smtp_server' => 'set-via-env:SMTP_SERVER',
'transport_smtp_username' => 'set-via-env:SMTP_USER',
```

`config/system/additional.php` replaces it at runtime from the `.env` file of
the current context.

**Why not empty, and why not removed.** Two places in the core read
`settings.php` alone, not the runtime configuration that `additional.php`
produces, and treat an empty or missing value as unset:

- **The encryption key is written automatically.**
  `SilentConfigurationUpgradeService::generateEncryptionKeyIfNeeded()` stores a
  new random key in `settings.php` when the value there is empty or missing.
  The service runs when the Install Tool opens and on every
  `vendor/bin/typo3 upgrade:run`, so a deploy changes the tracked file on the
  server.
- **The Install Tool form shows the file, not the runtime value.**
  *Configure Installation-Wide Options* displays `settings.php` merged with the
  defaults. An empty field there invites an admin to enter the real value, also
  when the environment already supplies it, and saving the form writes the
  secret into the committed file.

A non-empty placeholder stops both, and shows where the value comes from.

**Why the variable name.** The shared prefix `set-via-env:` keeps every
placeholder findable with a single grep across all projects; the suffix says
which variable fills it. Do not use `%env(…)%`: the site configuration YAML
resolves that syntax, `settings.php` does not, and it would suggest that it does.

### The guard: abort when a placeholder is left

A placeholder alone fails loudly only where the value is used: a host fails
DNS, a password fails authentication. The encryption key does not fail at all —
the site would run with a key that is in the repository. `additional.php`
therefore ends with a guard that aborts when a placeholder survived:

```php
/**
 * Abort when a value from settings.php was not replaced from the environment.
 * Must stay the last block of this file.
 */
if ($context->__toString() !== 'Development/Local') {
    array_walk_recursive(
        $GLOBALS['TYPO3_CONF_VARS'],
        static function (mixed $value, string|int $key): void {
            if (is_string($value) && str_starts_with($value, 'set-via-env:')) {
                die('Not set from the environment: ' . $key . ' (' . substr($value, 12) . ')');
            }
        }
    );
}
```

- **It is the last block.** When the project wires `ot_mailcatcher`, its block
  comes directly before the guard; every block that rewrites configuration
  comes before both.
- **The local environment is excluded:** it fills only what it needs with fixed
  values (database, mail catcher) and leaves the rest as placeholders.
- **Placeholder and guard go together.** A placeholder without the guard is a
  convention nobody enforces.
- **Before every commit of `settings.php`, read its diff.** Saving the Install
  Tool form still replaces a placeholder that an admin overwrites.

## A deploy step that exits 0 is not proof

**Basis:** observed

A TYPO3 CLI command can end with exit code 0 without having done anything. An
env loader that stops the bootstrap with a bare `die()` — no database
credentials, a parse error in the env file — exits with 0, and Deployer reports
every TYPO3 task after it as done: schema, extension setup, language packs,
cache. The frontend kept working, because the web request loads the env file
through a different path, so nothing looked wrong.

- **A bootstrap guard exits non-zero.** `exit(1)` with the message on STDERR,
  never `die()` or `die('message')`.
- **The CLI and the web request parse the env file the same way.** A value
  that one parser accepts and the other rejects — `parse_ini_file()` refuses an
  unquoted `(` that Dotenv reads — splits the two.
- **After the first deploy to a host, check the effect, not the exit code:**
  `var/labels/<language>/` exists, `database:updateschema "*.add"` reports
  nothing left to add, `public/_assets/` holds the symlinks, the TYPO3 log has
  no new errors.

## Moving a site to a new server: prepare, test, then shut down

**Basis:** observed on Hetzner Cloud with Ubuntu 26.04 and cloud-init

A switch through a snapshot — build and test the new server, then restore its
image onto the live machine — has two kinds of steps: those that can happen
while the old site still serves, and those that need the downtime. Everything
of the first kind is done before the first server goes down. Each step moved
into the downtime lengthens it, and each step found during the downtime is
done under pressure.

**Before the downtime, write the whole sequence down** — every step with who
does it (provider console or shell), its order, what it depends on — and mark
the points of no return: a snapshot that the restore will use, the restore
itself. Show it completely once. A step added on the fly is a step that was
missed.

**Prepare the new server as far as it goes:**

- the target `server_name` and a valid certificate for it. A certificate that
  exists only on the old server is gone once that machine is rebuilt — copy or
  reissue it while the old server still runs
- the application context, the env values of the target, Basic Auth off
- cron jobs in the state they must have right after the restore — usually off
  until the test, then on
- the maintenance page installed and toggled both ways on both servers. Behind
  a proxy such as Cloudflare, check which address the allow-list sees: without
  the realip module `$remote_addr` is the proxy's
- the deploy configuration: the production host, and its branch already
  containing the deploy setup
- the server name in the provider console of the live machine — cloud-init
  takes the hostname from it (see below)

**Test before the downtime:** backend login, the CLI with exit code *and*
effect (see above), one scheduler run, a test mail, and a deploy along the path
production will use.

**Leave for the downtime only:**

1. maintenance page on, cron jobs of the old server off
2. snapshot of the old server — the rollback
3. final data sync from the old to the new server
4. snapshot of the new server — **after** the sync. A snapshot taken before it
   is a backup, never the one to restore; say so in the sequence
5. restore onto the live machine, regenerate its `machine-id` (below) and
   reboot it once
6. test through the allow-list, cron jobs on, maintenance page off

**What the restored machine changes by itself, and what not.** A snapshot is a
copy of the disk. On its first boot cloud-init compares the instance ID from
the provider's metadata with the one on disk; a different ID makes it run its
per-instance modules. With the Hetzner configuration in the image
(`/etc/cloud/cloud.cfg.d/90-hetznercloud.cfg`, `preserve_hostname: false`)
that sets:

- the hostname and `/etc/hosts`, from the server name in the console
- new SSH host keys

cloud-init does not touch `/etc/machine-id`, so the restored machine keeps the
ID of the machine the image came from. Two machines with one ID mostly go
unnoticed, until something tells hosts apart by it: log collection, monitoring,
the DHCP identifier of `systemd-networkd` in a shared private network.

Each machine gets the ID derived from its own hardware UUID — the value a fresh
image produces on first boot. On the restored machine:

```bash
cp -a /etc/machine-id /root/machine-id.from-source
rm /etc/machine-id
systemd-machine-id-setup    # "Initializing machine ID from SMBIOS/DMI UUID"
cat /etc/machine-id /sys/class/dmi/id/product_uuid    # same value, without dashes
reboot
```

The source machine keeps its ID: `systemd-machine-id-setup` derives the same
value from the same UUID there, which is correct, because it is that machine's
own. Do not hand out a random ID on either side — it would be unique, but no
longer the one the machine produces by itself.

**The reboot is a test, not a formality.** Until then the restored machine has
only ever started from the image. A normal reboot shows whether every service
comes up on its own — web server, PHP-FPM, database, cache, cron — and
`systemctl --failed` lists what does not. That is how a web server pulled in as
a dependency surfaced: installed and enabled by apt, never running because the
other one held the ports, invisible until the first reboot.

## Data changes

**Basis:** observed

The live database is the master. It flows downwards only — into the local
environment and onto staging — and every import replaces what was changed
there.

- **Record values and content** are maintained in the live backend. A local
  change is a trial, not a delivery.
- **Tables and columns** belong in `ext_tables.sql` or the TCA of the
  extension, and arrive through the schema step above.
- **A change that has to be scripted** — too many records, values derived from
  other data, a structural change — is a script that belongs to its feature:
  - every statement is idempotent
  - it names the schema change it depends on
  - it records the query it uses, and why that query is the right one
  - it runs locally after every import until the feature is deployed, then
    once on live with the deploy
  - it is deleted in the cleanup after that deploy; the history keeps it
