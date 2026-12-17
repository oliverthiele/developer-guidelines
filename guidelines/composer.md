---
title: Composer
scope: composer
applies_to:
  - "**/composer.json"
  - "**/composer.lock"
see_also: ["php.md", "git.md", "shell.md", "typo3/deployment.md", "third-party-code.md"]
---
# Composer Guidelines

Composer as package manager: repositories, versions, aliases, and developing a
package inside a project. Topics that only touch Composer on the way live with
their own subject and stay there:

- Composer scripts and their format — [php.md](php.md)
- Committing `composer.lock`, git and composer as separate commands — [git.md](git.md)
- Long-running Composer scripts under DDEV — [shell.md](shell.md)
- Composer on the server — [typo3/deployment.md](typo3/deployment.md)
- `license` in `composer.json` and the README — [third-party-code.md](third-party-code.md)
- Extension title from `composer.json` — [typo3/developer.md](typo3/developer.md)

## Path repositories — which version a package gets

**Basis:** verified against Composer 2.11.3 (`src/Composer/Repository/PathRepository.php`)

A package from a `path` repository has no tag to take its version from.
Composer decides in this order and stops at the first that applies:

1. **`options.versions` of the repository** — taken as given:

   ```json
   {
       "type": "path",
       "url": "packages/*",
       "options": {
           "versions": {
               "acme/my-extension": "2.0.x-dev"
           }
       }
   }
   ```

2. **`COMPOSER_ROOT_VERSION`** — only when `git rev-parse HEAD` returns the same
   commit inside the package and in the project, that is, when the package has
   no git repository of its own and lives in the project's. A package with its
   own `.git` — a cloned package, a monorepo checkout — ignores the variable,
   and nothing warns.
3. **The package's own git checkout** — the version is guessed from it, for
   example `dev-develop` for a checked-out `develop` branch.

The trap is step 3 together with a constraint such as `^2.0`: a package checked
out on a branch resolves to `dev-<branch>`, and a branch version does not
satisfy a version constraint.

What to use:

- **`options.versions`** when the project should accept the package under a
  version without touching the packages that require it. It holds for the
  project whose repository entry carries it, nowhere else.
- **An inline alias** in `require` — `"acme/my-extension": "dev-develop as 2.0.x-dev"`
  — when the root package itself requires the branch.
  **Basis: documented** — [Composer: Aliases](https://getcomposer.org/doc/articles/aliases.md).
  Composer applies inline aliases from the root package only.
- **Not `COMPOSER_ROOT_VERSION`** for a package with its own git repository —
  see step 2.
