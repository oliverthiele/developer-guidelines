# Playwright template

The files a project copies to start Playwright tests the way
[`guidelines/playwright.md`](../../guidelines/playwright.md) describes them.
The guideline holds the rules and the reasons; this folder holds the code, so
that the code exists once instead of drifting apart in every project.

## Two kinds of file

| File | Kind | In the project |
|---|---|---|
| `tests/helpers/fixtures.ts` | shared | copy unchanged |
| `tests/helpers/errors.ts` | shared | copy unchanged |
| `tests/helpers/mailcatcher.ts` | shared, optional | copy unchanged — only with `oliverthiele/ot-mailcatcher` |
| `tests/helpers/urls.ts` | starting point | adjust paths and `LIVE_HOST` |
| `tests/helpers/page-setup.ts` | starting point | adjust the selectors |
| `playwright.config.ts` | starting point | adjust `DEFAULT_BASE_URL` and `ENV_FILE` |
| `package.json` | starting point | merge into an existing one |
| `gitignore.txt` | snippet | append to `.gitignore` |

**Shared** files carry a header saying so. They are changed here and copied
back into every project — never edited in a project, or the next copy
overwrites the change, or the change never reaches the other projects.

**Starting points** are copied once and then belong to the project. Keep the
structure; change what the `Adjust:` comments name.

## Setting up a project

From the project root, with this repository cloned next to it:

```bash
TEMPLATE=../developer-guidelines/templates/playwright
mkdir -p tests/helpers tests/functional tests/visual
cp $TEMPLATE/tests/helpers/*.ts tests/helpers/
cp $TEMPLATE/playwright.config.ts .
cp $TEMPLATE/package.json .        # only if the project root has none
cat $TEMPLATE/gitignore.txt >> .gitignore
npm install
npx playwright install chromium webkit
```

Drop `tests/helpers/mailcatcher.ts` when the project has no mail catcher, or
replace it with a check for the catcher it does use — see
[*Testing mail — ask before sending*](../../guidelines/playwright.md#testing-mail--ask-before-sending).

A frontend build with its own `package.json` in a subfolder (e.g.
`Build/Default/`) stays where it is; the Playwright `package.json` sits in the
project root next to `playwright.config.ts`.

## Keeping projects in sync

After changing a shared file here, find the projects that differ:

```bash
TEMPLATE=../developer-guidelines/templates/playwright
for file in fixtures.ts errors.ts mailcatcher.ts; do
  [ -f "tests/helpers/$file" ] && diff -q "$TEMPLATE/tests/helpers/$file" "tests/helpers/$file"
done
```

No output means the project is current. A difference is either an update to
copy in or an edit made in the project by mistake — move the latter here
first, if it is worth keeping.
