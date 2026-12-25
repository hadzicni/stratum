# Deploying with Dokploy

The app runs as a single container built from the `Dockerfile`, next to a
PostgreSQL database in the same Dokploy project. Pending migrations are applied
when the container starts, before it accepts requests.

## 1. Create the database

In a Dokploy project, create a PostgreSQL database with the image `postgres:18`.
Deploy it and copy its **Internal Connection URL**. Do not set an external port.

## 2. Create the application

Create an application in the same project:

- **Provider:** GitHub, repository `stratum`, branch `main`, **Build Path** `/`
- **Trigger Type:** On Tag
- **Build type:** Dockerfile
- **Dockerfile Path:** `Dockerfile`
- **Docker Context Path:** `.`

Set these variables in the **Environment** tab, not as build arguments:

```dotenv
DATABASE_URL=<internal connection URL of the database>
BETTER_AUTH_URL=https://<your domain>
BETTER_AUTH_SECRET=<output of: openssl rand -base64 32>
```

Use a new secret instead of the one from local development. Changing it later
signs everyone out.

## 3. Add the domain

Point the DNS record of the domain to the server. Then add it in the **Domains**
tab with container port `3000`, HTTPS enabled and Let's Encrypt as the
certificate provider. The host must match `BETTER_AUTH_URL`.

## 4. Deploy and create your account

1. Deploy the application and check the logs for `Stratum is ready`.
2. Open the domain and create your account right away. The first account becomes the admin, so
   until then, that could be anyone who knows the address.

Registration closes by itself after the first account. The shield at the bottom of the sidebar
leads to the admin view, which can add accounts or open it for others.

## 5. Publish the legal texts

Before you open the registration for others, write a privacy policy and terms of use in the admin
view. Each has a draft to start from, which says what Stratum stores. Have them checked: they are no
legal advice. Everyone can read them at `/privacy` and `/terms`.

## 6. Set up backups

Add an S3 destination in Dokploy and a schedule in the **Backups** tab of the
database. Run a manual backup and restore it once to make sure it works.

A backup has everything, also the images and files in pages. Each account can store up to 500 MB of
them, so leave enough room for the database and its backups.

## Good to know

- **Automatic deployments:** with the **On Tag** trigger, Dokploy deploys after
  each release, which CI only publishes once all checks pass. Dokploy builds the
  latest commit on `main`, not the tag, so deploy a release before merging the
  next change. If GitHub cannot reach Dokploy, for example in a home network,
  deploy by hand. The version at the bottom of the settings shows what is
  running.
- **Logs:** each line starts with `INFO`, `WARN` or `ERROR`, by which Dokploy colors them.
  An error says which request failed, why and where in the code, but never what someone
  wrote or searched for:

  ```
  INFO  Stratum 0.10.0 is starting
  INFO  Running on Node.js 26.15.1 and Next.js 16.5.3, Linux arm64 with 4 cores and 7.6 GB of memory
  INFO  Connected to PostgreSQL 18.7 at stratum@stratum-db:5432/stratum, 8.5 MB, answers in 2 ms
  INFO  Database is up to date, applied 4 migrations
  INFO  Stratum is ready after 0.9 s
  ERROR GET /completed: relation "tasks" does not exist (42P01), reference 615501426
          at countCompletedByDay (src/db/tasks/task-queries.ts:264:16)
  ```

  `scripts/quiet-start.mjs` leaves out what Next.js prints when it starts. If these lines
  come back after an update, their text has changed. The error page shows the same
  reference. Requests that worked are only in the access log of Traefik.

- **Search engines and frames:** every answer asks search engines not to list the app and
  browsers not to show it inside of another site. The headers are in `next.config.ts`.

- **Downtime:** by default, the old container stops before the new one starts. To
  avoid the gap, set this under **Advanced > Swarm Settings > Update Config**:

  ```json
  {
    "Parallelism": 1,
    "Delay": 10000000000,
    "FailureAction": "rollback",
    "Order": "start-first"
  }
  ```

  The old version then runs briefly against the migrated database, so migrations
  must stay compatible with the previous version.

- **No admin:** the only admin cannot delete their account while there are others. If there still
  is none, or they cannot sign in anymore, make another account an admin in the database:

  ```sql
  update "user" set is_admin = true where email = 'you@example.com';
  ```

- **One replica only:** the rate limit for sign-in and registration is kept in
  memory, and migrations are not locked against running twice at once.
- **Client IP addresses:** the rate limit relies on Traefik discarding
  `X-Forwarded-For` headers sent by clients, which is its default. Do not enable
  `forwardedHeaders.insecure`. With another proxy such as Cloudflare in front,
  add its addresses to `forwardedHeaders.trustedIPs`.
