# Podling 🌸

A social fitness, nutrition and hormone-smart wellness app for women. Pods of 2–5 friends co-parent a **Gym Baby**: it grows, levels up and unlocks outfits when the pod hits its weekly workout and nutrition goals. Everyone checks in with 5–8 second **mini-vlogs**, and AI turns them into meal and workout logs.

Built with **Expo (React Native + TypeScript)**, **Supabase** (auth, Postgres, video storage) and **Claude** (vision + coaching).

## What's in it

| Tab | What you get |
| --- | --- |
| **Home** | Your pod, the Gym Baby, weekly progress per member, the mini-vlog camera, pod feed |
| **Arena** | Opt-in state and division leaderboards (people and pods), verified Leaders, public Inspo feed |
| **Coach** | Daily cycle-aware workout, macro tracker, anti-inflammatory recipes, smart grocery list |

- **Mini-vlogs → logs.** The app grabs 3 stills from each clip. The `analyze-vlog` function asks Claude for calories and protein (meals) or exercises, sets and minutes (workouts), and rejects clips that aren't food or a workout.
- **AI coach.** The `coach` function plans the day around energy, symptoms, cycle phase, PCOS or endometriosis, and food preferences. It never diagnoses, never goes under 1,400 kcal and never suggests fasting.
- **Recovery Shields.** Flare-up and period days are always free; they keep the baby happy and the streak alive. Other rest days use the weekly budget.
- **Arena and Leaders.** Only AI-verified check-ins score. The top 3 in a state and division over 4 weeks, with at least 12 verified vlogs, become verified Leaders. Others can follow them, join their public squads, and clone their workout splits or grocery carts in one tap.
- **Home Screen widget.** An iOS widget shows the baby, the week's progress and the streak, and opens the camera if you haven't checked in.

## Run it

```bash
npm install
npx expo start
```

With no Supabase keys the app runs in **demo mode** on sample data, saved on the device. Everything works except accounts, sync and real AI.

## Connect Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. In the SQL editor, run `supabase/migrations/001_schema.sql`. It creates the tables, row-level security, scoring triggers, leaderboard views and the private `vlogs` storage bucket.
3. Copy `.env.example` to `.env.local` and fill in the project URL and the **publishable** key. Never put the service-role key in the app.
4. Deploy the edge functions and give them your Anthropic key:

   ```bash
   supabase functions deploy analyze-vlog
   supabase functions deploy coach
   supabase secrets set ANTHROPIC_API_KEY=...
   ```

5. Optional: turn on `pg_cron` (Database → Extensions) and run the two `cron.schedule` lines at the bottom of the migration. They settle each week (level-ups) and refresh Leaders every Monday.

Sign-in uses email magic links. Add `podling://` to Auth → URL Configuration → Redirect URLs.

## The widget

The widget lives in `targets/widget` and is built by [`@bacons/apple-targets`](https://github.com/EvanBacon/expo-apple-targets). It needs a development build, not Expo Go:

1. Set `ios.appleTeamId` in `app.json` to your Apple Team ID.
2. `npx expo prebuild -p ios`, then build from Xcode or with EAS.

The app writes the baby's state to the `group.app.podling` App Group, and the widget reads it from there.

## Project map

```
src/app/            screens (Expo Router): (tabs)/index, arena, coach, record, shield, closet, …
src/components/     Gym Baby SVG, UI kit, vlog cards
src/lib/            store (demo + live), Supabase API, scoring, cycle math, theme
supabase/           schema migration + edge functions (Deno)
targets/widget/     SwiftUI Home Screen widget
```

## A note on health

Podling is a wellness and accountability app, not medical advice. The coach's suggestions aren't a diagnosis or treatment plan; talk to a doctor about PCOS, endometriosis or any symptoms.
