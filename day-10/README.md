# Day 10: Authentication, admin dashboard and security

Brain Thought: don't build what you can't afford to get wrong. Login, payments and encryption come from a proven library or provider; your own hours go to what makes the product yours. Building one in a lab to learn is fine (the JWT stretch).

**Problem:** the staff dashboard is public. A secret sits in git history. The agent stored the token in `localStorage`.

**Targets**

- I can protect routes with JWT authentication. This means that only staff see applications.
- I can run a security review with agents and decide on each finding. This means that I catch what the agent that wrote the code missed.
- I can keep secrets out of the repo and out of the agent's reach. This means that a public repo leaks nothing.

**Cycle 1: JWT authentication**

| Exercise | Done when |
|---|---|
| 1. Staff login: hashed password, a short-lived JWT in an HttpOnly, Secure, SameSite cookie. Read the auth code yourself, line by line | Login works, the token is not readable from scripts, and you can explain each line |
| 2. Protect `GET /api/applications`; test without a token, with an expired one and with a tampered one | 401 for all three |
| Stretch: explain in two lines why this app could also use sessions | The trade-off written down |

**Cycle 2: Dashboard and security review**

| Exercise | Done when |
|---|---|
| 1. A dashboard from shadcn blocks with loading, empty, error and unauthorized states; accept, reject or waitlist through `PATCH /api/applications/:id`; an expired token lands on login | Every state shown on screen; status changes persist |
| 2. A fresh agent session reviews the API for security issues; decide on every finding: fix, or reject with a reason. Secrets: `.env.example` committed, `.env` ignored and blocked from the agent, git history checked | Every finding has a decision; nothing secret in the repo or its history |
| Stretch: submit an application containing a script tag and open it in the dashboard | It shows as text, it does not run |

**AI in the workflow:** the agent implements auth and a second agent reviews it; the trainee reads the auth code and attacks it with missing, expired and tampered tokens.

**Ship it:** a protected staff dashboard and a security review with every finding decided.

**Architecture studio:** read [the brief](architecture-studio/brief.md). Copy [the template](architecture-studio/template.md) to `architecture-studio/<your-usernames>/design.md` and open a pull request.

**Submit:** put your work in `day-10/<activity>/<your-github-username>/` and open a pull request. In Claude Code, ask: "submit my day 10 work".
