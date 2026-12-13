# ExamPilot

A study group shares one set of exam material; each member gets a private coach.

Done: accounts, multiple groups, invite codes, shared uploads, private chats with
page citations (keyword + pgvector search), past-paper topic ranking, quizzes with marking, daily study plan.
Next: demo data.

## API keys

People can add their own Gemini key under **API key** in the top bar. It is kept only in their browser, as an encrypted httpOnly cookie, and is never stored in the database or shown again. The server decrypts it just to call Gemini. It needs `KEY_ENCRYPTION_SECRET` (see `.env.local.example`). Without their own key, people use `GEMINI_API_KEY`.

## Demo and accuracy

`demo/files/` holds sample notes and two practice papers written for this project. In a group, upload the notes as **Notes** and the papers as **Past paper**, make each searchable, then use **Find questions** on the Topics tab. `pnpm demo` rebuilds the files.

`pnpm accuracy` checks search, answers, citations, paper reading, marking and quiz writing against that material and writes `checks/RESULTS.md`. It uses your Gemini key (about 16 text requests).

## Set up (once)

1. Create a free project at https://supabase.com.
2. Dashboard > SQL Editor: paste all of `supabase/schema.sql` and run it.
   Then run `supabase/phase2.sql`, `phase3.sql`, `phase4.sql` and `phase5.sql` the same way.
3. `Copy-Item .env.local.example .env.local`, then fill in the project URL and
   publishable key. Never use the secret key.
4. Email confirmation is on by default and Supabase's built-in mailer sends very
   few emails. For local testing only, you can turn off "Confirm email" under
   Authentication > Sign In / Providers. Turn it back on before real use.

For AI answers, add a free `GEMINI_API_KEY` from https://aistudio.google.com/apikey
to `.env.local`. On the free tier Google may use the content sent to improve its
products, so do not upload personal data.

## Run

    pnpm install
    pnpm dev

Open http://localhost:3000.

## Check

    pnpm test        # privacy rules, on a local in-process Postgres
    pnpm typecheck
    pnpm build

The tests use stand-ins for Supabase's login and storage, so also try two real
accounts once your project is connected.
