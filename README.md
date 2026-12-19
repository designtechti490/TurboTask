# ✅ TurboTask

TurboTask is a high-performance task manager focused on simplicity and fluidity. Developed with React, TypeScript, and Vite, it offers a modern user experience with smooth animations and data persistence.

![preview](github/preview.gif)

## ✨ Features

- **Task CRUD:** Add, list, mark as completed, and delete tasks.
- **Smart Filters:** View all, only pending, or only completed tasks.
- **Per-user persistence:** Tasks and tickets are stored in Supabase and isolated by account.
- **Premium Interface:** Modern design with Glassmorphism and vibrant gradients.
- **Fluid Animations:** Smooth transitions when adding or removing items using Framer Motion.
- **Real-Time Counter:** Track your progress with dynamic statistics.

## 🛠️ Technologies

![ReactJS](https://img.shields.io/badge/-ReactJS-121011?style=for-the-badge&logo=react)&nbsp;
![Vite](https://img.shields.io/badge/Vite-B73BFE?style=for-the-badge&logo=vite&logoColor=FFD62E)&nbsp;
![Typescript](https://img.shields.io/badge/-Typescript-121011?style=for-the-badge&logo=typescript)&nbsp;
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)&nbsp;

## 📁 Source structure

The application is organized by feature under `src/features`: authentication,
tasks, and tickets each own their screens, state, and domain types. Shared
navigation lives in `src/components`, while reusable UI primitives remain in
`src/components/ui`.

## ⚡ How to setup

![How to Setup and Run](github/how-to-setup.png)

## ⚡ Performance test

Run `npm run test:perf` to build the production bundle, serve it with Vite Preview,
and measure login plus task and ticket creation in Chromium. Log in manually in
the browser opened by Playwright. The test continues automatically when the
Tarefas tab appears. Each run creates a uniquely named task and ticket in that
account. The output includes timings for login and each creation step, total
journey time, browser rendering metrics, and resource sizes; the same metrics
are attached to the test result as JSON. This is a single-browser sample, not a
server load test, and timings vary by machine and environment.

## 🔐 Supabase authentication and data isolation

The app uses Supabase email/password authentication. Before running it, apply
[`supabase/migrations/20261125120000_user_owned_data.sql`](supabase/migrations/20261125120000_user_owned_data.sql)
and then
[`supabase/migrations/20261125133000_it_shared_tickets.sql`](supabase/migrations/20261125133000_it_shared_tickets.sql)
and
[`supabase/migrations/20261219193000_user_avatars.sql`](supabase/migrations/20261219193000_user_avatars.sql)
to your Supabase project (for example, in the SQL Editor). The avatar
migration creates a private Storage bucket where each account can manage only
its own profile image.

Existing records keep a `NULL` owner and are therefore hidden from signed-in
users. Assign those records to the intended account before making them
available; do not assign them to a user unless that ownership is confirmed.

Tasks remain private to their owner. Ticket requesters can read their own
tickets and delete them while they are open; IT users can read all tickets,
change their status, and delete any ticket. The IT migration replaces the
ticket policies created by the first migration.

Assign the IT role only from a trusted admin context. For a one-time assignment
in the Supabase SQL Editor, replace the example address with the IT user's
account email:

```sql
UPDATE auth.users
SET raw_app_meta_data =
  COALESCE(raw_app_meta_data, '{}'::jsonb) || '{"role":"it"}'::jsonb
WHERE email = 'it@example.com';
```

The role is stored in protected `app_metadata`, not user-editable metadata.
The IT user must sign out and back in for the new role to appear in their
session.

## Fluxograms

![SVG Fluxogram](github/fluxograma-turbo-task.svg)
