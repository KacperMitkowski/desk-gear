# Admin role checked in the edge proxy and again in the panel layout

Status: accepted (2026-12-08)

The admin panel needs role-based access, but the edge request protection saw only name, email and image, because the jwt and session callbacks that put id and role on the session lived only in the Node auth configuration with the Prisma adapter. The jwt and session callbacks move into the edge-safe auth configuration (they do not touch the database), the Node configuration reuses them, and the role is checked twice: in the proxy for every /admin request, stopping a non-admin before rendering, and again on the server in the panel layout as defence in depth.

Rejected: the proxy checks only login, and the role is checked only in the panel layout and in Server Actions - every /admin request would reach rendering before the role is known, and the panel would rely on a single server-side check.

Consequences: the role is read from the session token, not the database, so a role granted or revoked takes effect only after the user logs in again (sessions last up to 7 days); checking the role in the database on each request is not possible in the edge proxy.
