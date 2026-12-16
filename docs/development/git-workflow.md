# Git workflow

## One-time identity configuration

```powershell
git config --global user.name "Your Name"
git config --global user.email "your-verified-email@example.com"
```

Use the email associated with your Git hosting account if you want commits attributed to that account.

## Daily feature workflow

Start from an up-to-date main branch:

```powershell
git switch main
git pull origin main
git switch -c feature/product-management
```

Make one focused change. Inspect what will be committed:

```powershell
git status
git diff
```

Run relevant tests and checks, then stage and commit:

```powershell
git add .
git diff --cached
git commit -m "feat(products): add product model and API"
```

Push the branch:

```powershell
git push -u origin feature/product-management
```

Open a pull request on GitHub. Review the diff and CI results before merging.

## Suggested commit prefixes

- `feat:` new capability
- `fix:` bug fix
- `docs:` documentation
- `test:` tests
- `refactor:` behavior-preserving code improvement
- `chore:` tooling/configuration

Examples:
- `docs: add initial architecture and ER diagrams`
- `feat(auth): add sales user signup`
- `fix(inventory): prevent overselling during reservation`

## Before every commit

- Do not commit `.env`, credentials, database dumps, `.venv`, `node_modules`, build output, or personal data.
- Run backend tests and frontend tests relevant to the change.
- Inspect `git diff` and `git status`.
- Keep commits small and descriptive.

## Initial repository setup

If Git is already initialized locally:

```powershell
git status
git branch -M main
git add .
git commit -m "docs: add project architecture and database design"
```

Create an empty repository on GitHub, then connect it:

```powershell
git remote add origin <YOUR_GITHUB_REPOSITORY_URL>
git push -u origin main
```

If `origin` already exists, inspect it with `git remote -v` instead of adding it again.
