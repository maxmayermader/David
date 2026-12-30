# The David

Strength and running analytics from Garmin FIT files, carved in marble. Import your workouts and see how strong each muscle group is, estimated one-rep maxes (weighted bodyweight moves included), what to lift next, and how your running is going.

## Run it

```bash
pnpm install
```

```bash
pnpm dev
```

Open http://localhost:3000 and drop in a zip of FIT files, or choose **Explore the demo**.

## Privacy

- Your workouts are read in your browser and stored there. Uploaded files are never sent to a server.
- There are no accounts, no database and no analytics.
- Garmin sync is optional and for the site's owner only. The server fetches the owner's activities and weigh-ins from Garmin with a private key, passes them to the owner's browser and stores none of them.
- Clearing site data deletes your library, so export a backup from **Settings**.

## Garmin sync (optional)

Put your Garmin key in `.env`, run `pnpm owner-password`, restart the server and open **Garmin sync**. Details are in [docs/DEMO-AND-ACCESS.md](docs/DEMO-AND-ACCESS.md).

## Checks

`pnpm test`, `pnpm test:e2e`, `pnpm typecheck`, `pnpm lint`, `pnpm build`

## Docs

[Spec](docs/SPEC.md) · [Algorithms](docs/ALGORITHMS.md) · [Plan](docs/PLAN.md) · [Decisions](docs/DECISIONS.md)

Ratings compare you with our own estimated standards. They're for motivation, not medical or coaching advice.
