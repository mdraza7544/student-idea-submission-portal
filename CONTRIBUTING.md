# Contributing to Student Idea Submission Portal

Thank you for your interest in contributing! This guide will help you get started.

---

## 🛠 Development Setup

1. **Fork & Clone** the repository
2. **Install dependencies**: `npm install`
3. **Copy environment config**: `cp .env.example .env` and fill in your Supabase credentials
4. **Run database migrations** in order via the Supabase SQL Editor (see `database/migrations/`)
5. **Start dev server**: `npm run dev`

---

## 📁 Project Structure

Please refer to the [README.md](./README.md#-project-structure) for a detailed breakdown of the directory layout.

### Key Conventions

- **Pages** go in `src/pages/` — one file per route
- **Reusable components** go in `src/components/` — organized by feature domain
- **Business logic services** go in `src/services/`
- **Supabase client & helpers** go in `src/lib/`
- **TypeScript types** go in `src/types/`
- **Utility functions** go in `src/utils/`

---

## 🔀 Branch Naming

Use descriptive branch names:

```
feature/group-messaging
fix/auth-redirect-loop
docs/update-readme
refactor/admin-page-tabs
```

---

## ✅ Code Quality Checklist

Before submitting a PR, please ensure:

- [ ] `npm run lint` passes with no errors
- [ ] `npm run build` compiles successfully
- [ ] All existing functionality is preserved
- [ ] New TypeScript interfaces are added to `src/types/index.ts`
- [ ] New SQL migrations follow the sequential numbering convention
- [ ] Sensitive data (API keys, credentials) is **never** hardcoded

---

## 📝 Commit Messages

Follow conventional commit style:

```
feat: add faculty messaging tab
fix: resolve profile page crash on empty USN
docs: update migration instructions for 020
refactor: extract notification badge component
```

---

## 🗃 Database Migrations

- All SQL migrations live in `database/migrations/`
- Migration files are numbered sequentially: `001_`, `002_`, etc.
- Always run migrations **in order** against your Supabase project
- Never modify an existing migration that has already been applied — create a new one instead

---

## 🔒 Security

- Never commit `.env` files or API keys
- Test scripts in `scripts/tests/` must use environment variables, not hardcoded credentials
- All data access must go through Supabase RLS policies

---

## 📄 License

By contributing, you agree that your contributions will be licensed under the [MIT License](./LICENSE).
